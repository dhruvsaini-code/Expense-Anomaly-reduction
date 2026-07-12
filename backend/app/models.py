import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor
from sklearn.svm import OneClassSVM
from sklearn.preprocessing import StandardScaler
from scipy.stats import median_abs_deviation

def preprocess_and_engineer_features(df, selected_features=None):
    df_feat = df.copy()
    
    # 1. Date & Time processing
    if 'Date' in df_feat.columns:
        df_feat['Date'] = pd.to_datetime(df_feat['Date'])
    else:
        df_feat['Date'] = pd.to_datetime('2026-01-01')
        
    if 'Time' not in df_feat.columns:
        df_feat['Time'] = '12:00'
        
    df_feat['Datetime'] = pd.to_datetime(df_feat['Date'].dt.date.astype(str) + ' ' + df_feat['Time'])
    df_feat = df_feat.sort_values(by='Datetime').reset_index(drop=True)
    
    # Extract temporal
    df_feat['Hour'] = df_feat['Datetime'].dt.hour
    df_feat['DayOfWeek'] = df_feat['Datetime'].dt.dayofweek
    df_feat['DayOfMonth'] = df_feat['Datetime'].dt.day
    df_feat['IsWeekend'] = df_feat['DayOfWeek'].apply(lambda x: 1 if x >= 5 else 0)
    df_feat['Month'] = df_feat['Datetime'].dt.month
    
    # Time delta
    df_feat['TimeDelta'] = df_feat['Datetime'].diff().dt.total_seconds().fillna(3600.0)
    
    # New features
    df_feat['Is_Night_Transaction'] = df_feat['Hour'].apply(lambda h: 1 if h < 6 or h >= 23 else 0)
    df_feat['Velocity_Score'] = 1.0 / (df_feat['TimeDelta'] + 60.0)
    
    # Cat stats
    cat_counts = df_feat['Category'].value_counts(normalize=True)
    df_feat['Category_Freq'] = df_feat['Category'].map(cat_counts)
    
    if 'Payment_Method' in df_feat.columns:
        pay_counts = df_feat['Payment_Method'].value_counts(normalize=True)
        df_feat['Payment_Method_Freq'] = df_feat['Payment_Method'].map(pay_counts)
    else:
        df_feat['Payment_Method_Freq'] = 1.0
        
    category_medians = df_feat.groupby('Category')['Amount'].transform('median')
    category_means = df_feat.groupby('Category')['Amount'].transform('mean')
    category_stds = df_feat.groupby('Category')['Amount'].transform('std').fillna(1.0)
    
    df_feat['Amount_to_CategoryMedian_Ratio'] = df_feat['Amount'] / (category_medians + 0.1)
    df_feat['Amount_ZScore_Category'] = (df_feat['Amount'] - category_means) / (category_stds + 0.1)
    
    all_possible_features = [
        'Amount', 'Hour', 'DayOfWeek', 'DayOfMonth', 'IsWeekend', 
        'TimeDelta', 'Category_Freq', 'Payment_Method_Freq',
        'Amount_to_CategoryMedian_Ratio', 'Amount_ZScore_Category',
        'Is_Night_Transaction', 'Velocity_Score'
    ]
    
    if selected_features is None:
        selected_features = [
            'Amount', 'Hour', 'DayOfWeek', 'IsWeekend',
            'TimeDelta', 'Category_Freq', 'Amount_to_CategoryMedian_Ratio',
            'Is_Night_Transaction', 'Velocity_Score'
        ]
        
    selected_features = [f for f in selected_features if f in df_feat.columns]
    X_raw = df_feat[selected_features].fillna(0)
    
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X_raw)
    
    return df_feat, X_scaled, selected_features

def run_z_score_detector(df, threshold=2.5, group_by_category=True):
    df_out = df.copy()
    
    if group_by_category:
        df_out['Anomaly_Score'] = 0.0
        df_out['Anomaly'] = False
        for cat, group in df_out.groupby('Category'):
            amounts = group['Amount'].values
            if len(amounts) <= 1:
                df_out.loc[group.index, 'Anomaly_Score'] = 0.0
                df_out.loc[group.index, 'Anomaly'] = False
                continue
                
            median = np.median(amounts)
            mad = median_abs_deviation(amounts, scale='normal')
            mad = mad if mad > 1e-5 else 1.0
            
            mod_z = 0.6745 * (amounts - median) / mad
            group_anom = np.abs(mod_z) > threshold
            
            df_out.loc[group.index, 'Anomaly_Score'] = np.abs(mod_z)
            df_out.loc[group.index, 'Anomaly'] = group_anom
    else:
        amounts = df_out['Amount'].values
        median = np.median(amounts)
        mad = median_abs_deviation(amounts, scale='normal')
        mad = mad if mad > 1e-5 else 1.0
        
        mod_z = 0.6745 * (amounts - median) / mad
        df_out['Anomaly_Score'] = np.abs(mod_z)
        df_out['Anomaly'] = np.abs(mod_z) > threshold
        
    df_out['Anomaly'] = df_out['Anomaly'].map({True: 'Anomaly', False: 'Normal'})
    
    # Calculate model confidence score (50% to 100%)
    z_diff = np.abs(df_out['Anomaly_Score'].values - threshold)
    df_out['Confidence_Score'] = 50.0 + 50.0 * (z_diff / (z_diff + 1.0))
    return df_out

