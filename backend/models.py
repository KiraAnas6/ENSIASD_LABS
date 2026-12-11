from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

db = SQLAlchemy()


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Lab(db.Model):
    __tablename__ = "labs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False , unique=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    deleted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at : Mapped[datetime] = mapped_column(DateTime , default=utc_now())
    reservations: Mapped[list["Reservation"]] = relationship(
        back_populates="lab",
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        Index("ix_labs_active_deleted", "active", "deleted"),
    )


class User(db.Model):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(180), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(20), default="user", nullable=False)  # "teacher" | "admin"
    active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    deleted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    reservations: Mapped[list["Reservation"]] = relationship(
        back_populates="teacher",
    )

    __table_args__ = (
        Index("ix_users_role_active_deleted", "role", "active", "deleted"),
    )


class Reservation(db.Model):
    __tablename__ = "reservations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    lab_id: Mapped[int] = mapped_column(Integer, ForeignKey("labs.id"), nullable=False)
    teacher_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="confirmed", nullable=False)  # "confirmed" | "cancelled"
    day: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    lab: Mapped["Lab"] = relationship(back_populates="reservations")
    teacher: Mapped["User"] = relationship(back_populates="reservations")

    __table_args__ = (
        Index("ix_reservations_lab_window_status", "lab_id", "starts_at", "ends_at", "status"),
        Index("ix_reservations_teacher_starts", "teacher_id", "starts_at"),
    )