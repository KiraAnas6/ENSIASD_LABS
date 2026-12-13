import unittest

from flask import Flask
from flask_jwt_extended import JWTManager, create_access_token

from models import db
from routes import api_bp
from utils import create_user


class LoginTests(unittest.TestCase):
    def test_login_checks_the_password_before_issuing_a_token(self):
        app = Flask(__name__)
        app.config.update(
            TESTING=True,
            SQLALCHEMY_DATABASE_URI="sqlite://",
            JWT_SECRET_KEY="local-test-key-for-login-at-least-32-bytes",
        )
        db.init_app(app)
        JWTManager(app)
        app.register_blueprint(api_bp)

        email = "teacher@example.test"
        with app.app_context():
            db.create_all()
            create_user(db, "Teacher", "test-password", email)

        client = app.test_client()

        rejected = client.post(
            "/auth/login", json={"email": email, "password": "wrong-password"}
        )
        self.assertEqual(rejected.status_code, 401)

        accepted = client.post(
            "/auth/login", json={"email": email, "password": "test-password"}
        )
        self.assertEqual(accepted.status_code, 200)
        self.assertTrue(accepted.get_json()["token"])

    def test_only_admin_can_reset_teacher_password(self):
        app = Flask(__name__)
        app.config.update(
            TESTING=True,
            SQLALCHEMY_DATABASE_URI="sqlite://",
            JWT_SECRET_KEY="local-test-key-for-password-reset-at-least-32-bytes",
        )
        db.init_app(app)
        JWTManager(app)
        app.register_blueprint(api_bp)

        email = "teacher@example.test"
        old_password = "test-old-password"
        new_password = "test-new-password"

        with app.app_context():
            db.create_all()
            admin = create_user(
                db, "Admin", "test-admin-password", "admin@example.test", role="admin"
            )
            teacher = create_user(db, "Teacher", old_password, email)
            path = f"/teachers/{teacher.id}/password"
            admin_token = create_access_token(
                str(admin.id), additional_claims={"role": admin.role}
            )
            teacher_token = create_access_token(
                str(teacher.id), additional_claims={"role": teacher.role}
            )

        client = app.test_client()

        blocked = client.patch(
            path,
            headers={"Authorization": f"Bearer {teacher_token}"},
            json={"password": new_password},
        )
        self.assertEqual(blocked.status_code, 403)

        reset = client.patch(
            path,
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"password": new_password},
        )
        self.assertEqual(reset.status_code, 200, reset.get_json())

        old_login = client.post(
            "/auth/login", json={"email": email, "password": old_password}
        )
        new_login = client.post(
            "/auth/login", json={"email": email, "password": new_password}
        )
        self.assertEqual(old_login.status_code, 401)
        self.assertEqual(new_login.status_code, 200)