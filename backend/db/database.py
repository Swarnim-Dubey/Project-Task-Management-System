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
    upgrade_old_database(schema)


def upgrade_old_database(schema):
    # "CREATE TABLE IF NOT EXISTS" never changes a table that already exists,
    # so a task.db made before Google sign-in needs this one-time upgrade (data is kept).
    user_columns = {c["name"]: c for c in conn.execute("PRAGMA table_info(user)")}
    if "google_id" not in user_columns or user_columns["password"]["notnull"] == 1:
        # SQLite cannot remove NOT NULL from a column, so the table is rebuilt and the rows copied
        conn.executescript("""
            PRAGMA foreign_keys = OFF;
            BEGIN;
            CREATE TABLE user_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password TEXT,
                role TEXT NOT NULL,
                job_role TEXT,
                department TEXT,
                google_id TEXT UNIQUE
            );
            INSERT INTO user_new (id, name, email, password, role, job_role, department)
                SELECT id, name, email, password, role, job_role, department FROM user;
            DROP TABLE user;
            ALTER TABLE user_new RENAME TO user;
            COMMIT;
            PRAGMA foreign_keys = ON;
        """)

    # a task.db from my earlier version has an extra "expires_at" column in session; drop it
    session_columns = [c["name"] for c in conn.execute("PRAGMA table_info(session)")]
    if "expires_at" in session_columns:
        conn.executescript("DROP TABLE session;")
        conn.executescript(schema)   # creates the plain session table again (everyone logs in again)
