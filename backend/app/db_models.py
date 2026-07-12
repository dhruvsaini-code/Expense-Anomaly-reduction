from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, LargeBinary
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, default="Auditor")  # Auditor, Manager, Admin

    datasets = relationship("Dataset", back_populates="user")
    activity_logs = relationship("ActivityLog", back_populates="user")
    reports = relationship("AuditReport", back_populates="user")

class Dataset(Base):
    __tablename__ = "datasets"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    filename = Column(String, nullable=False)
    upload_timestamp = Column(DateTime, default=datetime.utcnow)
    status = Column(String, default="Uploaded")  # Uploaded, Analyzed

    user = relationship("User", back_populates="datasets")
    transactions = relationship("Transaction", back_populates="dataset", cascade="all, delete-orphan")
    reports = relationship("AuditReport", back_populates="dataset", cascade="all, delete-orphan")

class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id"), nullable=False)
    transaction_id = Column(String, index=True, nullable=False)
    date = Column(String, nullable=False)
    time = Column(String, nullable=False)
    category = Column(String, nullable=False)
    amount = Column(Float, nullable=False)
    description = Column(String)
    payment_method = Column(String)
    is_anomaly = Column(Boolean, default=False)
    anomaly = Column(String, default="Normal")  # Anomaly, Normal
    anomaly_type = Column(String, default="Normal")
    anomaly_score = Column(Float, default=0.0)
    confidence_score = Column(Float, default=0.0)
    
    # Pre-computed explainable AI reasons
    explanation_summary = Column(String)
    explanation_detailed = Column(String)
    
    # Resolution flag
    resolved = Column(Boolean, default=False)

    dataset = relationship("Dataset", back_populates="transactions")

class AuditReport(Base):
    __tablename__ = "audit_reports"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    dataset_id = Column(Integer, ForeignKey("datasets.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    report_name = Column(String, nullable=False)
    pdf_data = Column(LargeBinary, nullable=False)

    user = relationship("User", back_populates="reports")
    dataset = relationship("Dataset", back_populates="reports")

class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    username = Column(String, nullable=True)
    action = Column(String, nullable=False)  # Login, Upload, Resolve, Tune, etc.
    timestamp = Column(DateTime, default=datetime.utcnow)
    details = Column(String, nullable=True)

    user = relationship("User", back_populates="activity_logs")
