import os

class Settings:
    PROJECT_NAME: str = "ExpenseGuardian AI"
    API_V1_STR: str = "/api"
    
    # Security config
    SECRET_KEY: str = os.getenv("SECRET_KEY", "expense_guardian_secure_secret_key_change_me_in_prod")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    
    # Database config - default to SQLite in-workspace for zero-setup, support Postgres in Prod/Docker
    # Use SQLite file locally to persist uploaded data
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", 
        "sqlite:///./expense_guardian.db"
    )

settings = Settings()
