# ================================================================
# core/neo4j_client.py — Gửi query chuẩn MCP Cypher (JSON-RPC 2.0)
# FIX v6.1 — Parse auto object string <fastmcp.tools.tool.ToolResult>
# ================================================================
import requests
import json
import re
import time
from typing import Dict, Any, List
from core.config import settings

RED = "\033[91m"
GREEN = "\033[92m"
YELLOW = "\033[93m"
RESET = "\033[0m"

# Gọi đúng gateway 8020 như curl của ông
MCP_URL = settings.MCP_CYPHER_URL or "http://mcp_cypher:8000/mcp/"
MAX_CYPHER_RETRIES = 2
RETRYABLE_ERROR_TOKENS = [
    "Neo.ClientError.Transaction.TransactionTimedOutClientConfiguration",
    "25N14",
    "transaction has not completed within the timeout",
]


def _loads_lenient(s: str):
    """Try single -> double loads for nested JSON strings."""
    try:
        return json.loads(s)
    except json.JSONDecodeError:
        try:
            return json.loads(json.loads(s))
        except Exception:
            return None


def _should_retry_error(message: str) -> bool:
    if not message:
        return False
    lowered = message.lower()
    return any(token.lower() in lowered for token in RETRYABLE_ERROR_TOKENS)


def run_cypher(query: str, params: Dict[str, Any] = None) -> List[Dict[str, Any]]:
    """🚀 Gửi Cypher đến MCP_CYPHER qua JSON HTTP (no SSE)."""
    if params is None:
        params = {}

    payload = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "tools/call",
        "params": {
            "name": "read_neo4j_cypher",
            "arguments": {"query": query, "params": params},
        },
    }

    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",  # ✅ Chỉ nhận JSON
    }

    last_error = ""
    for attempt in range(MAX_CYPHER_RETRIES):
        try:
            print(f"{YELLOW}🚀 Sending Cypher → MCP_TOURISM (HTTP JSON){RESET}")
            print(f"{YELLOW}================ DEBUG MCP_CYPHER PAYLOAD ================{RESET}")
            print(json.dumps(payload, ensure_ascii=False, indent=2))
            print(f"{YELLOW}=========================================================={RESET}")

            resp = requests.post(MCP_URL, json=payload, headers=headers, timeout=60)
            resp.raise_for_status()

            print(f"{GREEN}================ RAW RESPONSE (Neo4j via MCP) =============={RESET}")
            print(resp.text[:1000])  # In 1000 ký tự đầu tiên để tránh spam log
            print(f"{GREEN}==========================================================={RESET}")

            if not resp.text.strip():
                print(f"{RED}⚠️ MCP_CYPHER trả body rỗng!{RESET}")
                return []

            # 1️⃣ Parse JSON hoặc SSE
            if resp.text.startswith("event:"):
                lines = [ln for ln in resp.text.splitlines() if ln.startswith("data:")]
                if lines:
                    try:
                        data = json.loads(lines[-1].replace("data:", "").strip())
                    except Exception as e:
                        print(f"{RED}⚠️ Không parse được SSE data: {e}{RESET}")
                        return []
                else:
                    print(f"{YELLOW}⚠️ Không thấy dòng data: trong stream SSE{RESET}")
                    return []
            else:
                try:
                    data = resp.json()
                except json.JSONDecodeError as e:
                    print(f"{RED}⚠️ JSON parse error: {e}{RESET}")
                    print(f"🧾 Raw resp:\n{resp.text[:300]}...")
                    return []

            error_data = data.get("error")
            if error_data:
                message = json.dumps(error_data, ensure_ascii=False)
                last_error = message
                if _should_retry_error(message) and attempt + 1 < MAX_CYPHER_RETRIES:
                    wait = 1 + attempt
                    print(f"{YELLOW}⚠️ Neo4j timeout, retrying in {wait}s...{RESET}")
                    time.sleep(wait)
                    continue
                print(f"{RED}❌ MCP error: {message}{RESET}")
                return []

            # 2️⃣ Trích phần content text
            result = data.get("result", {})
            content = result.get("content", [])
            structured = data.get("structuredContent")

            raw_text = None
            if structured:
                try:
                    raw_text = (
                        structured.get("result", [])[0]
                        .get("content", [])[0]
                        .get("text", "")
                    )
                except Exception:
                    raw_text = None

            if not raw_text and content:
                raw_text = content[0].get("text", "")

            if not raw_text or not isinstance(raw_text, str) or not raw_text.strip():
                print(f"{YELLOW}⚠️ Không tìm thấy text JSON trong phản hồi{RESET}")
                return []

            # 3️⃣ Fallback parse (ToolResult)
            if "<fastmcp.tools.tool.ToolResult" in raw_text:
                print(f"{YELLOW}⚠️ Server trả object string, thử lọc nội dung JSON bên trong{RESET}")
                inner = re.findall(r"\[.*\]|\{.*\}", raw_text)
                if inner:
                    raw_text = inner[0]

            if _should_retry_error(raw_text or "") and attempt + 1 < MAX_CYPHER_RETRIES:
                wait = 1 + attempt
                print(f"{YELLOW}⚠️ Neo4j transaction timeout detected in body, retrying in {wait}s...{RESET}")
                time.sleep(wait)
                continue

            # 4️⃣ Parse JSON lenient
            records = _loads_lenient(raw_text)

            # 🧩 Nếu là list chứa object có 'content' → unwrap thêm
            if isinstance(records, list) and len(records) == 1:
                first = records[0]
                if isinstance(first, dict) and "content" in first:
                    inner_text = first["content"][0].get("text")
                    inner_try = _loads_lenient(inner_text)
                    if isinstance(inner_try, list):
                        records = inner_try

            # Nếu là list chứa string JSON → parse thêm 1 lớp
            if isinstance(records, list) and len(records) == 1 and isinstance(records[0], str):
                inner_try = _loads_lenient(records[0])
                if isinstance(inner_try, list):
                    records = inner_try

            # Nếu vẫn None hoặc lỗi
            if records is None:
                print(f"{YELLOW}⚠️ Parse lỗi, in mẫu debug{RESET}")
                print(f"🧾 Inner (truncated): {raw_text[:300]}...")
                return []

            if not isinstance(records, list):
                records = [records]

            # ✅ Return kết quả cuối
            print(f"{GREEN}✅ Parsed {len(records)} record(s) từ MCP_TOURISM JSON{RESET}")
            if records:
                print(f"📄 Preview:\n{json.dumps(records[:2], ensure_ascii=False, indent=2)}")
            return records

        except requests.exceptions.RequestException as e:
            last_error = str(e)
            if _should_retry_error(last_error) and attempt + 1 < MAX_CYPHER_RETRIES:
                wait = 1 + attempt
                print(f"{YELLOW}⚠️ Request error, retrying in {wait}s...{RESET}")
                time.sleep(wait)
                continue
            print(f"{RED}❌ Request error: {e}{RESET}")
            return []
        except Exception as e:
            last_error = str(e)
            print(f"{RED}❌ Unexpected error: {e}{RESET}")
            return []

    if last_error:
        print(f"{RED}❌ Neo4j query failed after retries: {last_error}{RESET}")
    return []
