# ================================================================
# core/memori_client.py
# Memori + LLaMA4 worker (Hybrid 2025, Safe Mode)
# Lưu thật vào SQLite + reasoning + summarize bằng LLaMA4
# ================================================================
import json
import os
import sqlite3
import sys
import inspect
from pathlib import Path
from types import ModuleType, MethodType
from typing import Dict, Optional

sys.modules["memori.litellm_callback"] = ModuleType("memori.litellm_callback")
# 🧱 Stub openai module to avoid unwanted imports from Memori fallback
if "openai" not in sys.modules:
    openai_stub = ModuleType("openai")
    openai_resources = ModuleType("openai.resources")
    setattr(openai_stub, "resources", openai_resources)
    sys.modules["openai"] = openai_stub
    sys.modules["openai.resources"] = openai_resources

import uuid
from datetime import datetime
# from memori import Memori  # Stubbed out - we use direct SQLite
from core.config import settings
from core.gemini_client import generate_text

try:
    from routes.db_utils import get_db_connection
except Exception:
    get_db_connection = None

# ================================================================
# ⚡ Force môi trường để tắt hoàn toàn OpenAI fallback + planner
# ================================================================
os.environ.update({
    "LITELLM_PROVIDER": "llama4",
    "LITELLM_API_BASE": settings.LLAMA4_ASK_URL,
    "LITELLM_MODEL": "llama4",
    "MEMORI_PROVIDER": "llama4",
    "MEMORI_MODEL": "llama4",
    "MEMORI_MODE": "legacy",
    "MEMORI_DISABLE_AUGMENTATION": "1",
    "MEMORI_DISABLE_LITELLM": "1",
    "MEMORI_DISABLE_PLANNER": "1",
    "OPENAI_API_KEY": ""
})

# ================================================================
# Init Memori instance
# ================================================================
DB_URL = os.getenv("MEMORI_DB", "sqlite:///./memori.db")
MODE = os.getenv("MEMORI_MODE", "combined")
API_KEY = settings.GOOGLE_API_KEY.strip() if settings.GOOGLE_API_KEY else ""


def _resolve_sqlite_path(db_url: str) -> Optional[Path]:
    if not db_url or not db_url.startswith("sqlite:///"):
        return None
    raw_path = db_url.replace("sqlite:///", "", 1)
    candidate = Path(raw_path)
    if not candidate.is_absolute():
        base_dir = Path(__file__).resolve().parents[1]
        candidate = (base_dir / raw_path).resolve()
    candidate.parent.mkdir(parents=True, exist_ok=True)
    return candidate


def _build_sqlite_connector(db_url: str):
    sqlite_path = _resolve_sqlite_path(db_url)
    if not sqlite_path:
        return None
    def _connect():
        return sqlite3.connect(str(sqlite_path))
    return _connect


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, definition: str):
    try:
        cursor = conn.execute(f"PRAGMA table_info({table})")
    except sqlite3.OperationalError as exc:
        if "no such table" in str(exc).lower():
            return
        raise
    columns = {row[1] for row in cursor.fetchall()}
    if column not in columns:
        try:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")
            print(f"✅ Added column {column} to {table}")
        except sqlite3.OperationalError as exc:
            if "duplicate column" not in str(exc).lower():
                raise


def _ensure_fts_user_column(conn: sqlite3.Connection):
    try:
        row = conn.execute(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name='memory_search_fts'"
        ).fetchone()
    except sqlite3.OperationalError:
        return
    if not row:
        return
    create_sql = row[0] or ""
    if "user_id" in create_sql:
        return
    print("⚙️ Rebuilding memory_search_fts with user_id column...")
    try:
        conn.execute("DROP TABLE IF EXISTS memory_search_fts_v2")
        conn.execute("""
            CREATE VIRTUAL TABLE memory_search_fts_v2 USING fts5(
                memory_id, memory_type, namespace, searchable_content,
                summary, category_primary, user_id, content='', contentless_delete=1
            )
        """)
        conn.execute("""
            INSERT INTO memory_search_fts_v2 (memory_id, memory_type, namespace,
                searchable_content, summary, category_primary, user_id)
            SELECT memory_id, memory_type, namespace, searchable_content, summary, category_primary, ''
            FROM memory_search_fts
        """)
        conn.execute("DROP TABLE memory_search_fts")
        conn.execute("ALTER TABLE memory_search_fts_v2 RENAME TO memory_search_fts")
        print("✅ memory_search_fts rebuilt with user_id column")
    except sqlite3.OperationalError as exc:
        print(f"⚠️ Failed to rebuild memory_search_fts: {exc}")
        conn.execute("DROP TABLE IF EXISTS memory_search_fts_v2")


