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