def run_isolation_forest(df, X_scaled, contamination=0.03, n_estimators=100, random_state=42):
    df_out = df.copy()
    
    model = IsolationForest(
        contamination=contamination,
        n_estimators=n_estimators,
        random_state=random_state
    )
    
    preds = model.fit_predict(X_scaled)
    scores = model.decision_function(X_scaled)
    
    df_out['Anomaly_Score'] = -scores
    df_out['Anomaly'] = preds
    df_out['Anomaly'] = df_out['Anomaly'].map({1: 'Normal', -1: 'Anomaly'})
    
    # Distance from decision boundary (0.0) scaled to 50-100% confidence
    scores_diff = np.abs(scores)
    df_out['Confidence_Score'] = 50.0 + 50.0 * (scores_diff / (scores_diff + 0.1))
    
    return df_out

def run_local_outlier_factor(df, X_scaled, n_neighbors=20, contamination=0.03):
    df_out = df.copy()
    
    model = LocalOutlierFactor(
        n_neighbors=min(n_neighbors, len(X_scaled) - 1),
        contamination=contamination
    )
    
    preds = model.fit_predict(X_scaled)
    scores = -model.negative_outlier_factor_
    
    df_out['Anomaly_Score'] = scores
    df_out['Anomaly'] = preds
    df_out['Anomaly'] = df_out['Anomaly'].map({1: 'Normal', -1: 'Anomaly'})
    
    # LOF score threshold is typically 1.5. Distance scaled to 50-100% confidence
    lof_diff = np.abs(scores - 1.5)
    df_out['Confidence_Score'] = 50.0 + 50.0 * (lof_diff / (lof_diff + 0.5))
    
    return df_out

def run_one_class_svm(df, X_scaled, nu=0.03, kernel='rbf', gamma='scale'):
    df_out = df.copy()
    
    model = OneClassSVM(
        nu=nu,
        kernel=kernel,
        gamma=gamma
    )
    
    preds = model.fit(X_scaled).predict(X_scaled)
    scores = -model.score_samples(X_scaled)
    
    df_out['Anomaly_Score'] = scores
    df_out['Anomaly'] = preds
    df_out['Anomaly'] = df_out['Anomaly'].map({1: 'Normal', -1: 'Anomaly'})
    
    # SVM boundary distance (score samples compared to threshold percentile)
    threshold = np.percentile(scores, 100 * (1 - nu))
    svm_diff = np.abs(scores - threshold)
    df_out['Confidence_Score'] = 50.0 + 50.0 * (svm_diff / (svm_diff + np.std(scores) + 1e-6))
    
    return df_out

