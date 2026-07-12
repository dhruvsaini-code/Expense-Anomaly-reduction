from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
import uvicorn

# Core config & database
from app.core.config import settings
from app.core.database import engine, Base, SessionLocal
from app.db_models import User, ActivityLog

# Routers
from app.api import auth, datasets, reports, chat

# Auto-create tables on launch
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="SaaS Enterprise Expense Anomaly Detection API",
    version="1.0.0"
)

# CORS configurations
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Restrict origin for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include sub-routers
app.include_router(auth.router, prefix="/api")
app.include_router(datasets.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(chat.router, prefix="/api")

# Seed default user accounts on startup
@app.on_event("startup")
def seed_default_users():
    db = SessionLocal()
    try:
        from app.core.security import get_password_hash
        
        users_to_seed = [
            ("admin", "admin@expenseguardian.ai", "admin123", "Admin"),
            ("manager", "manager@expenseguardian.ai", "manager123", "Manager"),
            ("auditor", "auditor@expenseguardian.ai", "auditor123", "Auditor")
        ]
        
        for username, email, pwd, role in users_to_seed:
            existing = db.query(User).filter(User.username == username).first()
            if not existing:
                db_user = User(
                    username=username,
                    email=email,
                    password_hash=get_password_hash(pwd),
                    role=role
                )
                db.add(db_user)
                db.commit()
                
                # Log action
                log = ActivityLog(
                    username="System",
                    action="Seed Account",
                    details=f"Seeded default account: {username} ({role})"
                )
                db.add(log)
                db.commit()
                print(f"Seeded default account: {username} ({role})")
    except Exception as e:
        print(f"User seeding skipped/failed: {e}")
    finally:
        db.close()

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy", 
        "service": settings.PROJECT_NAME, 
        "database": str(engine.url)
    }

if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
