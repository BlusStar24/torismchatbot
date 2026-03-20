import json
import logging
import math
import os
import re
import sqlite3
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional
from urllib.parse import quote

from core.gemini_client import generate_text
from core.neo4j_client import run_cypher
from routes.db_utils import ensure_column

logger = logging.getLogger(__name__)

# ================================================================
# LLaMA4 helpers & safety config
# ================================================================
TEMPS = {"parse": 0.1, "classify": 0.2, "reasoning": 0.25, "creative": 0.65}
MAX_TOKENS = {"short": 256, "medium": 1024, "long": 4096}
MODEL_NAME = "llama4"

# Giữ biến để tránh phải sửa các module khác, nhưng giá trị không còn dùng.
SAFETY_SETTINGS: List[Dict[str, str]] = []


def safe_get_text(response):
    """Extract text from LLaMA4 responses safely."""
    if not response:
        return ""
    if isinstance(response, str):
        return response.strip()
    try:
        text_attr = getattr(response, "text", None)
        if isinstance(text_attr, str) and text_attr.strip():
            return text_attr.strip()

        if hasattr(response, "candidates") and response.candidates:
            parts = getattr(response.candidates[0].content, "parts", [])
            for part in parts:
                text_val = getattr(part, "text", "")
                if isinstance(text_val, str) and text_val.strip():
                    return text_val.strip()

        if hasattr(response, "to_json_dict"):
            data = response.to_json_dict()
            for candidate in data.get("candidates", []):
                parts = candidate.get("content", {}).get("parts", [])
                for part in parts:
                    text_val = part.get("text")
                    if isinstance(text_val, str) and text_val.strip():
                        return text_val.strip()
        return ""
    except Exception as exc:  # pragma: no cover - defensive
        logger.warning("[safe_get_text] %s", exc)
        return ""


# ================================================================
# Static data & metadata loaders
# ================================================================
PROVINCE_KEYWORDS = [
    "Hà Nội",
    "Vĩnh Phúc",
    "Bắc Ninh",
    "Quảng Ninh",
    "Hải Dương",
    "Hải Phòng",
    "Hưng Yên",
    "Thái Bình",
    "Hà Nam",
    "Nam Định",
    "Ninh Bình",
    "Hà Giang",
    "Cao Bằng",
    "Bắc Kạn",
    "Tuyên Quang",
    "Lào Cai",
    "Yên Bái",
    "Thái Nguyên",
    "Lạng Sơn",
    "Bắc Giang",
    "Phú Thọ",
    "Điện Biên",
    "Lai Châu",
    "Sơn La",
    "Hòa Bình",
    "Thanh Hóa",
    "Nghệ An",
    "Hà Tĩnh",
    "Quảng Bình",
    "Quảng Trị",
    "Thừa Thiên Huế",
    "Đà Nẵng",
    "Quảng Nam",
    "Quảng Ngãi",
    "Bình Định",
    "Phú Yên",
    "Khánh Hòa",
    "Ninh Thuận",
    "Bình Thuận",
    "Kon Tum",
    "Gia Lai",
    "Đắk Lắk",
    "Đắk Nông",
    "Lâm Đồng",
    "Bình Phước",
    "Tây Ninh",
    "Bình Dương",
    "Đồng Nai",
    "Bà Rịa - Vũng Tàu",
    "Hồ Chí Minh",
    "Long An",
    "Tiền Giang",
    "Bến Tre",
    "Trà Vinh",
    "Vĩnh Long",
    "Đồng Tháp",
    "An Giang",
    "Kiên Giang",
    "Cần Thơ",
    "Hậu Giang",
    "Sóc Trăng",
    "Bạc Liêu",
    "Cà Mau",
]

REGION_HINT = ["Bắc Bộ", "Trung Bộ", "Nam Bộ"]

ROOT_DIR = Path(__file__).resolve().parents[2]
MEMORI_DB_URL = os.getenv("MEMORI_DB", "sqlite:///./memori.db")


