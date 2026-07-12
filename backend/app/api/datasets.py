from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
import pandas as pd
import numpy as np
import io
import json
from datetime import datetime

from app.core.database import get_db
from app.core.dependencies import get_current_user, RoleChecker
from app.db_models import User, Dataset, Transaction, ActivityLog
from app.models import detect_anomalies_pipeline, preprocess_and_engineer_features
from app.explainer import explain_anomaly
from app.forecaster import ExpenseForecaster

router = APIRouter(prefix="/datasets", tags=["datasets"])

@router.get("/demo-data")
def get_demo_data(db: Session = Depends(get_db)):
    """
    Checks if a demo dataset exists in the database. If not, generates one,
    saves it to the database, and returns the records.
    """
    admin = db.query(User).filter(User.role == "Admin").first()
    admin_id = admin.id if admin else 1
    
    demo_dataset = db.query(Dataset).filter(Dataset.filename == "synthetic_demo_ledger.csv").first()
    if not demo_dataset:
        from app.generator import ExpenseDataGenerator
        generator = ExpenseDataGenerator(seed=42)
        df_base = generator.generate_base_dataset(days=180)
        df_final = generator.inject_anomalies(df_base)
        
        df_final['Date'] = pd.to_datetime(df_final['Date']).dt.strftime('%Y-%m-%d')
        records = df_final.replace({np.nan: None}).to_dict(orient="records")
        
        demo_dataset = Dataset(
            user_id=admin_id,
            filename="synthetic_demo_ledger.csv",
            status="Saved"
        )
        db.add(demo_dataset)
        db.commit()
        db.refresh(demo_dataset)
        
        db_txns = []
        for txn in records:
            db_txn = Transaction(
                dataset_id=demo_dataset.id,
                transaction_id=txn.get("Transaction_ID"),
                date=txn.get("Date"),
                time=txn.get("Time"),
                category=txn.get("Category"),
                amount=float(txn.get("Amount", 0.0)),
                description=txn.get("Description"),
                payment_method=txn.get("Payment_Method"),
                is_anomaly=txn.get("Is_Anomaly", False),
                anomaly="Anomaly" if txn.get("Is_Anomaly", False) else "Normal",
                anomaly_type=txn.get("Anomaly_Type", "Normal"),
                anomaly_score=0.0,
                confidence_score=0.0
            )
            db_txns.append(db_txn)
        db.add_all(db_txns)
        db.commit()
        
    txns = db.query(Transaction).filter(Transaction.dataset_id == demo_dataset.id).all()
    records = []
    for t in txns:
        records.append({
            "Transaction_ID": t.transaction_id,
            "Date": t.date,
            "Time": t.time,
            "Category": t.category,
            "Amount": t.amount,
            "Description": t.description,
            "Payment_Method": t.payment_method,
            "Is_Anomaly": t.is_anomaly,
            "Anomaly": t.anomaly,
            "Anomaly_Type": t.anomaly_type,
            "Anomaly_Score": t.anomaly_score,
            "Confidence_Score": t.confidence_score,
            "Resolved": t.resolved
        })
        
    return {
        "status": "success",
        "dataset_id": demo_dataset.id,
        "count": len(records),
        "data": records
    }

