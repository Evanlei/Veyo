"""Test database: PostgreSQL when VEYO_TEST_DATABASE_URL is set (CI), otherwise in-memory SQLite."""
import os
from sqlalchemy import text
from veyo import db


def test_database():
    url = os.getenv("VEYO_TEST_DATABASE_URL")
    if not url:
        return db.connect("sqlite://")
    engine = db.connect(url)
    with engine.begin() as conn:  # Fresh tables for each test case.
        names = ", ".join(t.name for t in reversed(db.metadata.sorted_tables))
        conn.execute(text(f"TRUNCATE {names} CASCADE"))
    return engine
