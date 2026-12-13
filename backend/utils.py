from datetime import datetime, time, timezone
from functools import wraps
from zoneinfo import ZoneInfo
from flask import current_app, jsonify, request
from flask_jwt_extended import get_jwt , get_jwt_identity , jwt_required
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from models import *
from werkzeug.security import generate_password_hash

def get_current_active_user() -> User | None:
    raw_id = get_jwt_identity()
    if raw_id is None:
        return None
    try:
        user_id = int(raw_id)
    except (TypeError, ValueError):
        return None

    claims = get_jwt()
    return {
        "id": claims.get("id", user_id),
        "name": claims.get("name"),
        "email": claims.get("email"),
        "role": claims.get("role"),
    }


def role_required(*allowed_roles: str):
    def decorator(fn):
        @wraps(fn)
        @jwt_required()
        def wrapper(*args, **kwargs):
            user = get_current_active_user()
            if not user:
                return jsonify({"error": "Account inactive or not found"}), 401
            if allowed_roles and user.get("role") not in allowed_roles:
                return jsonify({"error": "Forbidden"}), 403
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def get_pagination_params() -> tuple[int, int]:
    max_per_page = current_app.config.get("MAX_PER_PAGE", 12)
    default_per_page = current_app.config.get("DEFAULT_PER_PAGE", 12)

    page = max(request.args.get("page", 1, type=int) or 1, 1)
    raw_limit = request.args.get("per_page", default_per_page, type=int)
    limit_val = default_per_page if raw_limit is None else raw_limit
    per_page = min(max(limit_val, 1), max_per_page)
    return page, per_page


def parse_iso_dt(value: str | None) -> datetime | None:
    if not value:
        return None
    dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)





def create_user(db, name: str, password: str, email: str = None, role: str = "user") -> User:
    if not name or not password:
        raise ValueError("name and password are required")

    new_user = User(name=name, password_hash=generate_password_hash(password), email=email, role=role)
    db.session.add(new_user)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()          # ← critical
        raise ValueError("User already exists")
    db.session.refresh(new_user)
    return new_user

def build_classroom_name(prefix: str, number: str) -> str:
    if not prefix.startswith("#"):
        prefix = "#" + prefix
    return prefix + number


def create_classroom(db, prefix: str, number: str) -> None:
    name = build_classroom_name(prefix, number)
    new_class = Lab(name=name)

    db.session.add(new_class)
    db.session.commit()
    db.session.refresh(new_class)

def day_bounds_utc(day_str: str | None) -> tuple[datetime | None, datetime | None]:
    if not day_str:
        return None, None
    parsed_date = datetime.strptime(day_str.strip(), "%Y-%m-%d").date()
    start = datetime.combine(parsed_date, time.min, tzinfo=timezone.utc)
    end = datetime.combine(parsed_date, time.max, tzinfo=timezone.utc)
    return start, end

def is_within_school_hours(starts_at: datetime, ends_at: datetime) -> bool:
    campus_timezone = ZoneInfo("Africa/Casablanca")
    local_start = starts_at.astimezone(campus_timezone)
    local_end = ends_at.astimezone(campus_timezone)

    opening_time = time(current_app.config["SCHOOL_START_HOUR"])
    closing_time = time(current_app.config["SCHOOL_END_HOUR"])

    return (
        local_start.date() == local_end.date()
        and local_start.time() >= opening_time
        and local_end.time() <= closing_time
    )

def is_school_holiday(starts_at: datetime) -> bool:
    campus_timezone = ZoneInfo("Africa/Casablanca")
    local_date = starts_at.astimezone(campus_timezone).date()
    return local_date.isoformat() in current_app.config["SCHOOL_HOLIDAYS"]