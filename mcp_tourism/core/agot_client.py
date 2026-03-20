# ================================================================
# core/agot_client.py (v2.8 – Support records/parsed/mode arguments)
# ================================================================
import requests
import json

def run_agot_reasoning(question: str, records=None, parsed=None, mode="narrative") -> dict:
    """
    Gọi Adaptive Graph-of-Thoughts MCP server để xử lý reasoning.
    - Hỗ trợ thêm records/parsed/mode cho tương thích chat.py
    - Nếu AGoT không trả reasoning, sẽ merge từ content
    """
    payload = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "asr_got.query",
        "params": {
            "query": question,
            "context": {
                "records": records,
                "parsed": parsed,
                "mode": mode
            }
        }
    }

    try:
        r = requests.post("http://mcp_agot:8000/mcp/", json=payload, timeout=30)
        data = r.json()
        res = data.get("result", {})

        # ✅ Merge nội dung text lại thành reasoning nếu không có sẵn
        if not res.get("reasoning") and "content" in res and isinstance(res["content"], list):
            text_blocks = [
                c.get("text", "")
                for c in res["content"]
                if isinstance(c, dict) and c.get("text")
            ]
            res["reasoning"] = "\n".join(text_blocks).strip()

        return res or {"reasoning": ""}
    except Exception as e:
        return {"error": str(e), "reasoning": ""}