def _resolve_memori_db_path(db_url: str) -> Path:
    if not db_url:
        return (ROOT_DIR / "memori.db").resolve()

    if db_url.startswith("sqlite:////"):
        raw_path = db_url.replace("sqlite:////", "/", 1)
        return Path(raw_path).resolve()

    if db_url.startswith("sqlite:///"):
        raw_path = db_url.replace("sqlite:///", "", 1)
        path = Path(raw_path)
        if not path.is_absolute():
            return (ROOT_DIR / raw_path).resolve()
        return path

    if db_url.startswith("sqlite://"):
        raw_path = db_url.replace("sqlite://", "", 1)
        path = Path(raw_path)
        if not path.is_absolute():
            return (ROOT_DIR / raw_path).resolve()
        return path

    return Path(db_url).resolve()


MEMORI_DB_PATH = _resolve_memori_db_path(MEMORI_DB_URL)
GRAPH_PATH = ROOT_DIR / "neo4j" / "neo4j_full_graph.json"


def normalize_text(value: Optional[str]) -> str:
    if not value:
        return ""
    return re.sub(r"\s+", " ", value.strip().lower())


@lru_cache(maxsize=1)
def load_graph_metadata() -> Dict[str, Any]:
    meta = {
        "provinces_by_id": {},
        "province_names": set(),
        "regions": set(),
        "region_by_id": {},
        "province_to_region": {},
        "alias_map": {},
        "destination_name_to_id": {},
        "destination_id_to_name": {},
    }
    if not GRAPH_PATH.exists():
        logger.warning("[graph-meta] Missing file: %s", GRAPH_PATH)
        return meta

    try:
        data = json.loads(GRAPH_PATH.read_text(encoding="utf-8"))
    except Exception as exc:  # pragma: no cover - defensive
        logger.warning("[graph-meta] Cannot read %s: %s", GRAPH_PATH, exc)
        return meta

    nodes = data.get("nodes", [])
    province_region_ids = {}
    for node in nodes:
        labels = set(node.get("_labels", []))
        if "Province" in labels:
            name = node.get("name")
            pid = node.get("provinceId") or node.get("province_id")
            region_id = node.get("region_id") or node.get("regionId")
            if name:
                meta["province_names"].add(name)
                if pid is not None:
                    meta["provinces_by_id"][str(pid)] = name
                    if isinstance(pid, int):
                        meta["provinces_by_id"][pid] = name
                province_region_ids[name] = region_id
        if "Region" in labels:
            name = node.get("name")
            rid = node.get("regionId") or node.get("region_id")
            if name:
                meta["regions"].add(name)
                if rid is not None:
                    meta["region_by_id"][str(rid)] = name
                    if isinstance(rid, int):
                        meta["region_by_id"][rid] = name
        if "Destination" in labels:
            name = node.get("name")
            if not name:
                continue
            dest_id = (
                node.get("destinationId")
                or node.get("destination_id")
                or node.get("id")
                or node.get("elementId")
                or node.get("element_id")
            )
            if dest_id is None:
                continue
            dest_id_str = str(dest_id).strip()
            if not dest_id_str:
                continue
            norm_name = normalize_text(name)
            meta["destination_name_to_id"][norm_name] = dest_id_str
            meta["destination_id_to_name"][dest_id_str] = name
            if isinstance(dest_id, int):
                meta["destination_id_to_name"][dest_id] = name

    for name, region_id in province_region_ids.items():
        if region_id is None:
            continue
        region_name = meta["region_by_id"].get(str(region_id)) or meta["region_by_id"].get(
            region_id
        )
        if region_name:
            meta["province_to_region"][name] = region_name

    for node in nodes:
        name = node.get("name")
        if not name:
            continue
        norm_name = normalize_text(name)
        labels = set(node.get("_labels", []))
        if "Province" in labels:
            meta["alias_map"][norm_name] = name
            continue

        province_id = node.get("province_id") or node.get("provinceId")
        province_name = None
        if province_id is not None:
            province_name = meta["provinces_by_id"].get(str(province_id)) or meta[
                "provinces_by_id"
            ].get(province_id)

        if not province_name:
            address_candidates = []
            if node.get("address"):
                address_candidates.append(node["address"])
            if node.get("address_new"):
                address_candidates.append(node["address_new"])

            for addr in address_candidates:
                addr_norm = normalize_text(addr)
                for candidate in meta["province_names"]:
                    if normalize_text(candidate) in addr_norm:
                        province_name = candidate
                        break
                if province_name:
                    break

        if province_name:
            meta["alias_map"][norm_name] = province_name

    return meta


