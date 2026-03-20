from fastapi import FastAPI
from pydantic import BaseModel
from neo4j import GraphDatabase
import os
from dotenv import load_dotenv
import traceback

from core.gemini_client import generate_text

# =============================
# Load biến môi trường
# =============================
load_dotenv()

uri = os.getenv("NEO4J_URI")
user = os.getenv("NEO4J_USERNAME") or os.getenv("NEO4J_USER")
password = os.getenv("NEO4J_PASSWORD") or os.getenv("NEO4J_PASS")

print("🔗 NEO4J_URI:", uri)
print("👤 USER:", user)
print("🔑 PASS:", "***" if password else None)

# =============================
# Bộ nhớ Cypher theo user
# =============================
sessions = {}


def build_cypher_prompt(question: str, user_id: str) -> str:
    history = sessions.get(user_id, [])
    history_block = "\n".join(history[-5:]) if history else "(chưa có)"
    return f"""
{SYSTEM_PROMPT}

Lịch sử câu hỏi gần đây:
{history_block}

Câu hỏi mới: "{question}"

👉 Chỉ trả về một câu lệnh Cypher hợp lệ duy nhất.
""".strip()


def remember_query(user_id: str, question: str, cypher: str) -> None:
    sessions.setdefault(user_id, []).append(f"Q: {question}\nCypher: {cypher}")

# Schema context (học 1 lần)
SYSTEM_PROMPT = SYSTEM_PROMPT = """
Bạn là chuyên gia Cypher Query cho cơ sở dữ liệu du lịch Việt Nam (Neo4j).

Dưới đây là cấu trúc chi tiết của database:

Label: Country(countryId, name, isoCode)
Label: Region(regionId, name, description)
Label: Province(provinceId, name, population, areaKm2, type)
Label: Destination(destinationId, name, category, description, latitude, longitude)
Label: Hotel(hotelId, name, stars, priceRange, address, latitude, longitude)
Label: Restaurant(restaurantId, name, cuisine, averagePrice, address)
Label: Transport(transportId, type, company, priceRange)
Label: Activity(activityId, name, description, destinationId)
Label: Festival(festivalId, name, month, description)
Label: provinces_new(new_province_id, old_province_id, population, area_km2, center)

Relationships:
- (Destination)-[:IN_PROVINCE]->(Province)
- (Hotel)-[:IN_PROVINCE]->(Province)
- (Hotel)-[:IN_DESTINATION]->(Destination)
- (Province)-[:IN_REGION]->(Region)
- (Region)-[:IN_COUNTRY]->(Country)
- (Restaurant)-[:IN_PROVINCE]->(Province)
- (Restaurant)-[:IN_DESTINATION]->(Destination)
- (Transport)-[:IN_PROVINCE]->(Province)
- (Festival)-[:IN_PROVINCE]->(Province)
- (Festival)-[:IN_DESTINATION]->(Destination)
- (Activity)-[:IN_DESTINATION]->(Destination)
- (provinces_new)-[:FORMED_FROM]->(Province)

👉 Nhiệm vụ: Viết DUY NHẤT 1 câu lệnh Cypher chính xác theo schema trên. Không giải thích thêm, không markdown.
"""

# =============================
# Khởi tạo FastAPI
# =============================
app = FastAPI(title="Vietnam Tourism Chatbot MCP Server (LLaMA4 + Neo4j + Multi-user)")

# ==== Model request ====
class QueryRequest(BaseModel):
    cypher: str

class AskRequest(BaseModel):
    user_id: str
    question: str

# =============================
# Endpoint 1: Chạy Cypher thủ công
# =============================
@app.post("/run-query")
def run_query(req: QueryRequest):
    driver = None
    try:
        driver = GraphDatabase.driver(uri, auth=(user, password))
        with driver.session(database="neo4j") as session:
            result = session.run(req.cypher)
            records = [r.data() for r in result]
            return {"status": "✅ OK", "records": records}
    except Exception as e:
        error_detail = traceback.format_exc()
        print("❌ Lỗi chi tiết:\n", error_detail)
        return {"status": "❌ Lỗi", "error": str(e), "trace": error_detail}
    finally:
        if driver:
            driver.close()

# =============================
# Endpoint 2: Sinh query bằng LLaMA4
# =============================
@app.post("/ask")
def ask_gemini(req: AskRequest):
    driver = None
    try:
        prompt = build_cypher_prompt(req.question, req.user_id)
        cypher_query = generate_text(prompt, temperature=0.1, max_output_tokens=512).strip()
        if not cypher_query:
            raise ValueError("Không tạo được câu lệnh Cypher")
        remember_query(req.user_id, req.question, cypher_query)
        print(f"🧠 [{req.user_id}] LLaMA4 sinh query:\n{cypher_query}")

        driver = GraphDatabase.driver(uri, auth=(user, password))
        with driver.session(database="neo4j") as session:
            result = session.run(cypher_query)
            records = [r.data() for r in result]

        return {
            "user_id": req.user_id,
            "question": req.question,
            "cypher": cypher_query,
            "records": records
        }

    except Exception as e:
        error_detail = traceback.format_exc()
        print("❌ Lỗi chi tiết:\n", error_detail)
        return {"error": str(e), "trace": error_detail}
    finally:
        if driver:
            driver.close()

# =============================
# Endpoint 3: Chat AI trả lời tự nhiên
# =============================
@app.post("/chat")
def chat_tourism(req: AskRequest):
    driver = None
    try:
        prompt = build_cypher_prompt(req.question, req.user_id)
        cypher_query = generate_text(prompt, temperature=0.1, max_output_tokens=512).strip()
        if not cypher_query:
            raise ValueError("Không tạo được câu lệnh Cypher")
        remember_query(req.user_id, req.question, cypher_query)
        print(f"🧠 [{req.user_id}] LLaMA4 sinh query:\n{cypher_query}")

        # B3: Truy vấn Neo4j
        driver = GraphDatabase.driver(uri, auth=(user, password))
        with driver.session(database="neo4j") as session:
            result = session.run(cypher_query)
            records = [r.data() for r in result]
        if not records:
            return {
                "user_id": req.user_id,
                "question": req.question,
                "cypher": cypher_query,
                "records": [],
                "answer": "Xin lỗi, hiện chưa có dữ liệu về câu hỏi này trong cơ sở dữ liệu du lịch Việt Nam."
            }
        # B4: Tạo câu trả lời tiếng Việt tự nhiên
        summary_prompt = f"""
        Dữ liệu từ Neo4j:
        {records}

        Câu hỏi người dùng: "{req.question}"

        Hãy viết câu trả lời ngắn gọn, tự nhiên, bằng tiếng Việt,
        giống như hướng dẫn viên du lịch đang trả lời khách.
        Không hiển thị mã Cypher, không nói về cơ sở dữ liệu.
        """
        summary = generate_text(summary_prompt, temperature=0.3, max_output_tokens=512).strip()

        # B5: Trả về kết quả hoàn chỉnh
        return {
            "user_id": req.user_id,
            "question": req.question,
            "cypher": cypher_query,
            "records": records,
            "answer": summary
        }

    except Exception as e:
        error_detail = traceback.format_exc()
        print("❌ Lỗi chi tiết:\n", error_detail)
        return {"error": str(e), "trace": error_detail}
    finally:
        if driver:
            driver.close()

# =============================
# Auto chạy server
# =============================
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server:app", host="0.0.0.0", port=8000, reload=True)
