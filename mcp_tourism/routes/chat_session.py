# ================================================================
# routes/chat_session.py — API tạo và xem danh sách hộp thoại (session)
# ================================================================
import json
from datetime import datetime
import sqlite3
import uuid
from typing import Dict, List

from fastapi import APIRouter, Body, HTTPException, Query

from core.memori_client import memori, new_session, remember
from routes.db_utils import get_db_connection, ensure_column

router = APIRouter(prefix="/session", tags=["Chat Session"])

SESSION_META_SCHEMA = """
CREATE TABLE IF NOT EXISTS session_meta (
        session_id TEXT PRIMARY KEY,
        title TEXT,
        created_at TEXT,
        user_id TEXT
)
"""

CHAT_HISTORY_SCHEMA = """
CREATE TABLE IF NOT EXISTS chat_history (
        chat_id TEXT PRIMARY KEY,
        user_input TEXT NOT NULL,
        ai_output TEXT NOT NULL,
        model TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        session_id TEXT NOT NULL,
        namespace TEXT NOT NULL,
        tokens_used INTEGER,
        metadata_json TEXT,
        user_timestamp TEXT,
        bot_timestamp TEXT,
        user_id TEXT
)
"""


def _normalize_user_id(value: str | None) -> str:
    normalized = (value or "").strip()
    if not normalized:
        raise HTTPException(status_code=400, detail="Thiếu user_id")
    return normalized


def _normalize_timestamp_value(value: str | None) -> str | None:
    if value is None:
        return None
    normalized = value.strip()
    if not normalized:
        return None
    candidate = normalized.replace("Z", "+00:00") if normalized.endswith("Z") else normalized
    try:
        parsed = datetime.fromisoformat(candidate)
        return parsed.isoformat()
    except ValueError:
        return normalized


def ensure_chat_history_schema(conn: sqlite3.Connection):
    cursor = conn.cursor()
    cursor.execute(CHAT_HISTORY_SCHEMA)
    ensure_column(conn, "chat_history", "user_id", "TEXT")
    ensure_column(conn, "chat_history", "user_timestamp", "TEXT")
    ensure_column(conn, "chat_history", "bot_timestamp", "TEXT")

    cursor.execute(
            "SELECT chat_id, metadata_json FROM chat_history WHERE (user_id IS NULL OR user_id = '') AND metadata_json IS NOT NULL"
    )
    rows = cursor.fetchall()
    updated = False
    for chat_id, metadata_json in rows:
        try:
            metadata = json.loads(metadata_json)
            candidate = metadata.get("user_id")
        except (TypeError, json.JSONDecodeError):
            candidate = None
        if candidate:
            cursor.execute(
                    "UPDATE chat_history SET user_id = ? WHERE chat_id = ?",
                    (candidate, chat_id),
            )
            updated = True

    updated |= cursor.execute(
            """
            UPDATE chat_history
            SET user_timestamp = timestamp
            WHERE user_timestamp IS NULL OR TRIM(user_timestamp) = ''
            """
    ).rowcount > 0

    updated |= cursor.execute(
            """
            UPDATE chat_history
            SET bot_timestamp = timestamp
            WHERE bot_timestamp IS NULL OR TRIM(bot_timestamp) = ''
            """
    ).rowcount > 0

    if updated:
        conn.commit()


def ensure_session_meta_schema(conn: sqlite3.Connection):
    cursor = conn.cursor()
    cursor.execute(SESSION_META_SCHEMA)
    ensure_column(conn, "session_meta", "user_id", "TEXT")

    ensure_chat_history_schema(conn)

    cursor.execute("SELECT session_id FROM session_meta WHERE user_id IS NULL OR user_id = ''")
    missing = cursor.fetchall()
    if not missing:
        return

    updated = False
    for (session_id,) in missing:
        cursor.execute(
                """
                SELECT user_id, metadata_json
                FROM chat_history
                WHERE session_id = ?
                ORDER BY datetime(COALESCE(bot_timestamp, user_timestamp, timestamp)) DESC
                LIMIT 1
                """,
                (session_id,),
        )
        row = cursor.fetchone()
        candidate = None
        if row:
            candidate = row[0] or None
            metadata_json = row[1]
            if not candidate and metadata_json:
                try:
                    metadata = json.loads(metadata_json)
                    candidate = metadata.get("user_id")
                except (TypeError, json.JSONDecodeError):
                    candidate = None
        if candidate:
            cursor.execute(
                    "UPDATE session_meta SET user_id = ? WHERE session_id = ?",
                    (candidate, session_id),
            )
            updated = True

    if updated:
        conn.commit()