GRAPH_META = load_graph_metadata()
if GRAPH_META["province_names"]:
    PROVINCE_KEYWORDS = sorted(set(PROVINCE_KEYWORDS) | GRAPH_META["province_names"])
if GRAPH_META["regions"]:
    REGION_HINT = sorted(set(REGION_HINT) | GRAPH_META["regions"])

LOCATION_ALIAS_MAP = GRAPH_META["alias_map"]
PROVINCE_NORMALIZED = {normalize_text(name): name for name in PROVINCE_KEYWORDS}
REGION_NORMALIZED = {normalize_text(name): name for name in REGION_HINT}
PROVINCE_TO_REGION = GRAPH_META.get("province_to_region", {})
DESTINATION_ID_BY_NAME = GRAPH_META.get("destination_name_to_id", {})
DESTINATION_ID_LOOKUP_CACHE: Dict[str, Optional[str]] = {}


def _lookup_destination_id_by_name(title: str) -> Optional[str]:
    norm_title = normalize_text(title)
    if not norm_title:
        return None

    if norm_title in DESTINATION_ID_LOOKUP_CACHE:
        return DESTINATION_ID_LOOKUP_CACHE[norm_title]

    mapped = DESTINATION_ID_BY_NAME.get(norm_title)
    if mapped:
        DESTINATION_ID_LOOKUP_CACHE[norm_title] = mapped
        return mapped

    try:
        records = run_cypher(
            """
            MATCH (d:Destination)
            WHERE toLower(d.name) CONTAINS toLower($q)
            RETURN coalesce(d.destinationId, d.destination_id, elementId(d)) AS destination_id
            ORDER BY CASE WHEN toLower(d.name) = toLower($q) THEN 0 ELSE 1 END, d.name
            LIMIT 1
            """,
            {"q": title},
        )
    except Exception as exc:  # pragma: no cover - defensive
        logger.warning("[lookup_destination_id] %s", exc)
        DESTINATION_ID_LOOKUP_CACHE[norm_title] = None
        return None

    dest_id = ""
    if records:
        dest_id = str(records[0].get("destination_id") or "").strip()

    DESTINATION_ID_LOOKUP_CACHE[norm_title] = dest_id or None
    return dest_id or None


# ================================================================
# Location utilities
# ================================================================
def detect_province_in_question(question: str) -> Optional[str]:
    q_norm = normalize_text(question)
    for alias, province in LOCATION_ALIAS_MAP.items():
        if alias and alias in q_norm:
            return province
    for norm_name, original in PROVINCE_NORMALIZED.items():
        if norm_name and norm_name in q_norm:
            return original
    return None


def detect_region_in_question(question: str) -> Optional[str]:
    q_norm = normalize_text(question)
    for norm_name, original in REGION_NORMALIZED.items():
        if norm_name and norm_name in q_norm:
            return original
    province = detect_province_in_question(question)
    if province:
        return PROVINCE_TO_REGION.get(province)
    return None


def resolve_location(question: str, parsed: Optional[Dict[str, Any]] = None) -> Dict[str, Optional[str]]:
    parsed = parsed or {}
    province = parsed.get("province") or detect_province_in_question(question)
    region = parsed.get("region") or detect_region_in_question(question)
    if not region and province:
        region = PROVINCE_TO_REGION.get(province)
    return {"province": province, "region": region}


def extract_location_from_text(text: Optional[str]) -> Dict[str, Optional[str]]:
    if not text:
        return {"province": None, "region": None}
    province = detect_province_in_question(text)
    region = detect_region_in_question(text)
    if province and not region:
        region = PROVINCE_TO_REGION.get(province)
    return {"province": province, "region": region}