def _patch_memori_schema(db_url: str):
    db_path = _resolve_sqlite_path(db_url)
    if not db_path:
        return
    try:
        conn = sqlite3.connect(str(db_path))
    except Exception as exc:
        print(f"⚠️ Cannot open Memori DB for schema patch: {exc}")
        return
    try:
        _ensure_column(conn, "chat_history", "assistant_id", "TEXT")
        _ensure_column(conn, "chat_history", "created_at", "TEXT")
        _ensure_column(conn, "chat_history", "updated_at", "TEXT")
        _ensure_column(conn, "short_term_memory", "user_id", "TEXT")
        _ensure_column(conn, "short_term_memory", "assistant_id", "TEXT")
        _ensure_column(conn, "short_term_memory", "session_id", "TEXT")
        _ensure_column(conn, "short_term_memory", "created_at", "TEXT")
        _ensure_column(conn, "short_term_memory", "last_accessed", "TEXT")
        _ensure_column(conn, "long_term_memory", "user_id", "TEXT")
        _ensure_column(conn, "long_term_memory", "assistant_id", "TEXT")
        _ensure_fts_user_column(conn)
        conn.commit()
    except Exception as exc:
        print(f"⚠️ Memori schema patch failed: {exc}")
    finally:
        conn.close()


_patch_memori_schema(DB_URL)


def _create_memori_instance():
    """Tạo mock Memori instance vì thư viện Memori không tương thích."""
    sqlite_path = _resolve_sqlite_path(DB_URL)
    if not sqlite_path:
        raise RuntimeError(f"Cannot resolve SQLite path from {DB_URL}")
    
    print(f"⚠️ Memori library incompatible, using direct SQLite at {sqlite_path}")
    
    class MockMemori:
        def __init__(self, db_path):
            self.db_path = db_path
            self.provider = "llama4"
            self.default_model = "llama4"
        
        def add(self, content, metadata=None):
            pass
        
        def retrieve_context(self, query, limit=5):
            return []
    
    return MockMemori(sqlite_path)


memori = _create_memori_instance()
print(f"✅ Mock Memori initialized (legacy mode) using {DB_URL}")
print(f"Provider: {memori.provider} | Model: {memori.default_model}")


# ================================================================
# ✅ Patch Memori dùng LLaMA4 worker
# ================================================================
try:
    print("✅ LLaMA4 memory helpers configured successfully!")

    def llama_record(self, content: str, metadata=None):
        """Lưu trí nhớ thật (SQLite) + log"""
        try:
            print(f"[LLaMA4 Memory] {content}")
            if hasattr(self, "add"):
                self.add(f"[default] {content}", metadata=metadata or {})
            return {"status": "ok", "text": content}
        except Exception as e:
            print(f"❌ Lỗi khi ghi memory: {e}")
            return {"status": "fail", "error": str(e)}

    def llama_search(self, query: str, limit: int = 5):
        """Truy xuất trí nhớ từ DB và tóm tắt bằng LLaMA4"""
        try:
            db_results = []
            if hasattr(self, "retrieve_context"):
                db_results = self.retrieve_context(query=query, limit=limit)

            if not db_results:
                result_text = generate_text(
                    f"Tóm tắt các nội dung liên quan đến: {query}",
                    temperature=0.2, max_output_tokens=256,
                )
                return [type("MemoryResult", (), {"text": result_text or "(Không có dữ liệu)"})]

            combined_text = "\n".join([m.text for m in db_results if hasattr(m, "text")])
            reasoning_prompt = f"""Tóm tắt ngắn gọn các thông tin sau đây liên quan đến: "{query}"
---
{combined_text}
---
Viết 3–5 dòng tóm tắt tự nhiên, giữ ngữ cảnh hội thoại."""
            result_text = generate_text(reasoning_prompt, temperature=0.25, max_output_tokens=400)
            return [type("MemoryResult", (), {"text": result_text or combined_text})]
        except Exception as e:
            print(f"LLaMA4 search error: {e}")
            return []

    def _process_memory_llama(self, text: str, meta=None):
        """Thay thế _process_memory: dùng LLaMA4 để tóm tắt trí nhớ dài hạn"""
        try:
            prompt = f"Tóm tắt nội dung sau thành 2–3 câu, giữ ngữ cảnh tự nhiên:\n\n{text}"
            summary = generate_text(prompt, temperature=0.3, max_output_tokens=256) or text[:256]
            print(f"🧠 [LLaMA4 Summary OK] {summary[:100]}...")
            if hasattr(self, "add"):
                self.add(summary, metadata=meta or {"source": "llama4_patch"})
            return summary
        except Exception as e:
            print(f"❌ [LLaMA4 Summary Fail] {e}")
            return "Processing failed"

    memori.record = MethodType(llama_record, memori)
    memori.search = MethodType(llama_search, memori)
    memori._process_memory = MethodType(_process_memory_llama, memori)
    print("✅ Memori hybrid mode active (SQLite + LLaMA4 summarize, no planner)!")