@router.post("/upload-csv")
async def upload_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Receives an uploaded CSV file, parses it, and creates a dataset record in the DB.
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
        
        # Save dataset entry to database
        db_dataset = Dataset(
            user_id=current_user.id,
            filename=file.filename,
            status="Uploaded"
        )
        db.add(db_dataset)
        db.commit()
        db.refresh(db_dataset)

        # Log action
        log = ActivityLog(
            user_id=current_user.id,
            username=current_user.username,
            action="Dataset Upload",
            details=f"Uploaded dataset '{file.filename}' (Dataset ID: {db_dataset.id})"
        )
        db.add(log)
        db.commit()
        
        return {
            "status": "success",
            "dataset_id": db_dataset.id,
            "columns": columns,
            "count": len(records),
            "data": records
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse CSV: {str(e)}")

@router.post("/{dataset_id}/save-transactions")
def save_transactions(
    dataset_id: int,
    payload: Dict[str, Any],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Saves parsed and mapped transactions of a dataset to the database.
    """
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
        
    transactions = payload.get("transactions", [])
    if not transactions:
        raise HTTPException(status_code=400, detail="No transactions provided")
        
    try:
        # Delete existing transactions for this dataset if any
        db.query(Transaction).filter(Transaction.dataset_id == dataset_id).delete()
        
        db_txns = []
        for txn in transactions:
            db_txn = Transaction(
                dataset_id=dataset_id,
                transaction_id=txn.get("Transaction_ID"),
                date=txn.get("Date"),
                time=txn.get("Time"),
                category=txn.get("Category"),
                amount=float(txn.get("Amount", 0.0)),
                description=txn.get("Description"),
                payment_method=txn.get("Payment_Method"),
                is_anomaly=False,
                anomaly="Normal",
                anomaly_type="Normal",
                anomaly_score=0.0,
                confidence_score=0.0
            )
            db_txns.append(db_txn)
            
        db.add_all(db_txns)
        dataset.status = "Saved"
        db.commit()
        
        # Log action
        log = ActivityLog(
            user_id=current_user.id,
            username=current_user.username,
            action="Save Transactions",
            details=f"Saved {len(db_txns)} transactions for dataset ID: {dataset_id}"
        )
        db.add(log)
        db.commit()
        
        return {"status": "success", "count": len(db_txns)}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to save transactions: {str(e)}")

@router.get("/list", response_model=List[Dict[str, Any]])
def list_datasets(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    datasets = db.query(Dataset).order_by(Dataset.upload_timestamp.desc()).all()
    return [
        {
            "id": d.id,
            "filename": d.filename,
            "upload_timestamp": d.upload_timestamp.strftime("%Y-%m-%d %H:%M:%S"),
            "status": d.status,
            "uploader": d.user.username
        } for d in datasets
    ]

@router.post("/{dataset_id}/analyze")
def analyze_dataset(
    dataset_id: int,
    payload: Dict[str, Any],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Runs anomaly detection on a database-stored dataset.
    Updates the database with computed anomaly details, scores, and explanations, and returns results.
    """
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
        
    model_name = payload.get("model_name", "Isolation Forest")
    selected_features = payload.get("selected_features", ["Amount", "Hour", "DayOfWeek", "TimeDelta", "Amount_to_CategoryMedian_Ratio"])
    params = payload.get("params", {})
    
    # Retrieve transactions
    txns = db.query(Transaction).filter(Transaction.dataset_id == dataset_id).all()
    if not txns:
        raise HTTPException(status_code=400, detail="No transactions stored for this dataset. Please save transactions first.")
        
    # Convert database transactions to list of dicts for pipeline
    txn_dicts = []
    for t in txns:
        txn_dicts.append({
            "Transaction_ID": t.transaction_id,
            "Date": t.date,
            "Time": t.time,
            "Category": t.category,
            "Amount": t.amount,
            "Description": t.description,
            "Payment_Method": t.payment_method
        })
        
    try:
        df = pd.DataFrame(txn_dicts)
        
        # Format types
        df['Amount'] = pd.to_numeric(df['Amount'], errors='coerce').fillna(0.0)
        df['Date'] = pd.to_datetime(df['Date'])
        
        # Run detection pipeline
        df_results, features_used = detect_anomalies_pipeline(
            df, 
            model_name=model_name, 
            selected_features=selected_features, 
            params=params
        )
        
        # Precompute PCA for 2D visualization
        pca_coords = []
        try:
            _, X_scaled, _ = preprocess_and_engineer_features(df, selected_features)
            if X_scaled.shape[1] >= 2:
                from sklearn.decomposition import PCA
                pca = PCA(n_components=2, random_state=42)
                components = pca.fit_transform(X_scaled)
                pca_coords = [
                    {"pc1": float(row[0]), "pc2": float(row[1])} for row in components
                ]
        except Exception as pca_err:
            print(f"PCA warning: {pca_err}")
            
        # Precompute Feature shifts
        feature_shift = []
        try:
            _, X_scaled, _ = preprocess_and_engineer_features(df, selected_features)
            feat_df = pd.DataFrame(X_scaled, columns=features_used)
            feat_df['Anomaly'] = df_results['Anomaly'].values
            
            grouped = feat_df.groupby('Anomaly')[features_used].mean()
            if 'Anomaly' in grouped.index and 'Normal' in grouped.index:
                for col in features_used:
                    shift = float(grouped.loc['Anomaly', col] - grouped.loc['Normal', col])
                    feature_shift.append({"feature": col, "shift": shift})
        except Exception as shift_err:
            print(f"Feature shift calculation warning: {shift_err}")

        # Compile explainers and update DB transactions
        df_results['Date'] = df_results['Date'].dt.strftime('%Y-%m-%d')
        results_clean = df_results.replace({np.nan: None}).to_dict(orient="records")
        
        # Cache results in the database
        txn_map = {t.transaction_id: t for t in txns}
        for row in results_clean:
            txn_id = row["Transaction_ID"]
            db_txn = txn_map.get(txn_id)
            if db_txn:
                # Retain manual resolutions if active
                if db_txn.resolved:
                    row["Anomaly"] = "Normal"
                    row["Is_Anomaly"] = False
                    row["Anomaly_Type"] = "Normal (Resolved)"
                    row["Resolved"] = True
                else:
                    db_txn.is_anomaly = row["Anomaly"] == "Anomaly"
                    db_txn.anomaly = row["Anomaly"]
                    db_txn.anomaly_type = row["Anomaly_Type"]
                    db_txn.anomaly_score = float(row["Anomaly_Score"] or 0.0)
                    db_txn.confidence_score = float(row["Confidence_Score"] or 0.0)
                    
                    # Compute & store local explanations for anomalies
                    if db_txn.is_anomaly:
                        expl = explain_anomaly(txn_id, df_results)
                        db_txn.explanation_summary = expl.get("Summary")
                        db_txn.explanation_detailed = expl.get("Detailed")
                        row["Explanation_Summary"] = expl.get("Summary")
                        row["Explanation_Detailed"] = expl.get("Detailed")
                        
        dataset.status = "Analyzed"
        db.commit()
        
        # Log action
        log = ActivityLog(
            user_id=current_user.id,
            username=current_user.username,
            action="Run Audit",
            details=f"Analyzed dataset ID: {dataset_id} using model: {model_name}"
        )
        db.add(log)
        db.commit()
        
        return {
            "status": "success",
            "data": results_clean,
            "pca": pca_coords,
            "features_used": features_used,
            "feature_shift": feature_shift
        }
    except Exception as e:
        db.rollback()
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

@router.post("/resolve/{transaction_id}")
def resolve_anomaly(
    transaction_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Resolves/approves an anomalous transaction, flagging it safe.
    Requires Manager or Admin permissions.
    """
    RoleChecker(["Manager", "Admin"])(current_user)
    
    txns = db.query(Transaction).filter(Transaction.transaction_id == transaction_id).all()
    if not txns:
        raise HTTPException(status_code=404, detail="Transaction not found")
        
    for txn in txns:
        txn.resolved = True
        txn.anomaly = "Normal"
        txn.is_anomaly = False
        txn.anomaly_type = "Normal (Resolved)"
        
    db.commit()
    
    # Log action
    log = ActivityLog(
        user_id=current_user.id,
        username=current_user.username,
        action="Resolve Anomaly",
        details=f"Approved transaction {transaction_id} as safe"
    )
    db.add(log)
    db.commit()
    
    return {"status": "success", "message": f"Transaction {transaction_id} successfully marked as resolved."}

@router.get("/activity-logs")
def get_activity_logs(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Fetches all activity logs. Requires Admin or Manager.
    """
    RoleChecker(["Manager", "Admin"])(current_user)
    logs = db.query(ActivityLog).order_by(ActivityLog.timestamp.desc()).limit(200).all()
    return [
        {
            "id": l.id,
            "username": l.username or "System",
            "action": l.action,
            "timestamp": l.timestamp.strftime("%Y-%m-%d %H:%M:%S"),
            "details": l.details
        } for l in logs
    ]

# Admin management
@router.get("/admin/users")
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Admin-only: lists all registered platform users.
    """
    RoleChecker(["Admin"])(current_user)
    users = db.query(User).order_by(User.id).all()
    return [
        {
            "id": u.id,
            "username": u.username,
            "email": u.email,
            "role": u.role
        } for u in users
    ]

@router.put("/admin/users/{user_id}/role")
def update_user_role(
    user_id: int,
    payload: Dict[str, str],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Admin-only: updates user permissions/roles.
    """
    RoleChecker(["Admin"])(current_user)
    new_role = payload.get("role")
    if new_role not in ["Auditor", "Manager", "Admin"]:
        raise HTTPException(status_code=400, detail="Invalid role specification")
        
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
        
    if target_user.username == current_user.username:
        raise HTTPException(status_code=400, detail="Admins cannot change their own roles")
        
    old_role = target_user.role
    target_user.role = new_role
    db.commit()
    
    # Log action
    log = ActivityLog(
        user_id=current_user.id,
        username=current_user.username,
        action="Update Role",
        details=f"Updated role of {target_user.username} from {old_role} to {new_role}"
    )
    db.add(log)
    db.commit()
    
    return {"status": "success", "message": f"Updated {target_user.username}'s role to {new_role}"}