def infer_context_location(
    question: str, history: List[Dict[str, str]], memory_context: str
) -> Dict[str, Optional[str]]:
    base = extract_location_from_text(question)
    if base["province"] or base["region"]:
        return base

    for item in reversed(history or []):
        for field in ("user_input", "ai_output"):
            loc = extract_location_from_text(item.get(field, ""))
            if loc["province"] or loc["region"]:
                return loc

    return extract_location_from_text(memory_context)


def merge_locations(
    base: Optional[Dict[str, Optional[str]]], hint_text: Optional[str]
) -> Dict[str, Optional[str]]:
    merged = {"province": None, "region": None}
    if base:
        if base.get("province"):
            merged["province"] = base["province"]
        if base.get("region"):
            merged["region"] = base["region"]

    if hint_text:
        hint_loc = extract_location_from_text(hint_text)
        if hint_loc.get("province") and not merged["province"]:
            merged["province"] = hint_loc["province"]
        if hint_loc.get("region") and not merged["region"]:
            merged["region"] = hint_loc["region"]

    if merged["province"] and not merged["region"]:
        merged["region"] = PROVINCE_TO_REGION.get(merged["province"]) or merged["region"]
    return merged


def augment_question_with_location(question: str, location: Dict[str, Optional[str]]) -> str:
    if not location:
        return question
    q_norm = normalize_text(question)
    extras: List[str] = []
    province = location.get("province")
    region = location.get("region")
    if province and normalize_text(province) not in q_norm:
        extras.append(province)
    if region and normalize_text(region) not in q_norm and region != province:
        extras.append(region)
    if not extras:
        return question
    suffix = ", ".join(extras)
    return f"{question.strip()} (ngữ cảnh trước đó: {suffix})"


def maybe_retry_with_location(
    handler,
    original_question: str,
    result: Dict[str, Any],
    base_location: Optional[Dict[str, Optional[str]]],
    hint_text: Optional[str] = None,
) -> Dict[str, Any]:
    if not isinstance(result, dict) or result.get("mode") != "clarify":
        return result

    if not base_location and not hint_text:
        return result

    merged_location = merge_locations(base_location, hint_text)
    if not (merged_location.get("province") or merged_location.get("region")):
        return result

    retried_question = augment_question_with_location(original_question, merged_location)
    return handler(retried_question)


def annotate_records_with_location(
    records: Optional[List[Dict[str, Any]]],
    province: Optional[str],
    region: Optional[str],
) -> List[Dict[str, Any]]:
    if not records:
        return []

    annotated = []
    for record in records:
        record = dict(record)
        record.setdefault("Tỉnh", province)
        record.setdefault("Vùng", region or PROVINCE_TO_REGION.get(province or ""))
        annotated.append(record)
    return annotated


LINK_CARD_NAME_KEYS = [
    "địa điểm",
    "điểm đến",
    "điểm tham quan",
    "destination",
    "name",
    "title",
    "hoạt động",
    "activity",
    "lễ hội",
    "festival",
    "nhà hàng",
    "restaurant",
    "khách sạn",
    "hotel",
]
LINK_CARD_DESC_KEYS = ["mô tả", "description", "summary", "gioi thieu"]
LINK_CARD_ADDRESS_KEYS = ["địa chỉ", "address", "location", "điểm"]
LINK_CARD_PROVINCE_KEYS = ["tỉnh", "province", "thành phố", "city", "region", "vùng"]
LINK_CARD_IMAGE_KEYS = ["image_url", "image", "thumbnail", "thumbnail_url", "cover", "cover_url"]
IDENTIFIER_KEY_HINTS = ["destination", "festival", "activity", "hotel", "restaurant", "resource", "element"]


def _stringify_value(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, (list, tuple, set)):
        for item in value:
            text = _stringify_value(item)
            if text:
                return text
        return ""
    return str(value).strip()