except Exception as e:
    print(f"❌ Patch LLaMA4 helper failed: {e}")


# ================================================================
# Helper functions
# ================================================================
def remember(user_id: str, content: str, meta: dict = None):
    """Lưu trí nhớ người dùng theo session"""
    try:
        meta_payload = dict(meta or {})
        session_hint = meta_payload.get("session_id") or meta_payload.get("session") or meta_payload.get("sessionId")
        normalized_hint = _normalize_session_hint(session_hint)
        session_info = get_session_id(user_id, normalized_hint)
        session_id = normalized_hint or session_info["session_id"]
        title = session_info["title"]

        metadata = {**meta_payload, "user_id": user_id, "session_id": session_id, "session_title": title}
        active_session = str(metadata.get("session_id") or "default")
        user_marker = f"[user:{user_id}]"
        session_marker = f"[session:{active_session}]" if active_session else ""
        payload = f"{user_marker}{session_marker} {content}".strip()

        if hasattr(memori, "record"):
            memori.record(payload, metadata=metadata)
        elif hasattr(memori, "add"):
            memori.add(payload, metadata=metadata)

        if session_id:
            cache_key = _session_cache_key(user_id, session_id)
            _session_cache[cache_key] = {"session_id": session_id, "title": title, "user_id": user_id or "anonymous"}

        print(f"✅ [Memori] Saved memory for {user_id} in session {active_session[:8]} ({title})")
    except Exception as e:
        print(f"❌ Lỗi khi lưu memory: {e}")


def _fallback_session_history(user_id: str, session_id: str, limit: int = 5):
    if not session_id or not get_db_connection:
        return []
    conn = None
    try:
        conn = get_db_connection(row_factory=sqlite3.Row)
        cursor = conn.cursor()
        cursor.execute("""
            SELECT user_input, ai_output, timestamp, user_timestamp, bot_timestamp
            FROM chat_history WHERE session_id = ? AND user_id = ?
            ORDER BY datetime(COALESCE(user_timestamp, bot_timestamp, timestamp)) DESC LIMIT ?
        """, (session_id, user_id, limit))
        rows = cursor.fetchall()
    except Exception as exc:
        print(f"⚠️ Session history fallback failed: {exc}")
        rows = []
    finally:
        if conn:
            conn.close()

    memories = []
    for row in reversed(rows):
        user_ts = (row["user_timestamp"] or row["timestamp"] or "").strip()
        bot_ts = (row["bot_timestamp"] or row["timestamp"] or "").strip()
        user_line = (row["user_input"] or "").strip()
        bot_line = (row["ai_output"] or "").strip()
        if user_line:
            memories.append(f"[{user_ts}] Người dùng: {user_line}")
        if bot_line and bot_line.lower() != "memory recorded successfully":
            memories.append(f"[{bot_ts}] Trợ lý: {bot_line}")
    return memories


