from fastapi import APIRouter
from models.request_models import QueryRequest
from core.neo4j_client import run_cypher
import traceback

router = APIRouter(prefix="/run-query", tags=["Query"])

@router.post("")
def run_query(req: QueryRequest):
    try:
        cypher = req.cypher.strip()

        # ✅ Bước lọc an toàn: chỉ cho phép lệnh Cypher hợp lệ
        if not cypher.lower().startswith(("match", "create", "merge", "return", "with", "call")):
            return {
                "status": "⚠️ Lỗi cú pháp",
                "error": f"Không phải câu lệnh Cypher hợp lệ: {cypher[:80]}..."
            }

        records = run_cypher(cypher)
        return {"status": "✅ OK", "records": records}

    except Exception as e:
        return {
            "status": "❌ Lỗi",
            "error": str(e),
            "trace": traceback.format_exc()
        }