def _extract_value(record: Dict[str, Any], candidates: List[str]) -> Optional[str]:
    if not record:
        return None
    lowered = {str(key).lower(): key for key in record.keys()}
    for candidate in candidates:
        key = lowered.get(candidate)
        if key is not None:
            text = _stringify_value(record.get(key))
            if text:
                return text
    return None


def _normalize_identifier(value: Any) -> Optional[str]:
    if value is None:
        return None
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        if isinstance(value, float) and (not math.isfinite(value) or math.isnan(value)):
            return None
        if isinstance(value, float) and value.is_integer():
            value = int(value)
        return str(value)
    text = str(value).strip()
    if not text:
        return None
    lowered = text.lower()
    if lowered in {"true", "false", "none", "null"}:
        return None
    return text


def _find_destination_identifier(value: Any, parent_key: Optional[str] = None) -> Optional[str]:
    """Recursively search for destination-related identifier fields."""

    if value is None:
        return None

    if isinstance(value, dict):
        for key, nested in value.items():
            if nested is None:
                continue
            key_lower = str(key).lower()
            candidate: Optional[str] = None

            if any(hint in key_lower for hint in IDENTIFIER_KEY_HINTS) and "id" in key_lower:
                candidate = _normalize_identifier(nested)
            elif parent_key and "destination" in parent_key and key_lower in {"id", "_id", "nodeid"}:
                candidate = _normalize_identifier(nested)
            elif key_lower in {"elementid", "element_id"}:
                candidate = _normalize_identifier(nested)
            elif key_lower in {"id", "_id"} and parent_key is None:
                candidate = _normalize_identifier(nested)

            if candidate:
                return candidate

            nested_candidate = _find_destination_identifier(nested, key_lower)
            if nested_candidate:
                return nested_candidate

        return None

    if isinstance(value, (list, tuple, set)):
        for item in value:
            nested_candidate = _find_destination_identifier(item, parent_key)
            if nested_candidate:
                return nested_candidate

    return None


def _extract_destination_slug(record: Dict[str, Any], title: str) -> Optional[str]:
    nested_id = _find_destination_identifier(record)
    if nested_id:
        return quote(nested_id, safe="")
    if record.get("elementId"):
        text = _stringify_value(record.get("elementId"))
        if text:
            return quote(text, safe="")
    if record.get("element_id"):
        text = _stringify_value(record.get("element_id"))
        if text:
            return quote(text, safe="")
    lookup_id = _lookup_destination_id_by_name(title)
    if lookup_id:
        return quote(str(lookup_id), safe="")
    return None


def build_link_cards(
    records: Optional[List[Dict[str, Any]]],
    limit: int = 6,
) -> List[Dict[str, Any]]:
    """Convert raw tool records into lightweight link card metadata."""

    if not records:
        return []

    cards: List[Dict[str, Any]] = []
    seen_titles: set[str] = set()

    for record in records:
        if not isinstance(record, dict):
            continue

        title = _extract_value(record, LINK_CARD_NAME_KEYS) or _stringify_value(
            record.get("name")
        )
        title = title.strip()
        if not title:
            continue

        normalized_title = re.sub(r"\s+", " ", title)
        unique_key = normalized_title.lower()
        if unique_key in seen_titles:
            continue

        slug = _extract_destination_slug(record, normalized_title)
        if not slug:
            continue
        href = f"/destination/{slug}"

        card: Dict[str, Any] = {
            "title": normalized_title,
            "href": href,
        }

        subtitle = _extract_value(record, LINK_CARD_ADDRESS_KEYS)
        if subtitle:
            card["subtitle"] = subtitle

        province = _extract_value(record, LINK_CARD_PROVINCE_KEYS)
        if province:
            card["province"] = province

        description = _extract_value(record, LINK_CARD_DESC_KEYS)
        if description:
            card["description"] = description

        image = _extract_value(record, LINK_CARD_IMAGE_KEYS)
        if image:
            card["image"] = image

        if record.get("_from_tool"):
            card["source_tool"] = record["_from_tool"]
        if record.get("_goal_label"):
            card["goal"] = record["_goal_label"]

        cards.append(card)
        seen_titles.add(unique_key)

        if len(cards) >= limit:
            break

    return cards


