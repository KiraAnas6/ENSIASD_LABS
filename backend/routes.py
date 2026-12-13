from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token
from sqlalchemy import select, or_, func, update
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash
from sqlalchemy import select , and_ , or_ , func
from werkzeug.security import check_password_hash
from utils import *
from models import *
from utils import *
from datetime import datetime, timedelta, timezone
from flask_jwt_extended import jwt_required
from sqlalchemy.orm import joinedload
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

    access_token = create_access_token(
    identity=str(user.id),
    expires_delta=timedelta(hours=1),
    additional_claims={
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
    })

    return jsonify({
        "token": access_token
    }), 200


@api_bp.get("/classrooms/availability")
@jwt_required()
def get_labs_availability():
    now = datetime.now(timezone.utc)
    start_dt = parse_iso_dt(request.args.get("start_time")) or now
    end_dt = parse_iso_dt(request.args.get("end_time")) or (
        start_dt + timedelta(hours=2)
    )
    search = (request.args.get("search") or "").strip().lower()

    if end_dt <= start_dt:
        return jsonify({"error": "end_time must be after start_time"}), 400

    page, per_page = get_pagination_params()
    filters = [Lab.deleted.is_(False), Lab.active.is_(True)]
    if search:
        filters.append(func.lower(Lab.name).contains(search, autoescape=True))

    total = db.session.scalar(
        select(func.count()).select_from(Lab).where(*filters)
    )

    first_booking_id = (
        select(Reservation.id)
        .join(User, User.id == Reservation.teacher_id)
        .where(
            Reservation.lab_id == Lab.id,
            Reservation.status == "confirmed",
            Reservation.starts_at < end_dt,
            Reservation.ends_at > start_dt,
        )
        .order_by(Reservation.starts_at.asc(), Reservation.id.asc())
        .limit(1)
        .correlate(Lab)
        .scalar_subquery()
    )

    rows = db.session.execute(
        select(Lab, Reservation, User)
        .outerjoin_from(Lab, Reservation, Reservation.id == first_booking_id)
        .outerjoin_from(Reservation, User, User.id == Reservation.teacher_id)
        .where(*filters)
        .order_by(Lab.name.asc(), Lab.id.asc())
        .offset((page - 1) * per_page)
        .limit(per_page)
    ).all()

    return jsonify({
        "labs": [
            {
                "id": lab.id,
                "name": lab.name,
                "active": lab.active,
                "is_available": reservation is None,
                "reserved_by": teacher.name if teacher else None,
                "contact": teacher.email if teacher else None,
                "reserved_until": reservation.ends_at.isoformat() if reservation else None,
            }
            for lab, reservation, teacher in rows
        ],
        "pagination": {
            "page": page,
            "per_page": per_page,
            "total": total,
            "pages": (total + per_page - 1) // per_page,
        },
    }), 200