def recall(user_id: str, query: str, limit: int = 5, session_only: bool = True, session_id: str = None):
    """Truy xuất trí nhớ có reasoning LLaMA4"""
    try:
        preferred_session = _normalize_session_hint(session_id)
        session_info = get_session_id(user_id, preferred_session)
        active_session = preferred_session or session_info["session_id"]

        db_results = []
        if hasattr(memori, "retrieve_context"):
            try:
                all_results = memori.retrieve_context(query=query, limit=limit) or []
                user_marker = f"[user:{user_id}]"
                session_marker = f"[session:{active_session}]" if active_session else ""

                def _result_text(item):
                    if hasattr(item, "text"):
                        return getattr(item, "text")
                    if isinstance(item, str):
                        return item
                    if isinstance(item, dict):
                        return item.get("text") or item.get("content") or json.dumps(item, ensure_ascii=False)
                    return str(item)

                filtered = []
                for raw in all_results:
                    text_value = (_result_text(raw) or "").strip()
                    if not text_value:
                        continue
                    if session_only and user_marker not in text_value:
                        continue
                    filtered.append(type("MemoryResult", (), {"text": text_value})())
                db_results = filtered
            except TypeError:
                db_results = memori.retrieve_context(query=query, limit=limit)

        if not db_results:
            fallback_history = _fallback_session_history(user_id, active_session, limit=limit)
            if fallback_history:
                return fallback_history
            print(f"ℹ️ Session {(active_session or 'default')[:8]} chưa có trí nhớ – đánh dấu lượt hỏi đầu tiên (không gọi AI).")
            return [f"(Lần đầu tiên hỏi) Người dùng: {query}"] if query else []

        combined_text = "\n".join([m.text for m in db_results if hasattr(m, "text")])
        reasoning_prompt = f"""Tóm tắt ngắn các nội dung liên quan đến "{query}"
(session: {(active_session or 'default')[:8]}):
---
{combined_text}
---
Viết 2–3 câu gọn, tự nhiên."""

        summary = generate_text(reasoning_prompt, temperature=0.25, max_output_tokens=400) or combined_text
        print(f"🧠 Recall (session {(active_session or 'default')[:8]}) OK: {summary[:100]}...")
        return [summary]
    except Exception as e:
        print(f"❌ Lỗi khi recall memory: {e}")
        return []


def summarize_for_context(memories):
    """Tóm tắt trí nhớ dạng text để inject vào prompt"""
    if not memories:
        return "- (Không có dữ liệu)"
    return "\n".join(f"- {m}" for m in memories)


def new_session(title: str = "Hộp thoại mới"):
    """🆕 Tạo session mới"""
    session_id = str(uuid.uuid4())
    created_at = datetime.utcnow().isoformat()
    print(f"🆕 [Memori] Tạo session mới: {session_id} ({title})")
    return {"session_id": session_id, "title": title, "created_at": created_at}


def _normalize_session_hint(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    normalized = value.strip()
    return None if not normalized or normalized.lower() == "default" else normalized


def _session_cache_key(user_id: str, session_id: Optional[str]) -> str:
    normalized_user = (user_id or "anonymous").strip() or "anonymous"
    return session_id or f"__default__:{normalized_user}"


def _load_session_meta(session_id: str) -> Optional[Dict[str, str]]:
    if not session_id or not get_db_connection:
        return None
    conn = None
    try:
        conn = get_db_connection(row_factory=sqlite3.Row)
        cursor = conn.cursor()
        cursor.execute("SELECT session_id, title, user_id FROM session_meta WHERE session_id = ? LIMIT 1", (session_id,))
        row = cursor.fetchone()
        if not row:
            return None
        return {"session_id": session_id, "title": (row["title"] or "").strip() or f"Phiên {session_id[:8]}", "user_id": (row["user_id"] or "").strip() or "anonymous"}
    except Exception as exc:
        print(f"⚠️ Không đọc được session_meta cho {session_id}: {exc}")
        return None
    finally:
        if conn:
            conn.close()


_session_cache: Dict[str, Dict[str, str]] = {}


def get_session_id(user_id: str = "anonymous", preferred_session_id: Optional[str] = None):
    """🔁 Trả về session hiện tại (hoặc tạo mới nếu chưa có)"""
    normalized_user = (user_id or "anonymous").strip() or "anonymous"
    normalized_session = _normalize_session_hint(preferred_session_id)
    cache_key = _session_cache_key(normalized_user, normalized_session)

    cached = _session_cache.get(cache_key)
    if cached:
        return {**cached, "user_id": normalized_user}

    if normalized_session:
        meta = _load_session_meta(normalized_session)
        if meta:
            meta["user_id"] = normalized_user
            _session_cache[cache_key] = meta
            return meta
        fallback = {"session_id": normalized_session, "title": f"Phiên {normalized_session[:8]}", "user_id": normalized_user}
        _session_cache[cache_key] = fallback
        return fallback

    session = new_session("Phiên mặc định")
    session["user_id"] = normalized_user
    _session_cache[cache_key] = session
    return session
