from fastapi import APIRouter, Depends, HTTPException, Response, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
import io

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.db_models import User, Dataset, Transaction, AuditReport, ActivityLog
from app.services.pdf_service import generate_pdf_report

router = APIRouter(prefix="/reports", tags=["reports"])

@router.post("/{dataset_id}/generate-pdf")
def create_pdf_report(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Generates a PDF audit report, caches it in the database, and returns the PDF file stream.
    """
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
        
    # Get all transactions
    txns = db.query(Transaction).filter(Transaction.dataset_id == dataset_id).all()
    if not txns:
        raise HTTPException(status_code=400, detail="No transactions to audit. Analyze first.")
        
    try:
        # Calculate summary statistics
        total_spend = sum(t.amount for t in txns)
        total_count = len(txns)
        anomaly_count = sum(1 for t in txns if t.anomaly == "Anomaly")
        anomaly_ratio = (anomaly_count / total_count * 100.0) if total_count > 0 else 0.0
        
        summary_stats = {
            "total_spend": total_spend,
            "total_count": total_count,
            "anomaly_count": anomaly_count,
            "anomaly_ratio": anomaly_ratio
        }
        
        # Prepare list of dicts for PDF service
        txn_list = []
        for t in txns:
            txn_list.append({
                "transaction_id": t.transaction_id,
                "date": t.date,
                "category": t.category,
                "amount": t.amount,
                "description": t.description,
                "anomaly": t.anomaly,
                "anomaly_score": t.anomaly_score
            })
            
        # Generate pdf report bytes
        pdf_bytes = generate_pdf_report(
            dataset_name=dataset.filename,
            uploader=current_user.username,
            transactions=txn_list,
            summary_stats=summary_stats
        )
        
        # Save to database
        db_report = AuditReport(
            user_id=current_user.id,
            dataset_id=dataset_id,
            report_name=f"Audit_Report_{dataset.filename.replace('.csv', '')}.pdf",
            pdf_data=pdf_bytes
        )
        db.add(db_report)
        
        # Log action
        log = ActivityLog(
            user_id=current_user.id,
            username=current_user.username,
            action="Generate PDF Report",
            details=f"Generated and saved PDF report for dataset ID: {dataset_id}"
        )
        db.add(log)
        db.commit()
        
        # Return PDF stream
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename=Audit_Report_{dataset_id}.pdf"
            }
        )
        
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to compile PDF report: {str(e)}")

@router.get("/list", response_model=list)
def list_reports(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    List all generated PDF reports.
    """
    reports = db.query(AuditReport).order_by(AuditReport.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "report_name": r.report_name,
            "dataset_id": r.dataset_id,
            "dataset_filename": r.dataset.filename,
            "created_at": r.created_at.strftime("%Y-%m-%d %H:%M:%S"),
            "generated_by": r.user.username
        } for r in reports
    ]

@router.get("/download/{report_id}")
def download_saved_report(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Downloads a previously compiled PDF report from the database.
    """
    report = db.query(AuditReport).filter(AuditReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Audit report not found")
        
    # Log action
    log = ActivityLog(
        user_id=current_user.id,
        username=current_user.username,
        action="Download PDF Report",
        details=f"Downloaded saved PDF report ID: {report_id} ({report.report_name})"
    )
    db.add(log)
    db.commit()
    
    return Response(
        content=report.pdf_data,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename={report.report_name}"
        }
    )
