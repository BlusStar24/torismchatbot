# ================================================================
# stages/stage_8_reflection.py — Reflection & Scoring
# ================================================================
import json

from core.gemini_client import generate_text

def reflect_answer(question: str, answer: str, reasoning: str = ""):
    """
    Đánh giá chất lượng câu trả lời:
    - độ đúng, tự nhiên, đầy đủ, helpful
    Trả JSON {score, reason}.
    """
    prompt = f"""
Đánh giá câu trả lời của chatbot du lịch Việt Nam 🇻🇳.

Câu hỏi: "{question}"
Reasoning: {reasoning}
Câu trả lời: "{answer}"

Trả về JSON:
{{
  "score": float (0.0–1.0),
  "reason": "Giải thích ngắn lý do chấm điểm"
}}
    """.strip()

    try:
        text = generate_text(prompt, temperature=0.2, max_output_tokens=200)
        data = json.loads(text) if text.startswith("{") else {"score": 0.8, "reason": "Fallback generic reflection"}
        return data
    except Exception as e:
        print(f"⚠️ Reflection error: {e}")
        return {"score": 0.7, "reason": f"Reflection failed: {e}"}
