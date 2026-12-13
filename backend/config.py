import os
from datetime import timedelta


def _int_env(name: str, default: int) -> int:
    raw = os.getenv(name)
    return int(raw) if raw is not None else default


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-change-me")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-jwt-secret-change-me")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=8)

<<<<<<< HEAD
    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL")
=======
    # THIS LINE KEEPS FAILING ?? FOR SOME REASION ?
    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL" , "sqlite:///ensias_labs.db")
>>>>>>> bcb9d7a9dba4c7288cec72d7c041619f0388c267
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}

    DEFAULT_PER_PAGE = _int_env("DEFAULT_PER_PAGE", 12)
    MAX_PER_PAGE = _int_env("MAX_PER_PAGE", 12)
    DEFAULT_AVAILABILITY_WINDOW_HOURS = _int_env("DEFAULT_AVAILABILITY_WINDOW_HOURS", 2)

    SCHOOL_START_HOUR = _int_env("SCHOOL_START_HOUR", 8)
    SCHOOL_END_HOUR = _int_env("SCHOOL_END_HOUR", 20)
    SCHOOL_HOLIDAYS = {
        date_text.strip()
        for date_text in os.getenv("SCHOOL_HOLIDAYS", "").split(",")
        if date_text.strip()
    }
    MIN_RESERVATION_MINUTES = _int_env("MIN_RESERVATION_MINUTES", 30)
    MAX_RESERVATION_MINUTES = _int_env("MAX_RESERVATION_MINUTES", 240)

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
        if origin.strip()
    ]