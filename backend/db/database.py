import sqlite3
import os
from pathlib import Path

# the database file is backend/task.db (or the path in the DB_PATH variable)
DB_PATH = Path(os.getenv("DB_PATH", Path(__file__).resolve().parent.parent / "task.db"))
DB_PATH.parent.mkdir(parents=True, exist_ok=True)

# ONE connection shared by the whole app: from db.database import conn
conn = sqlite3.connect(DB_PATH, check_same_thread=False)
conn.row_factory = sqlite3.Row
conn.execute("PRAGMA foreign_keys = ON")


def create_tables():
    # runs schema.sql (tables are only made if they don't exist yet)
    schema = (Path(__file__).resolve().parent / "schema.sql").read_text()
    conn.executescript(schema)
    conn.commit()
