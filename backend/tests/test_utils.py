import unittest
from zoneinfo import ZoneInfo
from datetime import datetime, timezone
from utils import is_school_holiday, get_pagination_params, is_within_school_hours
from flask import Flask


class UtilsTests(unittest.TestCase):
    def test_booking_must_fit_inside_school_hours(self):
        app = Flask(__name__)
        app.config.update(SCHOOL_START_HOUR=8, SCHOOL_END_HOUR=20)
        campus = ZoneInfo("Africa/Casablanca")

        cases = [
            (8, 9, True),
            (19, 20, True),
            (7, 9, False),
            (20, 22, False),
        ]

        with app.app_context():
            for start_hour, end_hour, expected in cases:
                with self.subTest(start=start_hour, end=end_hour):
                    start = datetime(2026, 12, 17, start_hour, tzinfo=campus)
                    end = datetime(2026, 12, 17, end_hour, tzinfo=campus)
                    self.assertEqual(is_within_school_hours(start, end), expected)

    def test_school_holiday_uses_the_campus_date(self):
        app = Flask(__name__)
        app.config["SCHOOL_HOLIDAYS"] = {"2026-12-18"}
        campus = ZoneInfo("Africa/Casablanca")

        holiday = datetime(2026, 12, 18, 10, tzinfo=campus)
        normal_day = datetime(2026, 12, 17, 10, tzinfo=campus)

        with app.app_context():
            self.assertTrue(is_school_holiday(holiday.astimezone(timezone.utc)))
            self.assertFalse(is_school_holiday(normal_day.astimezone(timezone.utc)))

    def test_pagination_defaults_and_limits(self):
        app = Flask(__name__)
        app.config.update(DEFAULT_PER_PAGE=12, MAX_PER_PAGE=12)

        cases = [
            ("/labs/history", (1, 12)),
            ("/labs/history?page=2&per_page=5", (2, 5)),
            ("/labs/history?page=0&per_page=99", (1, 12)),
            ("/labs/history?page=2&per_page=0", (2, 1)),
        ]

        for url, expected in cases:
            with self.subTest(url=url), app.test_request_context(url):
                self.assertEqual(get_pagination_params(), expected)