@api_bp.post("/reservations")
@role_required("user")
def create_reservation():
    raw_id = get_jwt_identity()
    try:
        teacher_id = int(raw_id)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid token identity"}), 401

    claims = get_jwt()

    # parsing data from the request
    data = request.get_json(silent=True) or {}
    lab_id = data.get("lab_id")
    starts_at = parse_iso_dt(data.get("starts_at"))
    ends_at = parse_iso_dt(data.get("ends_at"))

    if not lab_id or not starts_at or not ends_at or ends_at <= starts_at:
        return jsonify({"error": "lab_id, starts_at, and ends_at are required"}), 400

    now = datetime.now(timezone.utc)
    max_advance = now + timedelta(days=30)

    if starts_at < now - timedelta(minutes=1):
        return jsonify({"error": "Cannot reserve in the past"}), 400

    if starts_at > max_advance:
        return jsonify({"error": "Reservations cannot be made more than 1 month (30 days) ahead"}), 400

    if (ends_at - starts_at) > timedelta(hours=4):
        return jsonify({"error": "Reservation duration cannot exceed 4 hours"}), 400

    if not is_within_school_hours(starts_at, ends_at):
        return jsonify({"error": "Reservation must be within school hours"}), 400

    if is_school_holiday(starts_at):
        return jsonify({"error": "Reservations are not allowed on school holidays"}), 400

    lab = db.session.scalar(
        select(Lab).where(Lab.id == lab_id, Lab.deleted.is_(False), Lab.active.is_(True))
    )
    if not lab:
        return jsonify({"error": "Lab not found or inactive"}), 404

    overlap = db.session.scalar(
        select(Reservation).where(
            and_(
                Reservation.lab_id == lab_id,
                Reservation.status == "confirmed",
                Reservation.starts_at < ends_at,
                Reservation.ends_at > starts_at,
            )
        )
    )
    if overlap:
        return jsonify({"error": "Lab is already reserved during this time window"}), 409

    day_start = starts_at.replace(hour=0, minute=0, second=0, microsecond=0)

    reservation = Reservation(
        lab_id=lab_id,
        teacher_id=teacher_id,
        starts_at=starts_at,
        ends_at=ends_at,
        status="confirmed",
        day=day_start,
    )
    db.session.add(reservation)
    db.session.commit()

    return jsonify({
        "success": "Lab reserved successfully",
        "reservation": {
            "id": reservation.id,
            "lab_id": reservation.lab_id,
            "teacher_id": reservation.teacher_id,
            "starts_at": reservation.starts_at.isoformat(),
            "ends_at": reservation.ends_at.isoformat(),
            "status": reservation.status,
            "day": reservation.day.isoformat(),
        },
    }), 201

@api_bp.post("/reservations/cancel")
@role_required("user")
def cancel_reservation():
    teacher_id = int(get_jwt_identity())
    data = request.get_json(silent=True)
    lab_id = data.get("lab_id") if isinstance(data, dict) else None

    if type(lab_id) is not int or lab_id <= 0:
        return jsonify({"error": "A valid lab_id is required"}), 400

    reservations = db.session.scalars(
        select(Reservation)
        .where(
            Reservation.lab_id == lab_id,
            Reservation.teacher_id == teacher_id,
            Reservation.status == "confirmed",
            Reservation.ends_at > datetime.now(timezone.utc),
        )
        .limit(2)
    ).all()

    if not reservations:
        return jsonify({"error": "No active or upcoming reservation found for this classroom"}), 404

    if len(reservations) > 1:
        return jsonify({"error": "Multiple reservations match this classroom"}), 409

    reservation = reservations[0]
    reservation.status = "cancelled"
    db.session.commit()

    return jsonify({"success": "Reservation cancelled", "reservation_id": reservation.id}), 200

@api_bp.post("/reservations/transfer")
@role_required("user")
def transfer_reservation():
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        return jsonify({"error": "Request body must be a JSON object"}), 400

    lab_id = data.get("roomId")
    recipient_id = data.get("userId")
    if type(lab_id) is not int or type(recipient_id) is not int:
        return jsonify({"error": "roomId and userId must be integers"}), 400

    source_user = get_current_active_user()
    if source_user is None:
        return jsonify({"error": "Account inactive or not found"}), 401

    source_id = int(source_user["id"])
    if source_id == recipient_id:
        return jsonify({"error": "Choose a different teacher"}), 400

    room = db.session.get(Lab, lab_id)
    if room is None or not room.active or room.deleted:
        return jsonify({"error": "Classroom not found or inactive"}), 404

    recipient = db.session.get(User, recipient_id)
    if recipient is None or recipient.role != "user" or not recipient.active or recipient.deleted:
        return jsonify({"error": "Receiving teacher not found or inactive"}), 404

    bookings = db.session.scalars(
        select(Reservation)
        .where(
            Reservation.lab_id == lab_id,
            Reservation.teacher_id == source_id,
            Reservation.status == "confirmed",
            Reservation.ends_at > datetime.now(timezone.utc),
        )
        .limit(2)
    ).all()

    if not bookings:
        return jsonify({"error": "No booking found for this classroom and teacher"}), 404
    if len(bookings) > 1:
        return jsonify({"error": "Multiple bookings match this classroom"}), 409

    original = bookings[0]
    cancelled = db.session.execute(
        update(Reservation)
        .where(
            Reservation.id == original.id,
            Reservation.status == "confirmed",
        )
        .values(status="cancelled")
    )
    if cancelled.rowcount != 1:
        db.session.rollback()
        return jsonify({"error": "This booking is no longer confirmed"}), 409

    replacement = Reservation(
        lab_id=lab_id,
        teacher_id=recipient_id,
        starts_at=original.starts_at,
        ends_at=original.ends_at,
        day=original.day,
        status="confirmed",
    )
    db.session.add(replacement)
    db.session.commit()

    return jsonify({
        "success": "Reservation transferred",
        "reservation_id": replacement.id,
    }), 200