def _ensure_session_for_user(conn: sqlite3.Connection, session_id: str, user_id: str):
    cursor = conn.cursor()
    cursor.execute(
            "SELECT 1 FROM session_meta WHERE session_id = ? AND user_id = ?",
            (session_id, user_id),
    )
    if not cursor.fetchone():
        raise HTTPException(status_code=404, detail="Session không tồn tại hoặc không thuộc user hiện tại")


def _purge_memori_records(conn: sqlite3.Connection, chat_ids: List[str]) -> Dict[str, int]:
    """
    Xóa toàn bộ bản ghi trong bảng long_term_memory, short_term_memory và FTS
    có liên quan tới danh sách chat_id đã chỉ định.
    """
    stats = {"long_term": 0, "short_term": 0, "fts": 0}
    if not chat_ids:
        return stats

    cursor = conn.cursor()
    placeholders = ",".join("?" for _ in chat_ids)

    long_memory_ids = cursor.execute(
            f"SELECT memory_id FROM long_term_memory WHERE original_chat_id IN ({placeholders})",
            chat_ids,
    ).fetchall()
    short_memory_ids = cursor.execute(
            f"SELECT memory_id FROM short_term_memory WHERE chat_id IN ({placeholders})",
            chat_ids,
    ).fetchall()

    stats["long_term"] = cursor.execute(
            f"DELETE FROM long_term_memory WHERE original_chat_id IN ({placeholders})",
            chat_ids,
    ).rowcount or 0
    stats["short_term"] = cursor.execute(
            f"DELETE FROM short_term_memory WHERE chat_id IN ({placeholders})",
            chat_ids,
    ).rowcount or 0

    memory_ids = list({
            *(row[0] for row in long_memory_ids if row and row[0]),
            *(row[0] for row in short_memory_ids if row and row[0]),
    })
    if memory_ids:
        mem_placeholders = ",".join("?" for _ in memory_ids)
        stats["fts"] = cursor.execute(
                f"DELETE FROM memory_search_fts WHERE memory_id IN ({mem_placeholders})",
                memory_ids,
        ).rowcount or 0

    return stats


@router.post("/new")
def create_new_session(data: dict = Body(default={})):
    """
    ✅ Tạo hộp thoại mới (session) và ghi vào SQLite + Memori.
    """
    title = data.get("title", "Hộp thoại mới")
    user_id = _normalize_user_id(data.get("user_id"))

    meta = new_session(title)
    meta["user_id"] = user_id

    conn = get_db_connection()
    cursor = conn.cursor()
    ensure_session_meta_schema(conn)
    cursor.execute(
            """
            INSERT OR REPLACE INTO session_meta (session_id, title, created_at, user_id)
            VALUES (?, ?, ?, ?)
            """,
            (meta["session_id"], meta["title"], meta["created_at"], user_id),
    )
    conn.commit()
    conn.close()

    print(f"🆕 [ChatSession] Tạo hộp thoại mới: {meta['session_id']} ({title}) cho user {user_id}")

    return {"message": "Tạo hộp thoại mới thành công!", "session": meta}


@router.get("/list")
def list_sessions(user_id: str = Query(..., description="User ID đang đăng nhập")):
    """
    📦 Trả về danh sách các session_id + tiêu đề + tin nhắn cuối cùng (lọc theo user).
    """
    normalized_user = _normalize_user_id(user_id)
    conn = get_db_connection()
    cursor = conn.cursor()
    ensure_chat_history_schema(conn)
    ensure_session_meta_schema(conn)

    cursor.execute(
            """
            SELECT 
                    sm.session_id,
                    sm.title,
                    sm.created_at,
                    MAX(COALESCE(ch.bot_timestamp, ch.user_timestamp, ch.timestamp, sm.created_at)) AS last_time,
                    (
                            SELECT '[' || ch2.user_input || '] ' || ch2.ai_output
                            FROM chat_history ch2
                            WHERE ch2.session_id = sm.session_id
                                AND ch2.user_id = sm.user_id
                            ORDER BY datetime(COALESCE(ch2.bot_timestamp, ch2.user_timestamp, ch2.timestamp)) DESC
                            LIMIT 1
                    ) AS last_message
            FROM session_meta sm
            LEFT JOIN chat_history ch
                ON ch.session_id = sm.session_id AND ch.user_id = sm.user_id
            WHERE sm.user_id = ?
            GROUP BY sm.session_id, sm.title, sm.created_at
            ORDER BY datetime(last_time) DESC, datetime(sm.created_at) DESC
            """,
            (normalized_user,),
    )
    sessions = cursor.fetchall()
    conn.close()

    result = []
    for session_id, title, created_at, last_time, last_msg in sessions:
        preview = (last_msg or "").replace("\n", " ").strip()
        if len(preview) > 120:
            preview = preview[:117] + "..."
        result.append({
                "session_id": session_id,
                "title": title or f"Phiên {session_id[:6]}",
                "created_at": created_at or "",
                "last_message": preview,
                "last_time": last_time or created_at or datetime.utcnow().isoformat(),
        })

    return result


