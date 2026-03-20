# ================================================================
# main.py
# 🚀 Entry point của hệ thống MCP Server (LLaMA4 + Neo4j + Embedding Router)
# ================================================================
import time, os, sys, json, requests
from types import ModuleType
from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse
from routes.chat_session import router as chat_session_router
from routes.auth import router as auth_router

# ================================================================
# ⚙️ Patch môi trường & chặn fallback
# ================================================================
sys.modules["openai"] = ModuleType("openai")
sys.modules["litellm"] = ModuleType("litellm")

# Ép toàn hệ thống chỉ dùng LLaMA4
os.environ.update({
    "OPENAI_API_KEY": "",
    "LITELLM_PROVIDER": "llama4",
    "LITELLM_API_BASE": os.getenv("LLAMA4_ASK_URL", "https://llama4.xuancuong.workers.dev/ask"),
    "LITELLM_MODEL": "llama4",
    "MEMORI_DISABLE_LITELLM": "1",
    "MEMORI_DISABLE_PLANNER": "1"
})

# ================================================================
# 🧩 Import routers & modeling
# ================================================================
from routes import query, chat
from routes.chat_rag import router as rag_router  # 🆕 Multi-Stage RAG endpoint
from routes.public_api import router as public_api_router
from routes.reviews import api_router as reviews_api_router, router as reviews_router
from core.modeling_client import get_graph_schema, get_mermaid, get_constraints

# ================================================================
# 🚀 Khởi tạo app
# ================================================================
app = FastAPI(title="Vietnam Tourism MCP Server (LLaMA4 + Neo4j + Embedding Router)")

# Allow the Next.js frontend (and optional extra origins) to hit the API.
allowed_origins = [
    "https://chatbot.bluestarxc.dpdns.org",
    "https://bluestarxc.dpdns.org",
    "http://localhost:3000",
    "http://localhost:8000"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(query.router)
app.include_router(chat.router)
app.include_router(rag_router)  # 🆕 /rag/ endpoint cho Multi-Stage RAG
app.include_router(chat_session_router)
app.include_router(auth_router)
app.include_router(public_api_router)
app.include_router(reviews_router)
app.include_router(reviews_api_router)

# ================================================================
# 🧠 Chờ MCP Data Modeling & cache schema thật
# ================================================================
def wait_for_modeling_service(url: str, timeout: int = 30):
    print(f"⏳ [Startup] Đang đợi MCP Data Modeling sẵn sàng tại {url}...")
    start = time.time()
    while time.time() - start < timeout:
        try:
            r = requests.get(url.replace("/mcp/", "/"), timeout=3)
            if r.status_code in (200, 404):
                print("✅ MCP Data Modeling đã sẵn sàng!")
                return True
        except Exception:
            pass
        time.sleep(3)
    print("⚠️ MCP Data Modeling chưa sẵn sàng sau 30s.")
    return False

# ================================================================
# 🧩 Proxy /mcp/ → forward sang MCP_CYPHER (8000)
# ================================================================
@app.post("/mcp/")
async def proxy_mcp(req: Request):
    body_bytes = await req.body()
    if not body_bytes:
        raise HTTPException(status_code=400, detail="Empty request body. Expected JSON payload.")
    
    try:
        body = json.loads(body_bytes.decode("utf-8"))
        print(f"✅ Parsed body method: {body.get('method', 'unknown')}")
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=400, detail=f"Invalid JSON: {str(e)}")

    target_url = "http://mcp_cypher:8000/mcp/"
    clean_headers = {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream"  # ✅ fix 406
    }

    try:
        print("🚀 Forwarding /mcp/ request → mcp_cypher:8000/mcp/ (mixed JSON/SSE ok).")
        resp = requests.post(target_url, json=body, headers=clean_headers, timeout=60)
        resp.raise_for_status()
        result = resp.json()
        print(f"📦 Đã nhận từ MCP_CYPHER:\n{json.dumps(result, ensure_ascii=False, indent=2)}")
        print("✅ Proxy thành công JSON response từ MCP_CYPHER.")
        return JSONResponse(content=result, status_code=200)
    except requests.exceptions.RequestException as e:
        print(f"❌ Proxy MCP_CYPHER lỗi: {e}")
        raise HTTPException(status_code=502, detail=f"Proxy error: {str(e)}")

# ================================================================
@app.on_event("startup")
async def startup_event():
    url = "http://mcp_data_modeling:8000/mcp/"
    wait_for_modeling_service(url)

    try:
        print("🔄 [Startup] Đang đồng bộ schema từ MCP Data Modeling...")
        schema = get_graph_schema()
        if schema:
            os.makedirs("data", exist_ok=True)
            with open("data/schema_cache.json", "w", encoding="utf-8") as f:
                json.dump(schema, f, indent=2, ensure_ascii=False)
            print(f"✅ [MCP_MODELING] Schema cached thành công ({len(schema)} labels).")
        else:
            print("⚠️ [MCP_MODELING] Không lấy được schema từ service.")
    except Exception as e:
        print(f"❌ [MCP_MODELING] Lỗi khi load schema: {e}")

# ================================================================
# 🌐 Visualization & Constraints Routes
# ================================================================
@app.get("/schema", response_class=HTMLResponse)
async def show_schema():
    try:
        schema = get_graph_schema()
        if not schema:
            return "<h3>⚠️ Không lấy được schema từ MCP Modeling</h3>"
        mermaid = get_mermaid(schema)
        return f"""
        <html>
          <head>
            <script src="https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.min.js"></script>
            <script>mermaid.initialize({{startOnLoad:true}});</script>
          </head>
          <body style="font-family:sans-serif;">
            <h2>🧩 Graph Schema Visualization</h2>
            <div class="mermaid">{mermaid}</div>
          </body>
        </html>
        """
    except Exception as e:
        return f"<h3>❌ Lỗi render schema: {e}</h3>"

@app.get("/constraints")
async def show_constraints():
    try:
        schema = get_graph_schema()
        if not schema:
            return {"error": "Không lấy được schema từ MCP Modeling"}
        constraints = get_constraints(schema)
        return {"queries": constraints}
    except Exception as e:
        return {"error": str(e)}

# ================================================================
# 🏁 Run server
# ================================================================
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
