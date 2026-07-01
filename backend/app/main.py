from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import pandas as pd
import numpy as np
import io
import json
import time
from sklearn.decomposition import PCA

# Local app modules
from app.generator import get_or_create_dataset
from app.models import detect_anomalies_pipeline, preprocess_and_engineer_features
from app.explainer import explain_anomaly
from app.forecaster import ExpenseForecaster

class ForecastRequest(BaseModel):
    transactions: List[Dict[str, Any]]
    forecast_days: Optional[int] = 30

class CompareRequest(BaseModel):
    transactions: List[Dict[str, Any]]
    selected_features: List[str]
    params: Dict[str, Any]


app = FastAPI(
    title="Yoyo Anomaly Detection Backend API",
    description="REST API for ML Expense Anomaly Detection",
    version="1.0.0"
)

# Enable CORS for frontend Vite application
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For production, restrict this to the frontend origin
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class AnalyzeRequest(BaseModel):
    transactions: List[Dict[str, Any]]
    model_name: str
    selected_features: List[str]
    params: Dict[str, Any]

@app.get("/api/health")
def health_check():
    return {"status": "healthy", "service": "Yoyo Anomaly Detection ML API"}

@app.get("/api/demo-data")
def get_demo_data():
    """
    Generates and returns the standard synthetic demo dataset.
    """
    try:
        # Generate demo dataset in-memory
        from app.generator import ExpenseDataGenerator
        generator = ExpenseDataGenerator(seed=42)
        df_base = generator.generate_base_dataset(days=180)
        df_final = generator.inject_anomalies(df_base)
        
        # Safe JSON serialization prep
        df_final['Date'] = pd.to_datetime(df_final['Date']).dt.strftime('%Y-%m-%d')
        # Replace NaNs with None (null in JSON)
        records = df_final.replace({np.nan: None}).to_dict(orient="records")
        return {"status": "success", "count": len(records), "data": records}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate demo data: {str(e)}")

