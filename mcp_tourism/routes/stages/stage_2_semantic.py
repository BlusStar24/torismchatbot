# ================================================================
# routes/stages/stage_2_semantic_gotstyle.py (v1.4 – Robust JSON parsing)
# ================================================================
import json
import re
import uuid
from datetime import datetime

from core.gemini_client import generate_text


def _extract_json_from_text(text: str) -> dict:
    """
    Robust JSON extraction from LLM response.
    Handles cases where LLM returns explanation text before/after JSON.
    """
    if not text:
        return {}
    
    # 1. Try direct parse first
    try:
        return json.loads(text.strip())
    except json.JSONDecodeError:
        pass
    
    # 2. Try to find JSON block in markdown code fence
    code_block_match = re.search(r'```(?:json)?\s*(\{[\s\S]*?\})\s*```', text)
    if code_block_match:
        try:
            return json.loads(code_block_match.group(1))
        except json.JSONDecodeError:
            pass
    
    # 3. Find the outermost { } pair with balanced braces
    brace_count = 0
    start_idx = -1
    end_idx = -1
    
    for i, char in enumerate(text):
        if char == '{':
            if brace_count == 0:
                start_idx = i
            brace_count += 1
        elif char == '}':
            brace_count -= 1
            if brace_count == 0 and start_idx != -1:
                end_idx = i + 1
                break
    
    if start_idx != -1 and end_idx != -1:
        json_str = text[start_idx:end_idx]
        try:
            return json.loads(json_str)
        except json.JSONDecodeError:
            # 4. Try to fix common JSON issues
            # Remove trailing commas before } or ]
            json_str = re.sub(r',\s*([}\]])', r'\1', json_str)
            # Fix unquoted keys
            json_str = re.sub(r'(\{|,)\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*:', r'\1"\2":', json_str)
            try:
                return json.loads(json_str)
            except json.JSONDecodeError:
                pass
    
    return {}


# ================================================================
# 🚀 Stage 2 Semantic Decomposition (GoT-style)
# ================================================================
def parse_subintents(question: str) -> dict:
    """
    Giả lập DecompositionStage của AGoT:
    - Phân tích câu hỏi thành root_goal và các subgoal
    - Có confidence vector, id, timestamp
    - Không ghi Neo4j (mock mode)
    """
    prompt = f"""Bạn là chuyên gia NLP trong lĩnh vực du lịch Việt Nam.
Phân tích câu hỏi sau thành các mục tiêu con (sub-intents):

Câu hỏi: "{question}"

CHỈ trả về JSON, KHÔNG giải thích:
{{
  "root_goal": "mục tiêu tổng quát",
  "timestamp": "{datetime.now().isoformat()}",
  "subgoals": [
    {{
      "id": "uuid",
      "label": "ý nhỏ hoặc khía cạnh cần xử lý",
      "type": "festival|activity|recommend|nearby|ask|small_talk",
      "confidence": [0.8, 0.8, 0.8]
    }}
  ]
}}""".strip()

    try:
        text = generate_text(prompt, temperature=0.1, max_output_tokens=500)

        # 🔁 Fallback: nếu text rỗng → retry với prompt rút gọn
        if not text:
            print("⚠️ LLaMA4 không trả text lần đầu — thử lại với prompt rút gọn...")
            short_prompt = f"""Phân tích câu hỏi du lịch: "{question}"
Trả về JSON: {{"root_goal": "...", "subgoals": [{{"label": "...", "type": "ask|festival|activity|recommend|nearby|small_talk"}}]}}"""
            try:
                text = generate_text(short_prompt, temperature=0.1, max_output_tokens=300)
            except Exception as e2:
                print(f"⚠️ [Stage2 Retry Error] {e2}")

        if not text:
            return {"root_goal": question, "timestamp": datetime.now().isoformat(), "subgoals": []}
        else:
            print(f"🧠 [Stage2 RawText] {text[:300]}...")

        # ============================================================
        # 🧩 Parse JSON output with robust extraction
        # ============================================================
        data = _extract_json_from_text(text)

        if not isinstance(data, dict) or not data:
            print(f"⚠️ [Stage2] Could not parse JSON, using fallback")
            return {"root_goal": question, "timestamp": datetime.now().isoformat(), "subgoals": []}

        # 🔧 Auto fill missing fields
        data.setdefault("root_goal", question)
        data.setdefault("timestamp", datetime.now().isoformat())
        data.setdefault("subgoals", [])
        
        for s in data.get("subgoals", []):
            s.setdefault("confidence", [0.8, 0.8, 0.8])
            s.setdefault("id", str(uuid.uuid4()))
            s.setdefault("label", "")
            s.setdefault("type", "ask")

        print("\n🧩 [Stage 2: GoT-style Semantic Decomposition]")
        print(f"🌿 Root goal: {data.get('root_goal', '(none)')}")
        for s in data.get("subgoals", []):
            print(f" ├─ {s.get('label', '')} ({s.get('type', 'ask')}) conf={s.get('confidence', [])}")

        return data

    except Exception as e:
        print(f"⚠️ [Stage2 Error] {e}")
        return {"root_goal": question, "timestamp": datetime.now().isoformat(), "subgoals": []}
