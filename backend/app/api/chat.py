from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional, Dict, Any
import re

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.db_models import User, Transaction, Dataset

router = APIRouter(prefix="/chat", tags=["chat"])

class ChatRequest(BaseModel):
    query: str
    dataset_id: Optional[int] = None

@router.post("")
def chatbot_assist(
    req: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = req.query.strip().lower()
    dataset_id = req.dataset_id
    
    # Fallback to the latest dataset if not specified
    if not dataset_id:
        latest_dataset = db.query(Dataset).order_by(Dataset.upload_timestamp.desc()).first()
        if latest_dataset:
            dataset_id = latest_dataset.id
            
    if not dataset_id:
        return {
            "reply": "I don't see any transaction ledger loaded in the database. Please upload a dataset first so I can analyze it for you."
        }
        
    txns = db.query(Transaction).filter(Transaction.dataset_id == dataset_id).all()
    if not txns:
        return {
            "reply": "The active dataset does not contain any transaction records. Please analyze the data first."
        }
        
    anomalies = [t for t in txns if t.anomaly == "Anomaly"]
    total_spend = sum(t.amount for t in txns)
    
    # 1. Greetings
    if any(greet in query for greet in ["hello", "hi", "hey", "greetings"]):
        return {
            "reply": f"Greetings! I am scanning the active database (Dataset ID: {dataset_id}) containing {len(txns)} transactions. I have flagged {len(anomalies)} active anomalies. How can I help you audit these records today?"
        }
        
    # 2. Match Specific Category query (e.g. food, travel, shopping)
    categories = list(set(t.category.lower() for t in txns))
    matched_cat = None
    for cat in categories:
        if cat in query:
            matched_cat = cat
            break
            
    # 3. Anomaly listing queries
    if any(kw in query for kw in ["anomaly", "anomalies", "flag", "outlier"]):
        if matched_cat:
            cat_anoms = [a for a in anomalies if a.category.lower() == matched_cat]
            if not cat_anoms:
                return {
                    "reply": f"No active anomalies detected in the '{matched_cat.capitalize()}' category. Everything looks green!"
                }
            lines = [f"• {a.transaction_id}: ₹{a.amount:,.2f} ({a.description or 'Unlabeled'}) — {a.anomaly_type}" for a in cat_anoms[:5]]
            extra = f"\n...and {len(cat_anoms) - 5} more." if len(cat_anoms) > 5 else ""
            return {
                "reply": f"Found {len(cat_anoms)} flag(s) in '{matched_cat.capitalize()}':\n" + "\n".join(lines) + extra
            }
        else:
            if not anomalies:
                return {
                    "reply": "All clear! There are currently no active anomalies flagged in the ledger."
                }
            lines = [f"• {a.transaction_id}: ₹{a.amount:,.2f} ({a.category} - {a.description or 'Unlabeled'}) — {a.anomaly_type}" for a in anomalies[:5]]
            extra = f"\n...and {len(anomalies) - 5} more." if len(anomalies) > 5 else ""
            return {
                "reply": f"ExpenseGuardian AI has flagged {len(anomalies)} anomalies in the ledger:\n" + "\n".join(lines) + extra
            }
            
    # 4. Spending calculations queries
    if any(kw in query for kw in ["spend", "spending", "cost", "total", "how much"]):
        if matched_cat:
            cat_total = sum(t.amount for t in txns if t.category.lower() == matched_cat)
            cat_anom_total = sum(t.amount for t in anomalies if t.category.lower() == matched_cat)
            return {
                "reply": f"Total spend in '{matched_cat.capitalize()}' sums to ₹{cat_total:,.2f}. Out of this, ₹{cat_anom_total:,.2f} is currently flagged under alert parameters."
            }
        return {
            "reply": f"Total spending on this ledger is ₹{total_spend:,.2f} spread across {len(txns)} transactions. The largest category outlay is {max(set(t.category for t in txns), key=lambda x: sum(t.amount for t in txns if t.category == x))}."
        }
        
    # 5. Highest / Peak transaction query
    if any(kw in query for kw in ["highest", "largest", "biggest", "top", "max"]):
        highest_txn = max(txns, key=lambda t: t.amount, default=None)
        if highest_txn:
            status_text = "⚠️ FLAG OUTLIER" if highest_txn.anomaly == "Anomaly" else "✅ NORMAL"
            return {
                "reply": f"The single largest outlay is ₹{highest_txn.amount:,.2f} at '{highest_txn.description}' (Category: {highest_txn.category}) on {highest_txn.date} at {highest_txn.time}. It is currently classified as {status_text}."
            }
            
    # 6. Specific transaction lookup (e.g. TXN-1014)
    txn_match = re.search(r"txn-\d+", query)
    if txn_match:
        txn_id = txn_match.group(0).upper()
        match = next((t for t in txns if t.transaction_id == txn_id), None)
        if match:
            is_anom = match.anomaly == "Anomaly"
            is_resolved = match.resolved
            classification = "⚠️ FLAG OUTLIER" if is_anom else "🛡️ APPROVED SAFE" if is_resolved else "✅ NORMAL"
            reply_text = f"Transaction {txn_id} ({match.description}) was processed on {match.date} {match.time} under '{match.category}' for ₹{match.amount:,.2f} using {match.payment_method or 'Generic'}. Classification: {classification}."
            if is_anom and match.explanation_detailed:
                reply_text += f"\n\nDiagnostic Reason: {match.explanation_detailed}"
            elif is_anom:
                reply_text += f"\n\nTrigger details: \"{match.anomaly_type}\" (Confidence: {match.confidence_score:.1f}%)."
            return {"reply": reply_text}
        else:
            return {"reply": f"I couldn't locate transaction {txn_id} in the active database dataset. Double-check the ID."}
            
    # 7. Savings optimization advice
    if any(kw in query for kw in ["save", "saving", "reduce", "optimize"]):
        shopping_spend = sum(t.amount for t in txns if t.category == "Shopping")
        return {
            "reply": f"Based on active database patterns, here are key savings recommendations:\n"
                     f"1. **Shopping Optimization**: You have spent ₹{shopping_spend:,.2f} on Shopping. Capping this by 15% would yield monthly savings of ₹{shopping_spend * 0.15:,.2f}.\n"
                     f"2. **Weekend Caps**: Weekend expenses skew high. Hard limit bounds on leisure travel & dining will optimize category Z-Scores."
        }
        
    # Default fallback
    return {
        "reply": "I am tracking your ledger metrics. Try asking me:\n"
                 "- \"Show all anomaly flags\"\n"
                 "- \"How much did I spend in total?\"\n"
                 "- \"Explain transaction TXN-1014\"\n"
                 "- \"What is my highest transaction?\"\n"
                 "- \"Suggest savings opportunities\""
    }
