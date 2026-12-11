import os
from app import app, db
from utils import create_user

if __name__ == "__main__":
    with app.app_context():
        db.create_all()
        # create_user(db, "test user", "admin123", email="tst@example.com", role="admin")  # Create an admin user with a default password

    host = os.getenv("FLASK_HOST", "127.0.0.1")
    port = int(os.getenv("FLASK_PORT", "5000"))
    debug = os.getenv("FLASK_DEBUG", "true").lower() == "true"
    app.run(host=host, port=port, debug=debug)