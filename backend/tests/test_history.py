from datetime import datetime, timedelta, timezone
import unittest

from flask import Flask
from flask_jwt_extended import JWTManager, create_access_token

from models import Lab, Reservation, db
from routes import api_bp
from utils import create_user


class LabHistoryTests(unittest.TestCase):
    def test_history_requires_admin_and_returns_newest_first(self):
        app = Flask(__name__)
        app.config.update(
            TESTING=True,
            SQLALCHEMY_DATABASE_URI="sqlite://",
            JWT_SECRET_KEY="local-test-key-for-history-at-least-32-bytes",
        )
        db.init_app(app)
        JWTManager(app)
        app.register_blueprint(api_bp)

        now = datetime.now(timezone.utc)

        with app.app_context():
            db.create_all()
            admin = create_user(
                db, "Admin", "test-password", "admin@example.test", role="admin"
            )
            teacher = create_user(
                db, "Teacher", "test-password", "teacher@example.test"
            )
            lab1 = Lab(name="salle 1")
            lab2 = Lab(name="salle 2")
            db.session.add_all([lab1, lab2])
            db.session.flush()

            res1 = Reservation(
                lab_id=lab1.id,
                teacher_id=teacher.id,
                starts_at=now + timedelta(hours=1),
                ends_at=now + timedelta(hours=2),
                day=now.replace(hour=0, minute=0, second=0, microsecond=0),
                created_at=now - timedelta(minutes=10),
            )
            res2 = Reservation(
                lab_id=lab2.id,
                teacher_id=teacher.id,
                starts_at=now + timedelta(hours=3),
                ends_at=now + timedelta(hours=4),
                day=now.replace(hour=0, minute=0, second=0, microsecond=0),
                created_at=now - timedelta(minutes=5),
            )
            db.session.add_all([res1, res2])
            db.session.commit()

            admin_id = admin.id
            teacher_id = teacher.id
            lab2_id = lab2.id

        with app.app_context():
            admin_token = create_access_token(
                identity=str(admin_id), additional_claims={"role": "admin"}
            )
            teacher_token = create_access_token(
                identity=str(teacher_id), additional_claims={"role": "user"}
            )

        client = app.test_client()
        admin_headers = {"Authorization": f"Bearer {admin_token}"}
        teacher_headers = {"Authorization": f"Bearer {teacher_token}"}

        self.assertEqual(client.get("/labs/history").status_code, 401)
        self.assertEqual(
            client.get("/labs/history", headers=teacher_headers).status_code, 403
        )

        for page, expected_name in ((1, "salle 2"), (2, "salle 1")):
            with self.subTest(page=page):
                response = client.get(
                    f"/labs/history?page={page}&per_page=1",
                    headers=admin_headers,
                )
                self.assertEqual(response.status_code, 200)
                body = response.get_json()
                self.assertEqual(
                    [row["name"] for row in body["history"]], [expected_name]
                )
                self.assertEqual(body["pagination"]["total"], 2)
                self.assertEqual(body["pagination"]["pages"], 2)

        page_one = client.get(
            "/labs/history?page=1&per_page=1",
            headers=admin_headers,
        ).get_json()
        self.assertEqual(page_one["history"][0]["lab_id"], lab2_id)
        self.assertEqual(page_one["history"][0]["teacher_id"], teacher_id)
        self.assertEqual(page_one["history"][0]["status"], "confirmed")