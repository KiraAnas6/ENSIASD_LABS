from datetime import datetime, time, timezone
from functools import wraps
from flask import current_app, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from sqlalchemy import select

from models import User, db


def get_current_active_user() -> User | None:
    raw_id = get_jwt_identity()
    if raw_id is None:
        return None
    try:
        user_id = int(raw_id)
    except (TypeError, ValueError):
        return None

    user = db.session.scalar(
        select(User).where(
            User.id == user_id,
            User.deleted.is_(False),
            User.active.is_(True),
        )
    )
    return user


def role_required(*allowed_roles: str):
    def decorator(fn):
        @wraps(fn)
        @jwt_required()
        def wrapper(*args, **kwargs):
            user = get_current_active_user()
            if not user:
                return jsonify({"error": "Account inactive or not found"}), 401
            if allowed_roles and user.role not in allowed_roles:
                return jsonify({"error": "Forbidden"}), 403
            return fn(*args, **kwargs, current_user=user)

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


def day_bounds_utc(day_str: str | None) -> tuple[datetime | None, datetime | None]:
    if not day_str:
        return None, None
    parsed_date = datetime.strptime(day_str.strip(), "%Y-%m-%d").date()
    start = datetime.combine(parsed_date, time.min, tzinfo=timezone.utc)
    end = datetime.combine(parsed_date, time.max, tzinfo=timezone.utc)
    return start, end