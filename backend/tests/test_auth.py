import unittest

from flask import Flask
from flask_jwt_extended import JWTManager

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