# ================================================================
# Session persistence helpers
# ================================================================
def ensure_session_tables(conn: sqlite3.Connection):
    cursor = conn.cursor()
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS session_meta (
            session_id TEXT PRIMARY KEY,
            title TEXT,
            created_at TEXT,
            user_id TEXT
        )
        """
    )
    cursor.execute(
        """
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
            user_id TEXT,
            assistant_id TEXT
        )
        """
    )
    ensure_column(conn, "chat_history", "user_timestamp", "TEXT")
    ensure_column(conn, "chat_history", "bot_timestamp", "TEXT")
    ensure_column(conn, "chat_history", "user_id", "TEXT")
    ensure_column(conn, "chat_history", "assistant_id", "TEXT")

    updated = False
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


def fetch_session_history(user_id: str, session_id: Optional[str], limit: int = 8) -> List[Dict[str, str]]:
    if not session_id:
        return []
    try:
        conn = sqlite3.connect(str(MEMORI_DB_PATH))
    except Exception as exc:  # pragma: no cover - defensive
        logger.error("[fetch_session_history] Cannot open DB %s: %s", MEMORI_DB_PATH, exc)
        return []
    try:
        ensure_session_tables(conn)
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT user_input, ai_output FROM chat_history
            WHERE user_id = ? AND session_id = ?
            ORDER BY datetime(COALESCE(bot_timestamp, user_timestamp, timestamp)) DESC
            LIMIT ?
            """,
            (user_id, session_id, limit),
        )
        rows = cursor.fetchall()
        return [{"user_input": r[0], "ai_output": r[1]} for r in rows]
    except Exception as exc:  # pragma: no cover - defensive
        logger.error("[fetch_session_history] %s", exc)
        return []
    finally:
        conn.close()


def summarize_session_history(
    question: str, history: List[Dict[str, str]], session_id: Optional[str]
) -> str:
    if not history:
        return ""

    convo_text = "\n".join(
        f"Khách: {item['user_input']}\nHDV: {item['ai_output']}" for item in history
    )
    prompt = f"""
Bạn là bot tóm tắt hội thoại để hỗ trợ trả lời du lịch Việt Nam.

ID phiên: {session_id or "current"}
HỘI THOẠI GẦN ĐÂY:
{convo_text}

Câu hỏi mới: "{question}"

Nếu câu hỏi chỉ yêu cầu làm rõ / hỏi thêm thông tin đã có trong đoạn hội thoại,
hãy trả lời ngay dựa vào thông tin đã có (không gọi thêm dữ liệu mới).
Nếu câu hỏi chuyển sang chủ đề khác, trả về chuỗi "__NO_CONTEXT__".
""".strip()

    try:
        answer = generate_text(
            prompt,
            temperature=TEMPS["parse"],
            max_output_tokens=MAX_TOKENS["medium"],
        ).strip()
        if answer == "__NO_CONTEXT__":
            return ""
        if answer and "__NO_CONTEXT__" not in answer:
            return answer
    except Exception as exc:  # pragma: no cover - defensive
        logger.error("[session-followup] LLaMA4 fail: %s", exc)
    return ""


def answer_from_session_context(
    question: str, history: List[Dict[str, str]], char_limit: int = 1200
) -> str:
    if not history:
        return ""

    convo_text = "\n".join(
        f"Khách: {item['user_input']}\nHDV: {item['ai_output']}" for item in history
    )[:char_limit]
    prompt = f"""
Bạn là hướng dẫn viên du lịch Việt Nam.

HỘI THOẠI GẦN ĐÂY (không thêm nhận xét):
{convo_text}

Câu hỏi mới: "{question}"

YÊU CẦU:
1. Nếu câu hỏi mang tính "hỏi thêm" (chứa "còn gì nữa", "thêm", "nữa không"...), hãy tiếp tục gợi ý các địa điểm/hoạt động cùng khu vực đã nhắc trong hội thoại.
2. Trả lời tiếng Việt, thân thiện, dưới dạng đoạn/bullet ngắn. TUYỆT ĐỐI không chèn các dòng như "Người dùng", "Vai trò", "Mục tiêu".
3. Nếu hội thoại không cung cấp đủ thông tin để trả lời chính xác, trả về duy nhất chuỗi "__NO_CONTEXT__".
""".strip()

    try:
        answer = generate_text(
            prompt,
            temperature=TEMPS["parse"],
            max_output_tokens=MAX_TOKENS["medium"],
        ).strip()
        if answer == "__NO_CONTEXT__":
            return ""
        if answer and "__NO_CONTEXT__" not in answer:
            return answer
    except Exception as exc:  # pragma: no cover - defensive
        logger.error("[session-followup] LLaMA4 fail: %s", exc)
    return ""


