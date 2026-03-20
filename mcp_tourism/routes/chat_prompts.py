import json
from datetime import datetime
from typing import Any, Dict, List, Optional, TypedDict

from core.gemini_client import generate_text
from routes.chat_support import (
    MAX_TOKENS,
    MODEL_NAME,
    PROVINCE_KEYWORDS,
    REGION_HINT,
    SAFETY_SETTINGS,
    TEMPS,
    safe_get_text,
)


class ParsedIntent(TypedDict, total=False):
    province: Optional[str]
    region: Optional[str]
    month: Optional[int]
    category: Optional[str]
    intent: List[str]


class Classification(TypedDict, total=False):
    is_small_talk: bool
    reason: str
    follow_up: Optional[str]


def classify_intent_with_gemini(question: str, memory_context: str) -> Classification:
    regions_str = ", ".join(REGION_HINT)
    prompt = f"""
Bạn là HƯỚNG DẪN VIÊN DU LỊCH VIỆT NAM 🇻🇳.

Phân tích câu hỏi: "{question}"
MEMORY (lịch sử chat trước): {memory_context[:500]}

Classify intent và trả JSON:
- is_small_talk: true/false (nếu chào hỏi, cảm ơn, tạm biệt, hỏi thăm – không liên quan du lịch trực tiếp)
- reason: Lý do ngắn (1 câu)
- if_small_talk: Gợi ý follow-up du lịch (e.g., "Hỏi về lễ hội?") – optional

Ví dụ:
- "Xin chào": {{"is_small_talk": true, "reason": "Câu chào xã giao", "follow_up": "Bạn muốn khám phá du lịch Việt Nam gì ạ?"}}
- "Lễ hội Hà Nội": {{"is_small_talk": false, "reason": "Hỏi về du lịch cụ thể"}}

Output JSON only.
""".strip()

    try:
        text = generate_text(
            prompt,
            temperature=TEMPS["classify"],
            max_output_tokens=MAX_TOKENS["short"],
        )
        return json.loads(text) if text.startswith("{") else {"is_small_talk": False, "reason": "Fallback"}
    except json.JSONDecodeError:
        return {"is_small_talk": False, "reason": "Parse error"}
    except Exception:
        return {"is_small_talk": False, "reason": "Exception"}


def handle_small_talk(question: str, memory_context: str, classification: Classification) -> str:
    follow_up = classification.get("follow_up", "")
    prompt = f"""
Bạn là HƯỚNG DẪN VIÊN DU LỊCH VIỆT NAM 🇻🇳, vui vẻ như bạn bè.

Câu hỏi xã giao: "{question}"
MEMORY: {memory_context[:500]}
Classification: {json.dumps(classification)}

Viết 1-3 câu trả lời tiếng Việt tự nhiên, ấm áp:
- Phù hợp intent
- Cá nhân hóa
- Kết thúc bằng gợi ý du lịch nhẹ nhàng (dùng follow_up nếu có).
- Thêm emoji, giữ <100 từ.
""".strip()

    try:
        response_text = generate_text(
            prompt,
            temperature=TEMPS["creative"],
            max_output_tokens=MAX_TOKENS["short"],
        )
        return response_text.strip() or "Chào bạn! Rất vui được trò chuyện về du lịch Việt Nam. Bạn muốn khám phá gì hôm nay? 🌟"
    except Exception:
        return f"Ồ, {question}! Mình luôn sẵn sàng gợi ý du lịch đây. Bạn hỏi gì đi ạ? 😄"


def parse_question_with_gemini(question: str) -> ParsedIntent:
    current_date = datetime.now().strftime("%Y-%m-%d")
    regions_str = ", ".join(REGION_HINT)
    prompt = f"""
Câu hỏi du lịch: "{question}"

Phân tích và extract JSON:
- province
- region ({regions_str})
- month: 1-12
- category: beach, mountain, culture, food, adventure
- intent: Top 3 keywords

Current date: {current_date}
Output JSON only.
""".strip()

    try:
        text = generate_text(
            prompt,
            temperature=TEMPS["parse"],
            max_output_tokens=MAX_TOKENS["medium"],
        )
        return json.loads(text) if text.startswith("{") else {}
    except json.JSONDecodeError:
        parsed: ParsedIntent = {}
    except Exception:
        parsed = {}

    q_lower = question.lower()
    month = next((int(m) for m in range(1, 13) if f"tháng {m}" in q_lower), None)
    parsed.setdefault(
        "province", next((p for p in PROVINCE_KEYWORDS if p.lower() in q_lower), None)
    )
    parsed.setdefault(
        "region", next((r for r in REGION_HINT if r.lower() in q_lower), None)
    )
    parsed.setdefault("month", month)
    parsed.setdefault("category", None)
    parsed.setdefault("intent", [])
    return parsed


def generate_reasoning_context_prompt(question: str, parsed: ParsedIntent, external: str = "") -> str:
    prompt = f"""
Bạn là HƯỚNG DẪN VIÊN DU LỊCH VIỆT NAM 🇻🇳.

Nhiệm vụ:
- Phân tích nhanh câu hỏi du lịch, nhận diện mùa, khí hậu, vùng miền, và trải nghiệm phù hợp.
- Dự đoán ý định người dùng (lễ hội, hoạt động, gợi ý, địa điểm, ẩm thực...).

Người dùng hỏi: "{question}"
Parsed: {json.dumps(parsed)}
External: {external}

Viết 2–4 câu suy luận ngắn tiếng Việt, cá nhân hóa nếu có prefs từ memory.
""".strip()

    try:
        response_text = generate_text(
            prompt,
            temperature=TEMPS["reasoning"],
            max_output_tokens=MAX_TOKENS["medium"],
        )
        return response_text or "Phân tích mùa, khí hậu và loại hình du lịch phù hợp theo vùng miền."
    except Exception:
        return "Phân tích vùng miền và trải nghiệm du lịch phù hợp."


__all__ = [
    "Classification",
    "ParsedIntent",
    "classify_intent_with_gemini",
    "generate_reasoning_context_prompt",
    "handle_small_talk",
    "parse_question_with_gemini",
]
