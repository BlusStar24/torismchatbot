# ================================================================
# core/reasoning_agent.py (v3.2 – Fixed reasoning + fallback)
# ================================================================
import json

from core.gemini_client import generate_text

def generate_reasoning_context(question: str) -> str:
    """
    Gửi câu hỏi đến AGoT để suy luận hoặc fallback LLaMA4.
    Ưu tiên lấy reasoning từ AGoT (nếu có), fallback content nếu thiếu.
    """
    import requests

    try:
        payload = {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "asr_got.query",
            "params": {"query": question}
        }
        resp = requests.post(
            "http://mcp_agot:8000/mcp/",
            json=payload,
            headers={"Content-Type": "application/json"}
        )
        data = resp.json()
        res = data.get("result", {})

        # ✅ Fallback: reasoning -> content -> text join
        reasoning_text = (
            res.get("reasoning")
            or (
                "\n".join(
                    c.get("text", "")
                    for c in res.get("content", [])
                    if isinstance(c, dict) and c.get("text")
                )
                if isinstance(res.get("content"), list)
                else ""
            )
        )

        if reasoning_text:
            print(f"🧠 AGoT reasoning:\n{reasoning_text}\n")
            return reasoning_text.strip()

        # ⚠️ Nếu AGoT không trả về gì, fallback LLaMA4
        prompt = f"""
        Bạn là chuyên gia du lịch Việt Nam 🇻🇳.
        Người dùng hỏi: "{question}"
        Hãy viết reasoning ngắn gọn (2–3 câu) giải thích cách hiểu câu hỏi.
        """
        return generate_text(prompt, temperature=0.2, max_output_tokens=256)

    except Exception as e:
        print("⚠️ [Reasoning Fallback]", e)
        return ""