# ================================================================
# Misc helpers
# ================================================================
def data_under_construction(location: str = "tỉnh này") -> str:
    return f"Chúng tôi đang trong quá trình hoàn thiện dữ liệu về {location}, xin quý khách thông cảm nhé 🙏."


def smart_summarize(
    question: str,
    records: Any,
    memory_context: str,
    router_reasoning: str = "",
    parsed: Optional[Dict[str, Any]] = None,
    external: str = "",
    semantic_subgoals: Optional[List[Dict[str, Any]]] = None,
) -> str:
    try:
        if isinstance(records, list):
            records_text = json.dumps(records, ensure_ascii=False, indent=2)[:1500]
        else:
            records_text = str(records)

        provinces = list(
            {
                r.get("Tỉnh")
                for r in records
                if isinstance(r, dict) and r.get("Tỉnh")
            }
        )
        province_hint = ", ".join(filter(None, provinces[:3]))

        prompt = f"""
Bạn là chuyên gia du lịch Việt Nam 🇻🇳.
Người dùng hỏi: "{question}"

Dữ liệu thô:
{records_text}

Ngữ cảnh bộ nhớ:
{memory_context}

Reasoning router: {router_reasoning}
Parsed intent: {json.dumps(parsed or {}, ensure_ascii=False)}
External: {external}
Subgoals: {json.dumps(semantic_subgoals or [], ensure_ascii=False)}

Hãy tổng hợp câu trả lời <250 từ, súc tích, nhấn mạnh tỉnh/vùng liên quan ({province_hint} nếu có).
Kết thúc bằng lời mời đặt câu hỏi tiếp theo.
""".strip()

        text = generate_text(
            prompt,
            temperature=TEMPS["creative"],
            max_output_tokens=MAX_TOKENS["long"],
        )
        if text and text.strip():
            return text.strip()

        preview = json.dumps(records[:6], ensure_ascii=False, indent=2)
        return f"Mình đã tổng hợp được vài gợi ý thú vị nè:\n{preview}"
    except Exception as exc:  # pragma: no cover - defensive
        logger.error("⚠️ Lỗi smart_summarize: %s", exc)
        preview = json.dumps(records[:4], ensure_ascii=False, indent=2)
        return f"Mình đã tổng hợp được một số dữ liệu du lịch:\n{preview}"


__all__ = [
    "annotate_records_with_location",
    "answer_from_session_context",
    "build_link_cards",
    "augment_question_with_location",
    "data_under_construction",
    "detect_province_in_question",
    "detect_region_in_question",
    "ensure_session_tables",
    "extract_location_from_text",
    "fetch_session_history",
    "GRAPH_META",
    "infer_context_location",
    "LOCATION_ALIAS_MAP",
    "MAX_TOKENS",
    "maybe_retry_with_location",
    "merge_locations",
    "MODEL_NAME",
    "PROVINCE_KEYWORDS",
    "PROVINCE_NORMALIZED",
    "PROVINCE_TO_REGION",
    "REGION_HINT",
    "REGION_NORMALIZED",
    "normalize_text",
    "resolve_location",
    "safe_get_text",
    "SAFETY_SETTINGS",
    "smart_summarize",
    "summarize_session_history",
    "TEMPS",
]
