from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token
from sqlalchemy import select
from werkzeug.security import check_password_hash

from models import User, db
from utils import role_required

api_bp = Blueprint("api", __name__)


@api_bp.get("/health")
def health():
    return jsonify({"status": "ok", "message": "API is running"}), 200


@api_bp.post("/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400

    user = db.session.scalar(
        select(User).where(
            User.email == email,
            User.deleted.is_(False),
            User.active.is_(True),
        )
    )

    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Invalid credentials or inactive account"}), 401

    access_token = create_access_token(identity=str(user.id))

    return jsonify({
        "access_token": access_token,
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
        },
    }), 200


@api_bp.get("/me")
@role_required()
def me(current_user: User):
    return jsonify({
        "id": current_user.id,
        "name": current_user.name,
        "email": current_user.email,
        "phone": current_user.phone,
        "role": current_user.role,
        "active": current_user.active,
    }), 200