@app.post("/api/upload-csv")
async def upload_csv(file: UploadFile = File(...)):
    """
    Receives an uploaded CSV file, parses it, and returns the raw rows and column list.
    """
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="Only CSV files are supported.")
        
    try:
        contents = await file.read()
        df = pd.read_csv(io.BytesIO(contents))
        
        # Replace NaNs with None for JSON compatibility
        df_clean = df.replace({np.nan: None})
        columns = df.columns.tolist()
        records = df_clean.to_dict(orient="records")
        
        return {
            "status": "success",
            "columns": columns,
            "count": len(records),
            "data": records
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse CSV: {str(e)}")

@app.post("/api/analyze")
def analyze_data(request: AnalyzeRequest):
    """
    Accepts standardized transaction records, engineers features, trains the chosen model,
    projects the space using PCA, and computes feature shifts.
    """
    try:
        df = pd.DataFrame(request.transactions)
        if len(df) == 0:
            return {"status": "success", "data": [], "pca": [], "features_used": [], "feature_shift": []}
            
        # Ensure proper column data types
        df['Amount'] = pd.to_numeric(df['Amount'], errors='coerce').fillna(0.0)
        if 'Date' in df.columns:
            df['Date'] = pd.to_datetime(df['Date'])
        else:
            df['Date'] = pd.to_datetime('2026-01-01')
            
        # Run detection pipeline
        df_results, features_used = detect_anomalies_pipeline(
            df, 
            model_name=request.model_name, 
            selected_features=request.selected_features, 
            params=request.params
        )
        
        # 1. Compute PCA for 2D visualization
        pca_coords = []
        try:
            _, X_scaled, _ = preprocess_and_engineer_features(df, request.selected_features)
            if X_scaled.shape[1] >= 2:
                pca = PCA(n_components=2, random_state=42)
                components = pca.fit_transform(X_scaled)
                pca_coords = [
                    {"pc1": float(row[0]), "pc2": float(row[1])} for row in components
                ]
        except Exception as pca_err:
            # PCA might fail if dataset is too small or singular
            print(f"PCA warning: {pca_err}")
            
        # 2. Compute Feature shifts for explainability diagnostics
        feature_shift = []
        try:
            # We want to calculate the difference of scaled feature averages (Anomaly - Normal)
            _, X_scaled, _ = preprocess_and_engineer_features(df, request.selected_features)
            feat_df = pd.DataFrame(X_scaled, columns=features_used)
            feat_df['Anomaly'] = df_results['Anomaly'].values
            
            grouped = feat_df.groupby('Anomaly')[features_used].mean()
            if 'Anomaly' in grouped.index and 'Normal' in grouped.index:
                for col in features_used:
                    shift = float(grouped.loc['Anomaly', col] - grouped.loc['Normal', col])
                    feature_shift.append({"feature": col, "shift": shift})
        except Exception as shift_err:
            print(f"Feature shift calculation warning: {shift_err}")

        # 3. Format Date/Datetime for output JSON serialization
        df_results['Date'] = df_results['Date'].dt.strftime('%Y-%m-%d')
        if 'Datetime' in df_results.columns:
            df_results['Datetime'] = df_results['Datetime'].dt.strftime('%Y-%m-%d %H:%M:%S')
            
        results_clean = df_results.replace({np.nan: None}).to_dict(orient="records")
        
        return {
            "status": "success",
            "data": results_clean,
            "pca": pca_coords,
            "features_used": features_used,
            "feature_shift": feature_shift
        }
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

@app.post("/api/explain")
def get_explanation(request: Dict[str, Any]):
    """
    Returns localized explainability text and severity benchmarks for a transaction.
    """
    txn_id = request.get("transaction_id")
    transactions = request.get("transactions")
    
    if not txn_id or not transactions:
        raise HTTPException(status_code=400, detail="Missing transaction_id or transactions data.")
        
    try:
        df = pd.DataFrame(transactions)
        explanation = explain_anomaly(txn_id, df)
        return {"status": "success", "explanation": explanation}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Explainability check failed: {str(e)}")

@app.post("/api/forecast")
def get_forecast(request: ForecastRequest):
    """
    Receives transactions, runs the Ridge regression time-series forecasting,
    and returns daily projections, category-wise predictions, and budget overrun risk.
    """
    try:
        forecaster = ExpenseForecaster()
        results = forecaster.fit_and_predict(request.transactions, forecast_days=request.forecast_days)
        return results
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Forecasting failed: {str(e)}")

@app.post("/api/compare-models")
def compare_models(request: CompareRequest):
    """
    Runs all 4 outlier models plus the Ensemble method on the dataset
    and calculates statistical metrics (Precision, Recall, F1, Detection Rate, Runtime)
    using 'Is_Anomaly' as the ground truth label.
    """
    if len(request.transactions) == 0:
        return {"status": "success", "metrics": []}
        
    try:
        df = pd.DataFrame(request.transactions)
        
        # Ensure 'Is_Anomaly' exists and is correctly typed
        if 'Is_Anomaly' not in df.columns:
            # Fallback if ground truth is not uploaded
            df['Is_Anomaly'] = False
        else:
            # Convert values (like string 'true' or True) to boolean
            df['Is_Anomaly'] = df['Is_Anomaly'].apply(lambda x: str(x).lower() == 'true' or x is True)
            
        models_to_compare = ["Isolation Forest", "Z-Score", "Local Outlier Factor", "One-Class SVM", "Ensemble"]
        metrics = []
        
        for model_name in models_to_compare:
            t0 = time.perf_counter()
            df_result, _ = detect_anomalies_pipeline(
                df,
                model_name=model_name,
                selected_features=request.selected_features,
                params=request.params
            )
            t1 = time.perf_counter()
            duration_ms = (t1 - t0) * 1000.0
            
            # Ground truth vs Predictions
            ground_truth = df['Is_Anomaly'].values
            predictions = (df_result['Anomaly'] == 'Anomaly').values
            
            tp = int(np.sum((predictions == True) & (ground_truth == True)))
            fp = int(np.sum((predictions == True) & (ground_truth == False)))
            fn = int(np.sum((predictions == False) & (ground_truth == True)))
            tn = int(np.sum((predictions == False) & (ground_truth == False)))
            
            precision = float(tp) / (tp + fp) if (tp + fp) > 0 else 0.0
            recall = float(tp) / (tp + fn) if (tp + fn) > 0 else 0.0
            f1 = 2.0 * precision * recall / (precision + recall) if (precision + recall) > 0.0 else 0.0
            detection_rate = float(np.sum(predictions)) / len(predictions) if len(predictions) > 0 else 0.0
            
            metrics.append({
                "model": model_name,
                "precision": round(precision, 4),
                "recall": round(recall, 4),
                "f1_score": round(f1, 4),
                "detection_rate": round(detection_rate * 100.0, 2), # percentage
                "runtime_ms": round(duration_ms, 2)
            })
            
        return {"status": "success", "metrics": metrics}
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Model comparison failed: {str(e)}")

