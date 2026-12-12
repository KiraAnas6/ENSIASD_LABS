import unittest

from flask import Flask
from flask_jwt_extended import JWTManager, create_access_token

from models import db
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

        with app.app_context():
            db.create_all()
            admin = create_user(
                db, "Admin", "test-password", "admin@example.test", role="admin"
            )
            teacher = create_user(
                db, "Teacher", "test-password", "teacher@example.test"
            )
            admin_token = create_access_token(
                identity=str(admin.id), additional_claims={"role": admin.role}
            )
            teacher_token = create_access_token(
                identity=str(teacher.id), additional_claims={"role": teacher.role}
            )

        client = app.test_client()
        admin_headers = {"Authorization": f"Bearer {admin_token}"}
        teacher_headers = {"Authorization": f"Bearer {teacher_token}"}

        for number in (1, 2):
            response = client.post(
                "/classrooms",
                headers=admin_headers,
                json={"prefix": "lab", "number": number},
            )
            self.assertEqual(response.status_code, 201)

        self.assertEqual(client.get("/labs/history").status_code, 401)
        self.assertEqual(
            client.get("/labs/history", headers=teacher_headers).status_code, 403
        )

        for page, expected_name in ((1, "#lab2"), (2, "#lab1")):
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