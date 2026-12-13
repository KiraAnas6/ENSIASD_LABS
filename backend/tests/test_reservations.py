import unittest
from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from flask import Flask
from flask_jwt_extended import JWTManager, create_access_token

from models import Lab, Reservation, db
from routes import api_bp
from utils import create_user, parse_iso_dt

class ReservationTests(unittest.TestCase):
    def test_reservation_enforces_school_hours_and_holidays(self):
        campus = ZoneInfo("Africa/Casablanca")
        normal_day = datetime.now(campus).date() + timedelta(days=2)
        holiday = normal_day + timedelta(days=1)

        app = Flask(__name__)
        app.config.update(
            TESTING=True,
            SQLALCHEMY_DATABASE_URI="sqlite://",
            JWT_SECRET_KEY="local-test-key-for-bookings-at-least-32-bytes",
            SCHOOL_START_HOUR=8,
            SCHOOL_END_HOUR=20,
            SCHOOL_HOLIDAYS={holiday.isoformat()},
        )
        db.init_app(app)
        JWTManager(app)
        app.register_blueprint(api_bp)

        with app.app_context():
            db.create_all()
            teacher = create_user(
                db, "Teacher", "test-password", "teacher@example.test"
            )
            lab = Lab(name="Test Classroom")
            db.session.add(lab)
            db.session.commit()

            lab_id = lab.id
            token = create_access_token(
                identity=str(teacher.id),
                additional_claims={"role": teacher.role},
            )

        client = app.test_client()
        headers = {"Authorization": f"Bearer {token}"}
        cases = [
            ("after closing", normal_day, 20, 22, 400, "school hours"),
            ("holiday", holiday, 10, 11, 400, "school holidays"),
            ("valid booking", normal_day, 10, 11, 201, None),
        ]

        for label, day, start_hour, end_hour, status, error in cases:
            with self.subTest(case=label):
                response = client.post(
                    "/reservations",
                    headers=headers,
                    json={
                        "lab_id": lab_id,
                        "starts_at": datetime.combine(
                            day, time(start_hour), tzinfo=campus
                        ).isoformat(),
                        "ends_at": datetime.combine(
                            day, time(end_hour), tzinfo=campus
                        ).isoformat(),
                    },
                )
                self.assertEqual(response.status_code, status, response.get_json())
                if error is not None:
                    self.assertIn(error, response.get_json()["error"])

    def test_parse_iso_dt_converts_to_utc(self):
        expected = datetime(2026, 12, 17, 9, 0, tzinfo=timezone.utc)

        self.assertEqual(parse_iso_dt("2026-12-17T10:00:00+01:00"), expected)
        self.assertEqual(parse_iso_dt("2026-12-17T09:00:00Z"), expected)
        self.assertIsNone(parse_iso_dt(None))

        with self.assertRaises(ValueError):
            parse_iso_dt("invalid-date")

    def test_only_the_owner_can_cancel_and_free_the_slot(self):
        app = Flask(__name__)
        app.config.update(
            TESTING=True,
            SQLALCHEMY_DATABASE_URI="sqlite://",
            JWT_SECRET_KEY="local-test-key-for-cancellation-at-least-32-bytes",
            SCHOOL_START_HOUR=8,
            SCHOOL_END_HOUR=20,
            SCHOOL_HOLIDAYS=set(),
        )
        db.init_app(app)
        JWTManager(app)
        app.register_blueprint(api_bp)

        with app.app_context():
            db.create_all()
            owner = create_user(db, "Owner", "test-password", "owner@example.test")
            other = create_user(db, "Other Teacher", "test-password", "other@example.test")
            lab = Lab(name="Cancellation Test Classroom")
            db.session.add(lab)
            db.session.commit()
            lab_id = lab.id

            owner_token = create_access_token(
                str(owner.id), additional_claims={"role": owner.role}
            )
            other_token = create_access_token(
                str(other.id), additional_claims={"role": other.role}
            )

        client = app.test_client()
        owner_headers = {"Authorization": f"Bearer {owner_token}"}
        other_headers = {"Authorization": f"Bearer {other_token}"}

        campus = ZoneInfo("Africa/Casablanca")
        day = datetime.now(campus).date() + timedelta(days=2)
        start = datetime.combine(day, time(10), tzinfo=campus).isoformat()
        end = datetime.combine(day, time(11), tzinfo=campus).isoformat()
        slot = {"start_time": start, "end_time": end}

        booking = client.post(
            "/reservations",
            headers=owner_headers,
            json={"lab_id": lab_id, "starts_at": start, "ends_at": end},
        )
        self.assertEqual(booking.status_code, 201, booking.get_json())

        blocked = client.post(
            "/reservations/cancel", headers=other_headers, json={"lab_id": lab_id}
        )
        self.assertEqual(blocked.status_code, 404)
        before = client.get("/classrooms/availability", headers=owner_headers, query_string=slot)
        self.assertFalse(before.get_json()["labs"][0]["is_available"])

        cancelled = client.post(
            "/reservations/cancel", headers=owner_headers, json={"lab_id": lab_id}
        )
        self.assertEqual(cancelled.status_code, 200, cancelled.get_json())
        after = client.get("/classrooms/availability", headers=owner_headers, query_string=slot)
        self.assertTrue(after.get_json()["labs"][0]["is_available"])

    def test_my_reservations_returns_one_page_at_a_time(self):
        app = Flask(__name__)
        app.config.update(
            TESTING=True,
            SQLALCHEMY_DATABASE_URI="sqlite://",
            JWT_SECRET_KEY="local-test-key-for-pagination-at-least-32-bytes",
            SCHOOL_START_HOUR=8,
            SCHOOL_END_HOUR=20,
            SCHOOL_HOLIDAYS=set(),
        )
        db.init_app(app)
        JWTManager(app)
        app.register_blueprint(api_bp)

        with app.app_context():
            db.create_all()
            teacher = create_user(
                db, "Teacher", "test-password", "teacher@example.test"
            )
            lab = Lab(name="Pagination Test Classroom")
            db.session.add(lab)
            db.session.commit()
            lab_id = lab.id
            token = create_access_token(
                str(teacher.id), additional_claims={"role": teacher.role}
            )

        client = app.test_client()
        headers = {"Authorization": f"Bearer {token}"}
        campus = ZoneInfo("Africa/Casablanca")
        day = datetime.now(campus).date() + timedelta(days=2)
        booking_ids = []

        for hour in (10, 11):
            response = client.post(
                "/reservations",
                headers=headers,
                json={
                    "lab_id": lab_id,
                    "starts_at": datetime.combine(day, time(hour), campus).isoformat(),
                    "ends_at": datetime.combine(day, time(hour + 1), campus).isoformat(),
                },
            )
            self.assertEqual(response.status_code, 201, response.get_json())
            booking_ids.append(response.get_json()["reservation"]["id"])

        for page, booking_id in enumerate(booking_ids, start=1):
            with self.subTest(page=page):
                response = client.get(
                    f"/reservations/me?page={page}&per_page=1", headers=headers
                )
                self.assertEqual(response.status_code, 200, response.get_json())
                body = response.get_json()
                self.assertEqual([row["id"] for row in body["reservations"]], [booking_id])
                self.assertEqual(
                    body["pagination"],
                    {"page": page, "per_page": 1, "total": 2, "pages": 2},
                )

    def test_classroom_availability_filters_before_paginating(self):
        app = Flask(__name__)
        app.config.update(
            TESTING=True,
            SQLALCHEMY_DATABASE_URI="sqlite://",
            JWT_SECRET_KEY="local-test-key-for-availability-at-least-32-bytes",
        )
        db.init_app(app)
        JWTManager(app)
        app.register_blueprint(api_bp)

        with app.app_context():
            db.create_all()
            teacher = create_user(
                db, "Teacher", "test-password", "teacher@example.test"
            )
            db.session.add_all([
                Lab(name="Algorithms"),
                Lab(name="Databases"),
                Lab(name="Robotics"),
                Lab(name="Robotics Annex", deleted=True),
            ])
            db.session.commit()
            token = create_access_token(
                str(teacher.id), additional_claims={"role": teacher.role}
            )

        client = app.test_client()
        headers = {"Authorization": f"Bearer {token}"}
        path = "/classrooms/availability"

        for page, expected_name in ((1, "Algorithms"), (2, "Databases")):
            with self.subTest(page=page):
                response = client.get(
                    path, headers=headers, query_string={"page": page, "per_page": 1}
                )
                self.assertEqual(response.status_code, 200, response.get_json())
                body = response.get_json()
                self.assertEqual([lab["name"] for lab in body["labs"]], [expected_name])
                self.assertEqual(body["pagination"]["total"], 3)

        response = client.get(
            path, headers=headers, query_string={"search": "ROBOTICS", "per_page": 1}
        )
        self.assertEqual(response.status_code, 200, response.get_json())
        body = response.get_json()
        self.assertEqual([lab["name"] for lab in body["labs"]], ["Robotics"])
        self.assertEqual(body["pagination"]["total"], 1)

    def test_removing_classroom_cancels_only_its_upcoming_bookings(self):
        app = Flask(__name__)
        app.config.update(
            TESTING=True,
            SQLALCHEMY_DATABASE_URI="sqlite://",
            JWT_SECRET_KEY="local-test-key-for-room-removal-at-least-32-bytes",
        )
        db.init_app(app)
        JWTManager(app)
        app.register_blueprint(api_bp)

        with app.app_context():
            db.create_all()
            admin = create_user(
                db, "Admin", "test-password", "admin@example.test", role="admin"
            )
            teacher = create_user(
                db, "Teacher", "test-password", "teacher@example.test"
            )
            removed_room = Lab(name="Room to remove")
            other_room = Lab(name="Other room")
            db.session.add_all([removed_room, other_room])
            db.session.flush()

            now = datetime.now(timezone.utc)
            future = now + timedelta(days=2)
            past = now - timedelta(days=2)
            bookings = [
                Reservation(
                    lab_id=room.id,
                    teacher_id=teacher.id,
                    starts_at=start,
                    ends_at=start + timedelta(hours=1),
                    day=start.replace(hour=0, minute=0, second=0, microsecond=0),
                    status="confirmed",
                )
                for room, start in (
                    (removed_room, future),
                    (removed_room, past),
                    (other_room, future),
                )
            ]
            db.session.add_all(bookings)
            db.session.commit()
            room_id = removed_room.id
            booking_ids = [booking.id for booking in bookings]
            token = create_access_token(
                str(admin.id), additional_claims={"role": admin.role}
            )

        response = app.test_client().delete(
            f"/classrooms/{room_id}",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(response.status_code, 200, response.get_json())

        with app.app_context():
            self.assertTrue(db.session.get(Lab, room_id).deleted)
            statuses = [
                db.session.get(Reservation, booking_id).status
                for booking_id in booking_ids
            ]
            self.assertEqual(statuses, ["cancelled", "confirmed", "confirmed"])

    def test_admin_can_disable_teacher_and_cancel_their_bookings(self):
        app = Flask(__name__)
        app.config.update(
            TESTING=True,
            SQLALCHEMY_DATABASE_URI="sqlite://",
            JWT_SECRET_KEY="local-test-key-for-teacher-removal-at-least-32-bytes",
        )
        db.init_app(app)
        JWTManager(app)
        app.register_blueprint(api_bp)

        email = "removed@example.test"
        password = "test-password"

        with app.app_context():
            db.create_all()
            admin = create_user(
                db, "Admin", password, "admin@example.test", role="admin"
            )
            teacher = create_user(db, "Teacher", password, email)
            other = create_user(db, "Other Teacher", password, "other@example.test")
            lab = Lab(name="Teacher Removal Test Classroom")
            db.session.add(lab)
            db.session.flush()

            now = datetime.now(timezone.utc)
            bookings = []
            for owner, start in (
                (teacher, now - timedelta(days=2)),
                (teacher, now + timedelta(days=2)),
                (other, now + timedelta(days=3)),
            ):
                booking = Reservation(
                    lab_id=lab.id,
                    teacher_id=owner.id,
                    starts_at=start,
                    ends_at=start + timedelta(hours=1),
                    day=start.replace(hour=0, minute=0, second=0, microsecond=0),
                    status="confirmed",
                )
                bookings.append(booking)

            db.session.add_all(bookings)
            db.session.commit()
            booking_ids = [booking.id for booking in bookings]
            path = f"/users/{teacher.id}"

            admin_token = create_access_token(
                str(admin.id), additional_claims={"role": admin.role}
            )
            teacher_token = create_access_token(
                str(teacher.id), additional_claims={"role": teacher.role}
            )

        client = app.test_client()
        blocked = client.delete(
            path, headers={"Authorization": f"Bearer {teacher_token}"}
        )
        self.assertEqual(blocked.status_code, 403)

        removed = client.delete(
            path, headers={"Authorization": f"Bearer {admin_token}"}
        )
        self.assertEqual(removed.status_code, 200, removed.get_json())

        login = client.post("/auth/login", json={"email": email, "password": password})
        self.assertEqual(login.status_code, 401)

        with app.app_context():
            statuses = [
                db.session.get(Reservation, booking_id).status
                for booking_id in booking_ids
            ]
            self.assertEqual(statuses, ["cancelled", "cancelled", "confirmed"])

    def test_only_owner_can_transfer_a_booking_to_another_teacher(self):
        app = Flask(__name__)
        app.config.update(
            TESTING=True,
            SQLALCHEMY_DATABASE_URI="sqlite://",
            JWT_SECRET_KEY="local-test-key-for-transfer-at-least-32-bytes",
        )
        db.init_app(app)
        JWTManager(app)
        app.register_blueprint(api_bp)

        with app.app_context():
            db.create_all()
            owner = create_user(db, "Owner", "test-password", "owner@example.test")
            receiver = create_user(
                db, "Receiver", "test-password", "receiver@example.test"
            )
            lab = Lab(name="Transfer Test Classroom")
            db.session.add(lab)
            db.session.flush()

            start = datetime.now(timezone.utc) + timedelta(days=2)
            original = Reservation(
                lab_id=lab.id,
                teacher_id=owner.id,
                starts_at=start,
                ends_at=start + timedelta(hours=1),
                day=start.replace(hour=0, minute=0, second=0, microsecond=0),
                status="confirmed",
            )
            db.session.add(original)
            db.session.commit()

            room_id = lab.id
            owner_id = owner.id
            receiver_id = receiver.id
            original_id = original.id
            owner_token = create_access_token(
                str(owner_id), additional_claims={"role": owner.role}
            )
            receiver_token = create_access_token(
                str(receiver_id), additional_claims={"role": receiver.role}
            )

        client = app.test_client()
        owner_headers = {"Authorization": f"Bearer {owner_token}"}
        receiver_headers = {"Authorization": f"Bearer {receiver_token}"}

        blocked = client.post(
            "/reservations/transfer",
            headers=receiver_headers,
            json={"roomId": room_id, "userId": owner_id},
        )
        self.assertEqual(blocked.status_code, 404)

        transferred = client.post(
            "/reservations/transfer",
            headers=owner_headers,
            json={"roomId": room_id, "userId": receiver_id},
        )
        self.assertEqual(transferred.status_code, 200, transferred.get_json())
        new_id = transferred.get_json()["reservation_id"]

        with app.app_context():
            original = db.session.get(Reservation, original_id)
            replacement = db.session.get(Reservation, new_id)
            self.assertEqual(original.status, "cancelled")
            self.assertEqual(replacement.status, "confirmed")
            self.assertEqual(replacement.teacher_id, receiver_id)
            self.assertEqual(replacement.lab_id, original.lab_id)
            self.assertEqual(replacement.starts_at, original.starts_at)
            self.assertEqual(replacement.ends_at, original.ends_at)

        upcoming = client.get("/reservations/me", headers=receiver_headers)
        self.assertEqual(upcoming.status_code, 200, upcoming.get_json())
        self.assertEqual(
            [row["id"] for row in upcoming.get_json()["reservations"]], [new_id]
        )

    def test_admin_can_rename_classroom_without_changing_its_booking(self):
        app = Flask(__name__)
        app.config.update(
            TESTING=True,
            SQLALCHEMY_DATABASE_URI="sqlite://",
            JWT_SECRET_KEY="local-test-key-for-room-rename-at-least-32-bytes",
        )
        db.init_app(app)
        JWTManager(app)
        app.register_blueprint(api_bp)

        with app.app_context():
            db.create_all()
            admin = create_user(
                db, "Admin", "test-password", "admin@example.test", role="admin"
            )
            teacher = create_user(
                db, "Teacher", "test-password", "teacher@example.test"
            )
            lab = Lab(name="#lab3")
            db.session.add_all([lab, Lab(name="#lab4")])
            db.session.flush()

            start = datetime.now(timezone.utc) + timedelta(days=2)
            booking = Reservation(
                lab_id=lab.id,
                teacher_id=teacher.id,
                starts_at=start,
                ends_at=start + timedelta(hours=1),
                day=start.replace(hour=0, minute=0, second=0, microsecond=0),
                status="confirmed",
            )
            db.session.add(booking)
            db.session.commit()

            room_id = lab.id
            booking_id = booking.id
            admin_token = create_access_token(
                str(admin.id), additional_claims={"role": admin.role}
            )
            teacher_token = create_access_token(
                str(teacher.id), additional_claims={"role": teacher.role}
            )

        client = app.test_client()
        path = f"/classrooms/{room_id}"
        admin_headers = {"Authorization": f"Bearer {admin_token}"}
        teacher_headers = {"Authorization": f"Bearer {teacher_token}"}

        blocked = client.patch(
            path, headers=teacher_headers, json={"prefix": "lab", "number": 12}
        )
        self.assertEqual(blocked.status_code, 403)

        renamed = client.patch(
            path, headers=admin_headers, json={"prefix": "lab", "number": 12}
        )
        self.assertEqual(renamed.status_code, 200, renamed.get_json())
        self.assertEqual(
            renamed.get_json()["classroom"], {"id": room_id, "name": "#lab12"}
        )

        duplicate = client.patch(
            path, headers=admin_headers, json={"prefix": "lab", "number": 4}
        )
        self.assertEqual(duplicate.status_code, 409)

        upcoming = client.get("/reservations/me", headers=teacher_headers)
        self.assertEqual(upcoming.status_code, 200, upcoming.get_json())
        bookings = upcoming.get_json()["reservations"]
        self.assertEqual(len(bookings), 1)
        self.assertEqual(bookings[0]["id"], booking_id)
        self.assertEqual(bookings[0]["lab_id"], room_id)
        self.assertEqual(bookings[0]["lab_name"], "#lab12")
        self.assertEqual(bookings[0]["status"], "confirmed")