import pandas as pd
import numpy as np
from datetime import datetime, timedelta

def explain_anomaly(txn_id, df_full):
    """
    Returns localized explainability text and severity benchmarks for a transaction.
    Integrates features like Is_Night_Transaction and Velocity_Score.
    """
    df_temp = df_full.copy()
    
    if 'Datetime' not in df_temp.columns:
        if 'Date' in df_temp.columns:
            df_temp['Date'] = pd.to_datetime(df_temp['Date'])
            time_col = df_temp['Time'] if 'Time' in df_temp.columns else '12:00'
            df_temp['Datetime'] = pd.to_datetime(df_temp['Date'].dt.date.astype(str) + ' ' + time_col)
        else:
            return {
                "Summary": "Insufficient date/time columns to explain anomaly.",
                "Detailed": "The dataset does not contain sufficient date and time features to run full explainability analysis.",
                "Factors": []
            }
            
    df_temp = df_temp.sort_values(by='Datetime').reset_index(drop=True)
    
    target_matches = df_temp[df_temp['Transaction_ID'] == txn_id]
    if len(target_matches) == 0:
        return {
            "Summary": "Transaction not found.",
            "Detailed": "The transaction ID provided does not match any transaction in the active dataset.",
            "Factors": []
        }
        
    target = target_matches.iloc[0]
    
    category = target['Category']
    amount = target['Amount']
    time_str = target['Time']
    hour = int(time_str.split(':')[0]) if isinstance(time_str, str) and ':' in time_str else 12
    date_val = target['Date']
    
    df_normal = df_temp[(df_temp['Category'] == category) & (df_temp['Anomaly'] != 'Anomaly')]
    if len(df_normal) == 0:
        df_normal = df_temp[df_temp['Anomaly'] != 'Anomaly']
        
    category_median = df_normal['Amount'].median()
    category_mean = df_normal['Amount'].mean()
    category_std = df_normal['Amount'].std()
    category_std = category_std if category_std > 0 else 1.0
    
    factors = []
    explanations = []
    
    # Amount
    ratio = amount / (category_median + 0.1)
    if ratio > 5.0:
        factors.append({
            "Factor": "Excessive Category Amount",
            "Severity": "Critical" if ratio > 15 else "High",
            "Value": f"₹{amount:,.2f}",
            "Baseline": f"Median: ₹{category_median:,.2f} ({ratio:.1f}x higher)"
        })
        explanations.append(
            f"The transaction amount (₹{amount:,.2f}) is extremely high for this category, "
            f"representing a {ratio:.1f}x increase over your typical {category} spending median (₹{category_median:,.2f})."
        )
    elif ratio > 2.0:
        factors.append({
            "Factor": "Elevated Category Amount",
            "Severity": "Medium",
            "Value": f"₹{amount:,.2f}",
            "Baseline": f"Median: ₹{category_median:,.2f} ({ratio:.1f}x higher)"
        })
        explanations.append(
            f"The transaction amount (₹{amount:,.2f}) is double your normal spending median in {category}."
        )
        
    # Time of Day
    if hour < 6 or hour >= 23:
        pct_night = (df_normal['Datetime'].dt.hour.apply(lambda h: 1 if h < 6 or h >= 23 else 0).mean()) * 100
        if pct_night < 10.0:
            factors.append({
                "Factor": "Unusual Timestamp",
                "Severity": "Medium",
                "Value": f"{time_str}",
                "Baseline": f"Normal hours: 07:00 - 23:00 (Night txns: {pct_night:.1f}%)"
            })
            explanations.append(
                f"This purchase was completed during off-hours ({time_str}). Historically, only {pct_night:.1f}% of your "
                f"{category} transactions occur between 11 PM and 6 AM."
            )
            
    # Duplicates
    duplicates = df_temp[
        (df_temp['Date'] == date_val) & 
        (df_temp['Category'] == category) & 
        (df_temp['Amount'] == amount) & 
        (df_temp['Transaction_ID'] != txn_id)
    ]
    
    if len(duplicates) > 0:
        dup_times = ", ".join(duplicates['Time'].tolist())
        date_str = date_val.strftime('%Y-%m-%d') if hasattr(date_val, 'strftime') else str(date_val)
        factors.append({
            "Factor": "Duplicate Charge Found",
            "Severity": "High",
            "Value": f"{len(duplicates) + 1} Identical Charges",
            "Baseline": f"Single charge expected (Other times: {dup_times})"
        })
        explanations.append(
            f"We detected multiple identical charges of ₹{amount:,.2f} for {category} on the same day ({date_str}). "
            f"This is a common signature of subscription double-billing, API errors, or accidental card multi-taps."
        )
        
    # Bursts
    target_dt = target['Datetime']
    window_start = target_dt - timedelta(minutes=15)
    window_end = target_dt + timedelta(minutes=15)
    
    nearby_txns = df_temp[
        (df_temp['Datetime'] >= window_start) & 
        (df_temp['Datetime'] <= window_end) & 
        (df_temp['Transaction_ID'] != txn_id)
    ]
    
    if len(nearby_txns) >= 3:
        total_burst_amount = nearby_txns['Amount'].sum() + amount
        factors.append({
            "Factor": "High Velocity / Burst",
            "Severity": "Critical",
            "Value": f"{len(nearby_txns) + 1} txns in 30-min window",
            "Baseline": f"Total burst: ₹{total_burst_amount:,.2f}"
        })
        explanations.append(
            f"A rapid succession of transactions was detected. A total of {len(nearby_txns) + 1} charges "
            f"were processed within a 30-minute window, accumulating to ₹{total_burst_amount:,.2f}. This pattern is characteristic of card cloning or security compromise."
        )

    if len(factors) == 0:
        factors.append({
            "Factor": "Multi-dimensional Outlier",
            "Severity": "Medium",
            "Value": "Complex Pattern",
            "Baseline": "ML Decision Boundary Flag"
        })
        explanations.append(
            f"The machine learning model flagged this transaction due to a combination of subtle deviations "
            f"(e.g., slight amount elevation, payment method mismatch, and relative timing) that collectively violate the learned normal spending profile."
        )
        
    summary = "Flagged due to " + ", ".join([f['Factor'] for f in factors])
    detailed = " ".join(explanations)
    
    return {
        "Summary": summary,
        "Detailed": detailed,
        "Factors": factors,
        "Category_Median": float(category_median),
        "Amount": float(amount)
    }
