import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from sklearn.linear_model import Ridge

class ExpenseForecaster:
    def __init__(self, alpha=1.0):
        self.alpha = alpha
        self.models = {}
        self.category_models = {}
        self.global_mean = 0.0

    def _prepare_time_features(self, dates):
        """
        Creates mathematical features from a list of datetime objects:
        - Trend (days from baseline)
        - Day of week (sin/cos for weekly periodicity)
        - Day of month (sin/cos for monthly periodicity)
        """
        if len(dates) == 0:
            return np.empty((0, 5))
            
        base_date = dates.min()
        days_from_base = (dates - base_date).dt.total_seconds() / (24 * 3600.0)
        
        # Weekly seasonality sine/cosine
        day_of_week = dates.dt.dayofweek
        w_sin = np.sin(2 * np.pi * day_of_week / 7.0)
        w_cos = np.cos(2 * np.pi * day_of_week / 7.0)
        
        # Monthly seasonality sine/cosine
        day_of_month = dates.dt.day
        m_sin = np.sin(2 * np.pi * (day_of_month - 1) / 30.4)
        m_cos = np.cos(2 * np.pi * (day_of_month - 1) / 30.4)
        
        X = np.column_stack([days_from_base, w_sin, w_cos, m_sin, m_cos])
        return X

    def fit_and_predict(self, transactions, forecast_days=30):
        """
        Fits a regression model to daily aggregated historical transactions
        and forecasts the next forecast_days.
        """
        if not transactions or len(transactions) == 0:
            return self._empty_response()
            
        df = pd.DataFrame(transactions)
        df['Date'] = pd.to_datetime(df['Date'])
        
        # Group by date to get daily spend
        daily_spend = df.groupby('Date')['Amount'].sum().reset_index()
        daily_spend = daily_spend.sort_values('Date').reset_index(drop=True)
        
        if len(daily_spend) < 5:
            # Not enough data for robust forecasting, return simple stats
            return self._fallback_forecast(daily_spend, forecast_days)

        # Fit global model
        dates = daily_spend['Date']
        y = daily_spend['Amount'].values
        
        X = self._prepare_time_features(dates)
        
        model = Ridge(alpha=self.alpha)
        model.fit(X, y)
        
        # Calculate residuals and standard error for confidence intervals
        preds_train = model.predict(X)
        residuals = y - preds_train
        std_error = np.std(residuals) if len(residuals) > 1 else 10.0
        
        # Forecast future dates
        last_date = dates.max()
        future_dates = pd.date_range(start=last_date + timedelta(days=1), periods=forecast_days)
        X_future = self._prepare_time_features(pd.Series(future_dates))
        
        # Reset baseline for future coordinates to match training coordinates
        base_date = dates.min()
        days_from_base_future = (future_dates - base_date).total_seconds() / (24 * 3600.0)
        X_future[:, 0] = days_from_base_future
        
        y_future = model.predict(X_future)
        y_future = np.clip(y_future, 0.0, None)  # Expenses cannot be negative
        
        # Create final forecast dataset
        forecast_records = []
        for i, dt in enumerate(future_dates):
            pred_val = float(y_future[i])
            # 95% confidence interval
            lower_bound = max(0.0, pred_val - 1.96 * std_error)
            upper_bound = pred_val + 1.96 * std_error
            forecast_records.append({
                "Date": dt.strftime("%Y-%m-%d"),
                "Forecast_Amount": round(pred_val, 2),
                "Lower_CI": round(lower_bound, 2),
                "Upper_CI": round(upper_bound, 2)
            })
            
        # Fit and forecast per category
        categories = df['Category'].unique()
        category_forecasts = {}
        
        for cat in categories:
            cat_df = df[df['Category'] == cat]
            cat_daily = cat_df.groupby('Date')['Amount'].sum().reset_index()
            # Align with complete date range of historical data
            aligned_daily = pd.DataFrame({"Date": pd.date_range(start=dates.min(), end=dates.max())})
            aligned_daily = aligned_daily.merge(cat_daily, on='Date', how='left').fillna(0.0)
            
            X_cat = self._prepare_time_features(aligned_daily['Date'])
            y_cat = aligned_daily['Amount'].values
            
            cat_model = Ridge(alpha=self.alpha)
            cat_model.fit(X_cat, y_cat)
            
            # Predict
            X_cat_future = self._prepare_time_features(pd.Series(future_dates))
            X_cat_future[:, 0] = days_from_base_future
            
            y_cat_future = cat_model.predict(X_cat_future)
            y_cat_future = np.clip(y_cat_future, 0.0, None)
            
            cat_sum = float(np.sum(y_cat_future))
            category_forecasts[cat] = {
                "Forecast_Sum": round(cat_sum, 2),
                "Daily_Forecast": [round(float(val), 2) for val in y_cat_future]
            }

        # Calculate budget overrun probability
        # Let's define the monthly budget as 1.1x the average historical monthly spend
        historical_total = daily_spend['Amount'].sum()
        days_span = (dates.max() - dates.min()).days + 1
        historical_monthly_avg = (historical_total / max(1, days_span)) * 30.4
        
        projected_monthly = float(np.sum(y_future[:30]))
        budget_limit = historical_monthly_avg * 1.05  # budget target is slightly over historical average
        
        # Calculate budget overrun probability: P(Projected > Budget)
        # Assuming monthly spending follows a normal distribution centered at projected_monthly
        # with standard error aggregated over 30 days: std_monthly = sqrt(30) * std_error
        std_monthly = np.sqrt(30) * std_error
        z_score_budget = (budget_limit - projected_monthly) / (std_monthly + 1e-6)
        
        # Standard normal CDF approximation (1 - CDF(z))
        from scipy.stats import norm
        try:
            overrun_prob = 1.0 - norm.cdf(z_score_budget)
        except Exception:
            # Fallback CDF math
            overrun_prob = 1.0 / (1.0 + np.exp(1.702 * z_score_budget))
            
        overrun_prob = float(np.clip(overrun_prob, 0.01, 0.99))

        return {
            "status": "success",
            "historical_monthly_avg": round(historical_monthly_avg, 2),
            "projected_monthly": round(projected_monthly, 2),
            "budget_limit": round(budget_limit, 2),
            "budget_overrun_probability": round(overrun_prob * 100, 1),
            "forecast": forecast_records,
            "category_forecasts": category_forecasts
        }

    def _fallback_forecast(self, daily_spend, forecast_days):
        mean_spend = float(daily_spend['Amount'].mean()) if len(daily_spend) > 0 else 500.0
        std_spend = float(daily_spend['Amount'].std()) if len(daily_spend) > 1 else 100.0
        
        last_date = daily_spend['Date'].max() if len(daily_spend) > 0 else datetime.now()
        future_dates = [last_date + timedelta(days=i) for i in range(1, forecast_days + 1)]
        
        forecast_records = []
        for dt in future_dates:
            forecast_records.append({
                "Date": dt.strftime("%Y-%m-%d"),
                "Forecast_Amount": round(mean_spend, 2),
                "Lower_CI": round(max(0.0, mean_spend - 1.96 * std_spend), 2),
                "Upper_CI": round(mean_spend + 1.96 * std_spend, 2)
            })
        return {
            "status": "success",
            "historical_monthly_avg": round(mean_spend * 30.4, 2),
            "projected_monthly": round(mean_spend * 30.4, 2),
            "budget_limit": round(mean_spend * 30.4 * 1.1, 2),
            "budget_overrun_probability": 25.0,
            "forecast": forecast_records,
            "category_forecasts": {}
        }

    def _empty_response(self):
        return {
            "status": "success",
            "historical_monthly_avg": 0.0,
            "projected_monthly": 0.0,
            "budget_limit": 50000.0,
            "budget_overrun_probability": 0.0,
            "forecast": [],
            "category_forecasts": {}
        }
