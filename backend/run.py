import os
from app import app, db
from utils import create_user
import sys
import unittest
from pathlib import Path

def run_tests() -> int:
    tests_dir = Path(__file__).resolve().parent / "tests"
    suite = unittest.defaultTestLoader.discover(str(tests_dir))
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    return 0 if result.wasSuccessful() else 1

if __name__ == "__main__":
    if sys.argv[1:] == ["test"]:
        raise SystemExit(run_tests())
    with app.app_context():
        db.create_all()
        try :
            create_user(db, "test user", "admin123", email="tst@example.com", role="admin")  # Create an admin user with a default password
        except :
            pass
    host = os.getenv("FLASK_HOST", "127.0.0.1")
    port = int(os.getenv("FLASK_PORT", "5000"))
    debug = os.getenv("FLASK_DEBUG", "true").lower() == "true"
    app.run(host=host, port=port, debug=debug)