@api_bp.get("/reservations/me")
@jwt_required()
def get_my_upcoming_reservations():
    raw_id = get_jwt_identity()
    try:
        teacher_id = int(raw_id)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid token identity"}), 401

    page, per_page = get_pagination_params()
    now = datetime.now(timezone.utc)

    filters = (
        Reservation.teacher_id == teacher_id,
        Reservation.status == "confirmed",
        Reservation.ends_at >= now,
    )

    total = db.session.scalar(
        select(func.count())
        .select_from(Reservation)
        .join(Lab, Lab.id == Reservation.lab_id)
        .where(*filters)
    )

    rows = db.session.execute(
        select(Reservation, Lab)
        .join(Lab, Lab.id == Reservation.lab_id)
        .where(*filters)
        .order_by(Reservation.starts_at.asc(), Reservation.id.asc())
        .offset((page - 1) * per_page)
        .limit(per_page)
    ).all()

    return jsonify({
        "reservations": [
            {
                "id": reservation.id,
                "lab_id": reservation.lab_id,
                "lab_name": lab.name,
                "starts_at": reservation.starts_at.isoformat(),
                "ends_at": reservation.ends_at.isoformat(),
                "status": reservation.status,
            }
            for reservation, lab in rows
        ],
        "pagination": {
            "page": page,
            "per_page": per_page,
            "total": total,
            "pages": (total + per_page - 1) // per_page,
        },
    }), 200

@api_bp.post("/classrooms")
@role_required("admin")
def create_class():
    data = request.get_json(silent=True) or {}
    prefix = (data.get("prefix") or "").strip().lower()
    number = data.get("number") or ""
    if not prefix or not number:
        return jsonify({"error": "Prefix and number are required"}), 400
    number = str(number)
    create_classroom(db , prefix , number)

    return jsonify({"success": "Classrom Created Succefully"}), 201

@api_bp.delete("/classrooms/<int:lab_id>")
@role_required("admin")
def delete_classroom(lab_id: int):
    lab = db.session.scalar(
        select(Lab).where(Lab.id == lab_id, Lab.deleted.is_(False))
    )
    if lab is None:
        return jsonify({"error": "Classroom not found"}), 404

    now = datetime.now(timezone.utc)
    lab.deleted = True

    db.session.execute(
        update(Reservation)
        .where(
            Reservation.lab_id == lab_id,
            Reservation.status == "confirmed",
            Reservation.starts_at >= now,
        )
        .values(status="cancelled")
    )

    db.session.commit()
    return jsonify({"success": "Classroom removed"}), 200

@api_bp.patch("/classrooms/<int:lab_id>")
@role_required("admin")
def rename_classroom(lab_id: int):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Request body must be a JSON object"}), 400

    prefix = data.get("prefix")
    number = data.get("number")

    if not isinstance(prefix, str) or not prefix.strip():
        return jsonify({"error": "Prefix is required"}), 400
    if type(number) not in (str, int) or not str(number).strip():
        return jsonify({"error": "Room number is required"}), 400

    lab = db.session.scalar(
        select(Lab).where(Lab.id == lab_id, Lab.deleted.is_(False))
    )
    if lab is None:
        return jsonify({"error": "Classroom not found"}), 404

    lab.name = build_classroom_name(prefix.strip().lower(), str(number).strip())

    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "Classroom name already exists"}), 409

    return jsonify({
        "success": "Classroom renamed",
        "classroom": {"id": lab.id, "name": lab.name},
    }), 200