def run_autoencoder(df, X_scaled, contamination=0.03, random_state=42):
    from sklearn.neural_network import MLPRegressor
    df_out = df.copy()
    
    if len(X_scaled) < 5:
        df_out['Anomaly_Score'] = np.zeros(len(df_out))
        df_out['Anomaly'] = 'Normal'
        df_out['Confidence_Score'] = np.full(len(df_out), 50.0)
        return df_out
        
    n_features = X_scaled.shape[1]
    bottleneck = max(2, n_features // 2)
    hidden_layers = (n_features, bottleneck, n_features)
    
    model = MLPRegressor(
        hidden_layer_sizes=hidden_layers,
        activation='relu',
        max_iter=250,
        random_state=random_state,
        early_stopping=True,
        n_iter_no_change=10
    )
    
    model.fit(X_scaled, X_scaled)
    X_pred = model.predict(X_scaled)
    
    # Compute reconstruction error (MSE per sample)
    errors = np.mean((X_scaled - X_pred) ** 2, axis=1)
    
    df_out['Anomaly_Score'] = errors
    
    # Threshold for top outliers
    threshold = np.percentile(errors, 100 * (1 - contamination))
    df_out['Anomaly'] = np.where(errors >= threshold, 'Anomaly', 'Normal')
    
    # Confidence score: distance from threshold scaled to 50-100%
    score_diff = np.abs(errors - threshold)
    std_diff = np.std(errors) + 1e-6
    df_out['Confidence_Score'] = 50.0 + 50.0 * (score_diff / (score_diff + std_diff))
    
    return df_out

def run_ensemble_detector(df, X_scaled, selected_features, params=None):
    if params is None:
        params = {}
        
    df_z = run_z_score_detector(df, threshold=params.get('threshold', 2.5), group_by_category=params.get('group_by_category', True))
    df_if = run_isolation_forest(df, X_scaled, contamination=params.get('contamination', 0.03), n_estimators=params.get('n_estimators', 100))
    df_lof = run_local_outlier_factor(df, X_scaled, n_neighbors=params.get('n_neighbors', 20), contamination=params.get('contamination', 0.03))
    df_svm = run_one_class_svm(df, X_scaled, nu=params.get('nu', 0.03), kernel=params.get('kernel', 'rbf'))
    df_ae = run_autoencoder(df, X_scaled, contamination=params.get('contamination', 0.03))
    
    # Extract decisions: 1 = Anomaly, 0 = Normal
    z_anom = (df_z['Anomaly'] == 'Anomaly').astype(int).values
    if_anom = (df_if['Anomaly'] == 'Anomaly').astype(int).values
    lof_anom = (df_lof['Anomaly'] == 'Anomaly').astype(int).values
    svm_anom = (df_svm['Anomaly'] == 'Anomaly').astype(int).values
    ae_anom = (df_ae['Anomaly'] == 'Anomaly').astype(int).values
    
    # Extract scores
    z_scores = df_z['Anomaly_Score'].values
    if_scores = df_if['Anomaly_Score'].values
    lof_scores = df_lof['Anomaly_Score'].values
    svm_scores = df_svm['Anomaly_Score'].values
    ae_scores = df_ae['Anomaly_Score'].values
    
    # Normalize scores to 0-1 scale
    def normalize_scores(scores):
        s_min = np.min(scores)
        s_max = np.max(scores)
        diff = s_max - s_min
        if diff < 1e-6:
            return np.zeros_like(scores)
        return (scores - s_min) / diff
        
    z_norm = normalize_scores(z_scores)
    if_norm = normalize_scores(if_scores)
    lof_norm = normalize_scores(lof_scores)
    svm_norm = normalize_scores(svm_scores)
    ae_norm = normalize_scores(ae_scores)
    
    # Average of normalized scores scaled to 0-100
    unified_scores = (z_norm + if_norm + lof_norm + svm_norm + ae_norm) / 5.0 * 100.0
    
    # Voting logic: If 2 or more models flag as anomaly, class as anomaly
    total_votes = z_anom + if_anom + lof_anom + svm_anom + ae_anom
    ensemble_preds = np.where(total_votes >= 2, 'Anomaly', 'Normal')
    
    # Confidence Score: percentage of agreement (50% to 100%)
    confidence_scores = np.where(
        ensemble_preds == 'Anomaly',
        (total_votes / 5.0) * 100.0,
        ((5.0 - total_votes) / 5.0) * 100.0
    )
    
    df_out = df.copy()
    df_out['Anomaly_Score'] = unified_scores
    df_out['Anomaly'] = ensemble_preds
    df_out['Confidence_Score'] = confidence_scores
    
    # Retain individual models' labels/votes for analytics/radar graphs
    df_out['Z_Score_Vote'] = z_anom
    df_out['IF_Vote'] = if_anom
    df_out['LOF_Vote'] = lof_anom
    df_out['SVM_Vote'] = svm_anom
    df_out['AE_Vote'] = ae_anom
    
    return df_out

def detect_anomalies_pipeline(df, model_name="Isolation Forest", selected_features=None, params=None):
    if params is None:
        params = {}
        
    df_feat, X_scaled, features_used = preprocess_and_engineer_features(df, selected_features)
    
    if model_name == "Z-Score":
        threshold = params.get('threshold', 2.5)
        group_by = params.get('group_by_category', True)
        df_result = run_z_score_detector(df_feat, threshold=threshold, group_by_category=group_by)
    elif model_name == "Isolation Forest":
        contamination = params.get('contamination', 0.03)
        n_estimators = params.get('n_estimators', 100)
        df_result = run_isolation_forest(df_feat, X_scaled, contamination=contamination, n_estimators=n_estimators)
    elif model_name == "Local Outlier Factor":
        n_neighbors = params.get('n_neighbors', 20)
        contamination = params.get('contamination', 0.03)
        df_result = run_local_outlier_factor(df_feat, X_scaled, n_neighbors=n_neighbors, contamination=contamination)
    elif model_name == "One-Class SVM":
        nu = params.get('nu', 0.03)
        kernel = params.get('kernel', 'rbf')
        df_result = run_one_class_svm(df_feat, X_scaled, nu=nu, kernel=kernel)
    elif model_name == "Autoencoder":
        contamination = params.get('contamination', 0.03)
        df_result = run_autoencoder(df_feat, X_scaled, contamination=contamination)
    elif model_name == "Ensemble":
        df_result = run_ensemble_detector(df_feat, X_scaled, features_used, params=params)
    else:
        raise ValueError(f"Unknown model name: {model_name}")
        
    return df_result, features_used

