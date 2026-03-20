# ================================================================
# core/mcp_client.py — Client gọi tool MCP Cypher qua JSON-RPC
# Phiên bản v3.2 — fix JSON parse lỗi, thêm log raw response
# ================================================================
import os, json, requests

MCP_CYPHER_URL = os.getenv("MCP_CYPHER_URL", "http://mcp_cypher:8000/mcp/")

def safe_json_loads(text: str):
    """Chống lỗi JSON không hợp lệ hoặc cắt chuỗi"""
    try:
        return json.loads(text)
    except Exception as e:
        print(f"⚠️ [MCP] JSON parse error: {e}")
        snippet = text[:300].replace("\n", "\\n")
        print(f"🧾 [MCP] Raw response snippet: {snippet} ...")
        return {}

# ================================================================
# 🎯 Gọi tool sinh Cypher từ câu hỏi tự nhiên
# ================================================================
def generate_cypher_via_mcp(question: str, context: str = "ask") -> str:
    payload = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "tools/call",
        "params": {
            "name": "generate_neo4j_cypher",
            "arguments": {"query": question, "context": context}
        }
    }
    headers = {"Content-Type": "application/json", "Accept": "application/json"}

    try:
        res = requests.post(MCP_CYPHER_URL, json=payload, headers=headers, timeout=30)
        res.raise_for_status()
        data = safe_json_loads(res.text)
        cypher = data.get("result", {}).get("content", [{}])[0].get("text", "").strip()

        if cypher.lower().startswith(("match", "create", "return", "call", "with")):
            print(f"✅ [MCP] Cypher sinh ra:\n{cypher}")
            return cypher
        else:
            print(f"⚠️ [MCP] Không trả về Cypher hợp lệ:\n{cypher}")
            return ""
    except Exception as e:
        print(f"❌ [MCP] generate_cypher_via_mcp lỗi: {e}")
        return ""

# ================================================================
# 🧩 Hàm generic gọi mọi tool MCP (vd: run_cypher, get_schema, v.v.)
# ================================================================
def call_mcp_tool(tool_name: str, arguments: dict = None) -> str:
    payload = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "tools/call",
        "params": {"name": tool_name, "arguments": arguments or {}}
    }
    headers = {"Content-Type": "application/json", "Accept": "application/json"}

    try:
        res = requests.post(MCP_CYPHER_URL, json=payload, headers=headers, timeout=30)
        res.raise_for_status()
        data = safe_json_loads(res.text)
        content = data.get("result", {}).get("content", [{}])[0].get("text", "").strip()
        if not content:
            print(f"⚠️ [MCP] Tool `{tool_name}` trả về rỗng hoặc không hợp lệ.")
        return content
    except Exception as e:
        print(f"❌ [MCP] call_mcp_tool({tool_name}) lỗi: {e}")
        return ""