@api_bp.get("/labs/history")
@role_required("admin")
def get_lab_history():
    page, per_page = get_pagination_params()

    total = db.session.scalar(select(func.count()).select_from(Reservation))
    reservations = db.session.scalars(
        select(Reservation)
        .options(
            joinedload(Reservation.lab),
            joinedload(Reservation.teacher),
        )
        .order_by(Reservation.created_at.desc(), Reservation.id.desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
    ).all()

    return jsonify({
        "history": [
            {
                "id": res.id,
                "lab_id": res.lab_id,
                "name": res.lab.name if res.lab else None,
                "teacher_id": res.teacher_id,
                "teacher_name": res.teacher.name if res.teacher else None,
                "teacher_email": res.teacher.email if res.teacher else None,
                "starts_at": res.starts_at.isoformat() if res.starts_at else None,
                "ends_at": res.ends_at.isoformat() if res.ends_at else None,
                "status": res.status,
                "created_at": res.created_at.isoformat() if res.created_at else None,
            }
            for res in reservations
        ],
        "pagination": {
            "page": page,
            "per_page": per_page,
            "total": total,
            "pages": (total + per_page - 1) // per_page,
        },
    }), 200
    
    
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

@api_bp.patch("/teachers/<int:teacher_id>/password")
@role_required("admin")
def reset_teacher_password(teacher_id: int):
    data = request.get_json(silent=True)
    password = data.get("password") if isinstance(data, dict) else None

    if not isinstance(password, str) or not password.strip():
        return jsonify({"error": "A new password is required"}), 400

    teacher = db.session.scalar(
        select(User).where(
            User.id == teacher_id,
            User.role == "user",
            User.deleted.is_(False),
        )
    )
    if teacher is None:
        return jsonify({"error": "Teacher not found"}), 404

    teacher.password_hash = generate_password_hash(password)
    db.session.commit()

    return jsonify({"success": "Teacher password reset successfully"}), 200

@api_bp.route("/users/<int:user_id>", methods=["PATCH", "PUT", "DELETE"])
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

    if request.method == "DELETE" and not is_admin:
        return jsonify({"error": "Forbidden"}), 403

    if not is_self and not is_admin:
        return jsonify({"error": "Forbidden"}), 403

    user = db.session.scalar(
        select(User).where(User.id == user_id, User.deleted.is_(False))
    )
    if not user:
        return jsonify({"error": "User not found"}), 404

    if request.method == "DELETE":
        if user.role != "user":
            return jsonify({"error": "Teacher not found"}), 404

        db.session.execute(
            update(Reservation)
            .where(
                Reservation.teacher_id == user.id,
                Reservation.status == "confirmed",
            )
            .values(status="cancelled")
        )

        user.active = False
        db.session.commit()
        return jsonify({"success": "Teacher account disabled"}), 200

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
            print(generate_password_hash(password))
            user.password_hash = generate_password_hash(password)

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
        # TODO : before here you should cancel all of there reservations and free the classroms
        if not user.active or user.deleted:
            now = datetime.now(timezone.utc)
            db.session.execute(
                update(Reservation)
                .where(
                    Reservation.teacher_id == user.id,
                    Reservation.status == "confirmed",
                    Reservation.ends_at > now,
                )
                .values(status="cancelled")
            )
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

@api_bp.get("/teachers/search")
@role_required("user")
def search_transfer_teachers():
    sender = db.session.get(User, int(get_jwt_identity()))
    if not sender or not sender.active or sender.deleted or sender.role != "user":
        return jsonify({"error": "Active teacher account required"}), 403

    term = request.args.get("search", "").strip().lower()
    if not term:
        return jsonify([])

    matches = db.session.execute(
        select(User.id, User.name, User.email)
        .where(
            User.role == "user",
            User.active.is_(True),
            User.deleted.is_(False),
            User.id != sender.id,
            or_(
                func.lower(User.name).contains(term, autoescape=True),
                func.lower(User.email).contains(term, autoescape=True),
            ),
        )
        .order_by(func.lower(User.name), User.id)
        .limit(3)
    ).mappings()
    return jsonify([dict(row) for row in matches])


@api_bp.get("/teachers")
@role_required("admin") # jwt_required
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