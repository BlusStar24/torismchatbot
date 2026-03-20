# ================================================================
# core/modeling_client.py
# Giao tiếp với MCP Data Modeling để lấy schema thật từ Neo4j
# ================================================================
import os, json, requests
from core.config import settings

# ================================================================
# ⚙️ Cấu hình
# ================================================================
MCP_MODELING_URL = settings.MCP_MODELING_URL or "http://mcp_data_modeling:8000/mcp/"
SCHEMA_PATH = "data/schema_cache.json"


# ================================================================
# 🔁 Đồng bộ schema từ MCP Data Modeling
# ================================================================
def sync_schema_from_modeling() -> dict:
    """
    Gọi sang MCP-Data-Modeling để lấy schema thật của Neo4j
    và lưu thành data/schema_cache.json để mcp_cypher và LLaMA4 client đọc được.
    """
    try:
        print("🔄 [ModelingClient] Fetch schema từ MCP-Data-Modeling...")
        payload = {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "tools/call",
            # ✅ gọi đúng tool inspect_neo4j_data_model
            "params": {"name": "inspect_neo4j_data_model", "arguments": {}}
        }
        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json, text/event-stream"
        }

        res = requests.post(MCP_MODELING_URL, json=payload, headers=headers, timeout=30)
        if res.status_code != 200:
            print(f"❌ [MCP_MODELING] HTTP {res.status_code}: {res.text}")
            return {}

        schema_json = {}
        for line in res.text.splitlines():
            if line.startswith("data: "):
                data = json.loads(line.replace("data: ", ""))
                schema_txt = data.get("result", {}).get("content", [{}])[0].get("text", "{}")
                try:
                    schema_json = json.loads(schema_txt)
                except Exception:
                    print("⚠️ [ModelingClient] Schema không phải JSON chuẩn.")
                    schema_json = {}
                break

        if not schema_json:
            print("⚠️ [ModelingClient] Không lấy được schema hợp lệ.")
            return {}

        os.makedirs(os.path.dirname(SCHEMA_PATH), exist_ok=True)
        with open(SCHEMA_PATH, "w", encoding="utf-8") as f:
            json.dump(schema_json, f, ensure_ascii=False, indent=2)

        print(f"✅ [ModelingClient] Schema saved ({len(schema_json)} node labels).")
        return schema_json

    except Exception as e:
        print(f"⚠️ [ModelingClient] Schema sync failed: {e}")
        return {}


# ================================================================
# 📦 Load schema cache (nếu có)
# ================================================================
def load_cached_schema() -> dict:
    """Load schema đã lưu cache nếu có."""
    if os.path.exists(SCHEMA_PATH):
        try:
            with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return {}
    return {}


# ================================================================
# 🔍 Các hàm API cho main.py (bắt buộc có)
# ================================================================
def get_graph_schema() -> dict:
    """Hàm wrapper cho main.py — load schema thật hoặc cache."""
    schema = sync_schema_from_modeling()
    if not schema:
        print("⚠️ [ModelingClient] Dùng cache schema cũ.")
        schema = load_cached_schema()
    return schema


def get_mermaid(data_model: dict) -> str:
    """Tạo Mermaid chart mô tả schema (mock tạm, vì MCP chưa có tool này)."""
    try:
        nodes = [f"[{k}]" for k in data_model.keys()]
        return "graph TD\n  " + "\n  ".join(nodes)
    except Exception as e:
        print(f"⚠️ Lỗi get_mermaid: {e}")
        return "graph TD\n  A[Schema Error]"


def get_constraints(data_model: dict) -> list:
    """Sinh Cypher constraints từ schema (mock tạm)."""
    try:
        return [f"CREATE CONSTRAINT IF NOT EXISTS FOR (n:{label}) REQUIRE n.id IS UNIQUE"
                for label in data_model.keys()]
    except Exception as e:
        print(f"⚠️ Lỗi get_constraints: {e}")
        return []