@router.post("/remember")
def save_message(data: dict = Body(...)):
    """
    Ghi nhớ hội thoại (user_input + ai_output) theo session_id.
    """
    session_id = (data.get("session_id") or "").strip()
    user_input = data.get("user_input", "")
    ai_output = data.get("ai_output", "")
    user_id = _normalize_user_id(data.get("user_id"))

    if not session_id:
        raise HTTPException(status_code=400, detail="Thiếu session_id")

    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        ensure_chat_history_schema(conn)
        ensure_session_meta_schema(conn)
        _ensure_session_for_user(conn, session_id, user_id)

        chat_id = data.get("chat_id") or str(uuid.uuid4())
        namespace = data.get("namespace", "default")
        model_name = data.get("model") or getattr(memori, "default_model", "unknown")
        tokens_used = data.get("tokens_used")
        user_timestamp = _normalize_timestamp_value(data.get("user_timestamp"))
        bot_timestamp = _normalize_timestamp_value(data.get("bot_timestamp"))
        now_value = datetime.utcnow().isoformat()
        primary_timestamp = bot_timestamp or user_timestamp or now_value
        user_timestamp = user_timestamp or primary_timestamp
        bot_timestamp = bot_timestamp or primary_timestamp
        metadata = {
                "user_id": user_id,
                "session_id": session_id,
                **(data.get("metadata") or {}),
        }
        cursor.execute(
                """
                INSERT INTO chat_history (
                        chat_id, user_input, ai_output, model, timestamp,
                        session_id, namespace, tokens_used, metadata_json, user_id,
                        user_timestamp, bot_timestamp
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                        chat_id,
                        user_input,
                        ai_output,
                        model_name,
                        primary_timestamp,
                        session_id,
                        namespace,
                        tokens_used,
                        json.dumps(metadata, ensure_ascii=False),
                        user_id,
                        user_timestamp,
                        bot_timestamp,
                ),
        )
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"⚠️ Lỗi khi lưu chat_history: {e}")

    try:
        remember(user_id, f"Người dùng: {user_input}\nTrợ lý: {ai_output}", meta={"session_id": session_id})
    except Exception as e:
        print(f"⚠️ Lỗi khi nhớ vào Memori: {e}")

    return {"status": "ok", "message": "Đã lưu hội thoại vào Memori & DB"}


@router.post("/recall")
def recall_session(data: dict = Body(default={})):
    """
    Truy xuất lại trí nhớ / hội thoại trong cùng session.
    """
    session_id = (data.get("session_id") or "").strip()
    query = (data.get("query") or "").strip()
    user_id = _normalize_user_id(data.get("user_id"))
    limit = int(data.get("limit") or 5)

    if not session_id:
        return {"status": "fail", "message": "Thiếu session_id"}

    try:
        conn = get_db_connection(row_factory=sqlite3.Row)
        ensure_chat_history_schema(conn)
        ensure_session_meta_schema(conn)
        _ensure_session_for_user(conn, session_id, user_id)
        cursor = conn.cursor()
        cursor.execute(
                """
                SELECT user_input, ai_output, timestamp, user_timestamp, bot_timestamp
                FROM chat_history
                WHERE session_id = ? AND user_id = ?
                ORDER BY datetime(COALESCE(user_timestamp, bot_timestamp, timestamp)) ASC
                LIMIT ?
                """,
                (session_id, user_id, limit),
        )
        rows = cursor.fetchall()
        conn.close()

        valid_rows = [
                row for row in rows
                if (row["user_input"] or "").strip() and (row["ai_output"] or "").strip()
        ]

        if valid_rows:
            memories = [
                    f"[{row['user_timestamp'] or row['timestamp']}] Người dùng: {row['user_input']}\n[{row['bot_timestamp'] or row['timestamp']}] Trợ lý: {row['ai_output']}"
                    for row in valid_rows
            ]
        elif query:
            # Lần hỏi đầu tiên → trả thẳng câu hỏi để tránh gọi AI tốn chi phí.
            memories = [f"Người dùng: {query}"]
        else:
            memories = []

        return {"status": "ok", "session_id": session_id, "results": memories}
    except HTTPException:
        raise
    except Exception as e:
        return {"status": "fail", "message": str(e)}


@router.get("/history/{session_id}")
def get_session_history(
        session_id: str,
        user_id: str = Query(..., description="User ID đang đăng nhập"),
        limit: int = 200,
        offset: int = 0,
):
    """
    Trả về toàn bộ hội thoại đã lưu theo từng session (user/bot tách rời).
    """
    normalized_user = _normalize_user_id(user_id)
    try:
        conn = get_db_connection(row_factory=sqlite3.Row)
        ensure_chat_history_schema(conn)
        ensure_session_meta_schema(conn)
        _ensure_session_for_user(conn, session_id, normalized_user)
        cursor = conn.cursor()
        cursor.execute(
                """
                SELECT chat_id, user_input, ai_output, timestamp, user_timestamp, bot_timestamp
                FROM chat_history
                WHERE session_id = ? AND user_id = ?
                ORDER BY datetime(COALESCE(user_timestamp, bot_timestamp, timestamp)) ASC
                LIMIT ? OFFSET ?
                """,
                (session_id, normalized_user, limit, offset),
        )
        rows = cursor.fetchall()
        conn.close()

        messages = []
        for row in rows:
            ai_output = (row["ai_output"] or "").strip()
            if not ai_output or ai_output.lower() == "memory recorded successfully":
                continue

            user_ts = row["user_timestamp"] or row["timestamp"]
            bot_ts = row["bot_timestamp"] or row["timestamp"]
            messages.append(
                    {
                            "id": f"{row['chat_id']}-user",
                            "sender": "user",
                            "text": row["user_input"],
                            "timestamp": user_ts,
                    },
            )
            messages.append(
                    {
                            "id": f"{row['chat_id']}-bot",
                            "sender": "bot",
                            "text": row["ai_output"],
                            "timestamp": bot_ts,
                    },
            )

        return {"session_id": session_id, "messages": messages}
    except HTTPException:
        raise
    except Exception as e:
        return {"status": "fail", "message": str(e)}


@router.delete("/{session_id}")
def delete_session(session_id: str, user_id: str = Query(..., description="User ID đang đăng nhập")):
    """
    Xóa toàn bộ dữ liệu của một session (cả chat_history lẫn session_meta) theo user.
    """
    normalized_user = _normalize_user_id(user_id)
    try:
        conn = get_db_connection()
        ensure_chat_history_schema(conn)
        ensure_session_meta_schema(conn)
        _ensure_session_for_user(conn, session_id, normalized_user)
        cursor = conn.cursor()

        chat_rows = cursor.execute(
                "SELECT chat_id FROM chat_history WHERE session_id = ? AND user_id = ?",
                (session_id, normalized_user),
        ).fetchall()
        chat_ids = [row[0] for row in chat_rows if row and row[0]]

        memori_stats = _purge_memori_records(conn, chat_ids)

        cursor.execute(
                "DELETE FROM chat_history WHERE session_id = ? AND user_id = ?",
                (session_id, normalized_user),
        )
        history_deleted = cursor.rowcount or 0

        cursor.execute(
                "DELETE FROM session_meta WHERE session_id = ? AND user_id = ?",
                (session_id, normalized_user),
        )
        session_deleted = cursor.rowcount or 0

        conn.commit()
        conn.close()

        return {
                "status": "ok",
                "session_id": session_id,
                "deleted_messages": history_deleted,
                "deleted_session": session_deleted,
                "memori_cleanup": memori_stats,
        }
    except HTTPException:
        raise
    except Exception as e:
        return {"status": "fail", "message": str(e)}
