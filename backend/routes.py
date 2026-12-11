from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token
from sqlalchemy import select , or_ , func
from werkzeug.security import check_password_hash
from utils import *
from models import *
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

    access_token = create_access_token(identity=str(user.id) , additional_claims={
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
        })

    return jsonify({
        "token": access_token
    }), 200


""" 
Compute room status over the default upcoming 2-hour window 
(or validated interval); include overlapping 
confirmed reservations and paginate (limit ≤ 12).
"""
""" @api_bp.get("/classrooms/availability")
@role_required(["admin" , "user"])
def classrooms():
    time , day 
    classrooms = db.session.scalar(
        select(Reservation).where(
            Reservation.starts_at = time
            Reservation.day = time
        )
    )
    return  """
    
@api_bp.post("/classrooms")
@role_required("admin" , "user")
def create_class():
    data = request.get_json(silent=True) or {}
    prefix = (data.get("prefix") or "").strip().lower()
    number = data.get("number") or ""
    if not prefix or not number:
        return jsonify({"error": "Prefix and number are required"}), 400
    number = str(number)
    create_classroom(db , prefix , number)
    
    return jsonify({"success": "Classrom Created Succefully"}), 201

@api_bp.post("/teachers")
@role_required("admin")
def create_teacher():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip().lower()
    email = data.get("email") or ""
    password = data.get("password") or ""
    # TODO : verify password best practices 
    
    if not name or not email or not password:
        return jsonify({"error": "All the fields are required"}), 400
    
    create_user(db, name=name, password=password, email=email)
    
    return jsonify({"success": "Teacher Accont Created Succefully"}), 201

@api_bp.route("/users/<int:user_id>", methods=["PATCH", "PUT"])
@jwt_required()
def update_user(user_id: int):
    raw_id = get_jwt_identity()
    try:
        current_user_id = int(raw_id)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid token identity"}), 401

    claims = get_jwt()
    current_role = claims.get("role")

    is_self = current_user_id == user_id
    is_admin = current_role == "admin"

    if not is_self and not is_admin:
        return jsonify({"error": "Forbidden"}), 403

    user = db.session.scalar(
        select(User).where(User.id == user_id, User.deleted.is_(False))
    )
    if not user:
        return jsonify({"error": "User not found"}), 404

    data = request.get_json(silent=True) or {}
    if not data:
        return jsonify({"error": "No update fields provided"}), 400

    # Fields restricted by permission
    self_fields = {"name", "email", "password"}
    admin_fields = {"active", "deleted"}

    allowed_fields = set()
    if is_self:
        allowed_fields |= self_fields
    if is_admin:
        allowed_fields |= admin_fields

    unauthorized_fields = set(data.keys()) - allowed_fields
    if unauthorized_fields:
        return jsonify({
            "error": f"You are not allowed to modify: {', '.join(sorted(unauthorized_fields))}"
        }), 403

    # Self updates: name, email, password
    if is_self:
        if "name" in data:
            name = str(data["name"]).strip().lower()
            if not name:
                return jsonify({"error": "Name cannot be empty"}), 400
            user.name = name

        if "email" in data:
            email = str(data["email"]).strip().lower()
            if not email:
                return jsonify({"error": "Email cannot be empty"}), 400
            existing = db.session.scalar(
                select(User).where(User.email == email, User.id != user_id)
            )
            if existing:
                return jsonify({"error": "Email already in use"}), 409
            user.email = email

        if "password" in data:
            password = str(data["password"])
            if not password:
                return jsonify({"error": "Password cannot be empty"}), 400
            # Replace with your User.set_password(password) if your model defines one
            user.password = generate_password_hash(password)

    # Admin updates: active (deactivate/reactivate) and deleted (soft delete)
    if is_admin:
        if "active" in data:
            if not isinstance(data["active"], bool):
                return jsonify({"error": "'active' must be a boolean"}), 400
            user.active = data["active"]

        if "deleted" in data:
            if not isinstance(data["deleted"], bool):
                return jsonify({"error": "'deleted' must be a boolean"}), 400
            user.deleted = data["deleted"]
            if data["deleted"]:
                user.active = False

    db.session.commit()

    return jsonify({
        "success": "User updated successfully",
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "active": user.active,
            "deleted": user.deleted,
        },
    }), 200
    
@api_bp.get("/teachers")
@role_required("admin")
def get_all_teachers():
    page, per_page = get_pagination_params()
    search = (request.args.get("search") or "").strip()

    filters = [
        User.role == "user",
        User.deleted.is_(False),
    ]

    if search:
        pattern = f"%{search}%"
        filters.append(
            or_(
                User.name.ilike(pattern),
                User.email.ilike(pattern),
            )
        )

    total = db.session.scalar(
        select(func.count()).select_from(User).where(*filters)
    ) or 0

    teachers = db.session.scalars(
        select(User)
        .where(*filters)
        .order_by(User.id.desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
    ).all()

    return jsonify({
        "teachers": [
            {
                "id": teacher.id,
                "name": teacher.name,
                "email": teacher.email,
                "role": teacher.role,
                "active": teacher.active,
            }
            for teacher in teachers
        ],
        "pagination": {
            "page": page,
            "per_page": per_page,
            "total": total,
            "pages": (total + per_page - 1) // per_page if per_page else 0,
        },
    }), 200