import unittest
from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from flask import Flask
from flask_jwt_extended import JWTManager, create_access_token

from models import Lab, db
from routes import _parse_iso_dt, api_bp
from utils import create_user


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

        self.assertEqual(_parse_iso_dt("2026-12-17T10:00:00+01:00"), expected)
        self.assertEqual(_parse_iso_dt("2026-12-17T09:00:00Z"), expected)
        self.assertIsNone(_parse_iso_dt("invalid-date"))
        self.assertIsNone(_parse_iso_dt(None))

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
        before = client.get("/labs/availability", headers=owner_headers, query_string=slot)
        self.assertFalse(before.get_json()["labs"][0]["is_available"])

        cancelled = client.post(
            "/reservations/cancel", headers=owner_headers, json={"lab_id": lab_id}
        )
        self.assertEqual(cancelled.status_code, 200, cancelled.get_json())
        after = client.get("/labs/availability", headers=owner_headers, query_string=slot)
        self.assertTrue(after.get_json()["labs"][0]["is_available"])