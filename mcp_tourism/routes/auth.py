from datetime import datetime
import sqlite3
import uuid

from fastapi import APIRouter, Body, HTTPException
from pydantic import BaseModel, EmailStr
from passlib.context import CryptContext

from routes.db_utils import get_db_connection, ensure_column

router = APIRouter(prefix="/auth", tags=["Authentication"])

USERS_SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        email_normalized TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        name TEXT,
        created_at TEXT NOT NULL
)
"""

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
MIN_PASSWORD_LENGTH = 8


class RegisterPayload(BaseModel):
    email: EmailStr
    password: str
    name: str | None = None


class LoginPayload(BaseModel):
    email: EmailStr
    password: str


def ensure_users_table(conn: sqlite3.Connection):
    cursor = conn.cursor()
    cursor.execute(USERS_SCHEMA)
    ensure_column(conn, "users", "email_normalized", "TEXT")
    cursor.execute(
        """
        UPDATE users
        SET email_normalized = LOWER(TRIM(email))
        WHERE email IS NOT NULL
          AND (
            email_normalized IS NULL
            OR email_normalized = ''
            OR email_normalized != LOWER(TRIM(email))
          )
        """
    )
    cursor.execute(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_normalized ON users(email_normalized)"
    )


def _normalize_email(value: str) -> str:
    return value.strip().lower()


@router.post("/register")
def register_user(payload: RegisterPayload = Body(...)):
    if len(payload.password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=f"Mật khẩu phải có ít nhất {MIN_PASSWORD_LENGTH} ký tự.",
        )

    conn = get_db_connection()
    ensure_users_table(conn)
    cursor = conn.cursor()
    email_normalized = _normalize_email(payload.email)
    cursor.execute(
        "SELECT id FROM users WHERE email_normalized = ?",
        (email_normalized,),
    )
    if cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=409, detail="Email đã được đăng ký.")

    password_hash = pwd_context.hash(payload.password)
    user_id = str(uuid.uuid4())
    now = datetime.utcnow().isoformat()
    cursor.execute(
        """
        INSERT INTO users (id, email, email_normalized, password_hash, name, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (user_id, payload.email, email_normalized, password_hash, payload.name or "", now),
    )
    conn.commit()
    conn.close()

    return {
        "status": "ok",
        "user": {
            "id": user_id,
            "email": payload.email,
            "name": payload.name or "",
            "created_at": now,
        },
    }


@router.post("/login")
def login_user(payload: LoginPayload = Body(...)):
    conn = get_db_connection(row_factory=sqlite3.Row)
    ensure_users_table(conn)
    cursor = conn.cursor()
    email_normalized = _normalize_email(payload.email)
    cursor.execute(
        "SELECT id, email, name, password_hash FROM users WHERE email_normalized = ?",
        (email_normalized,),
    )
    row = cursor.fetchone()
    conn.close()

    if not row:
        raise HTTPException(status_code=401, detail="Email hoặc mật khẩu không chính xác.")

    if not pwd_context.verify(payload.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Email hoặc mật khẩu không chính xác.")

    return {
        "status": "ok",
        "user": {
            "id": row["id"],
            "email": row["email"],
            "name": row["name"] or row["email"],
        },
    }
