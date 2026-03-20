import os
import sqlite3
from pathlib import Path
from typing import Optional


BASE_DIR = Path(__file__).resolve().parent.parent


def _resolve_memori_db() -> Path:
    """Return the SQLite file that Memori is currently using."""
    env_override = os.getenv("MEMORI_SQLITE_PATH")
    if env_override:
        candidate = Path(env_override)
        if not candidate.is_absolute():
            candidate = (BASE_DIR / candidate).resolve()
        if candidate.exists():
            return candidate

    db_env_value = os.getenv("MEMORI_DB")
    db_url = db_env_value or "sqlite:///./memori.db"
    if db_url.startswith("sqlite:///"):
        raw_path = db_url.replace("sqlite:///", "", 1)
        candidate = Path(raw_path)
        if not candidate.is_absolute():
            candidate = (BASE_DIR / raw_path).resolve()
        fallback = (BASE_DIR / "memori" / "memori.db").resolve()
        if not db_env_value and fallback.exists():
            return fallback
        if candidate.exists():
            return candidate
        return fallback if fallback.exists() else candidate

    candidate = Path(db_url)
    if not candidate.is_absolute():
        candidate = (BASE_DIR / candidate).resolve()
    return candidate


MEMORI_DB_PATH = _resolve_memori_db()
MEMORI_DB_PATH.parent.mkdir(parents=True, exist_ok=True)


def get_db_connection(row_factory: Optional[type] = None):
    """Create a shared SQLite connection with WAL enabled."""
    conn = sqlite3.connect(str(MEMORI_DB_PATH), timeout=30, check_same_thread=False)
    conn.execute("PRAGMA journal_mode=WAL;")
    if row_factory:
        conn.row_factory = row_factory
    return conn


def ensure_column(conn: sqlite3.Connection, table: str, column: str, definition: str):
    """Ensure a column exists on a table, adding it if necessary."""
    cursor = conn.execute(f"PRAGMA table_info({table})")
    columns = {row[1] for row in cursor.fetchall()}
    if column not in columns:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")
