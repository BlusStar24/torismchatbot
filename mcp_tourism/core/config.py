import os
from dotenv import load_dotenv

load_dotenv()

class Settings:
    NEO4J_URI = os.getenv("NEO4J_URI")
    NEO4J_USER = os.getenv("NEO4J_USERNAME") or os.getenv("NEO4J_USER")
    NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD") or os.getenv("NEO4J_PASS")
    GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
    LLAMA4_ASK_URL = os.getenv(
        "LLAMA4_ASK_URL", "https://llama4.xuancuong.workers.dev/ask"
    )
    LLAMA4_EMBED_URL = os.getenv(
        "LLAMA4_EMBED_URL", "https://red-cell-64d3.xuancuong.workers.dev/"
    )

    MCP_CYPHER_URL = os.getenv("MCP_CYPHER_URL", "http://mcp_cypher:8000/api/mcp/")
    MCP_MODELING_URL = os.getenv("MCP_MODELING_URL", "http://mcp_data_modeling:8000/mcp/")

    DATABASE_URL: str = "sqlite:///data/memori.db"
    
    # RAG settings
    USE_MULTI_STAGE_RAG = os.getenv("USE_MULTI_STAGE_RAG", "true").lower() == "true"
    FAISS_INDEX_PATH = os.getenv("FAISS_INDEX_PATH", "data/faiss_nodes.index")
    FAISS_METADATA_PATH = os.getenv("FAISS_METADATA_PATH", "data/faiss_metadata.pkl")
    NEO4J_DATA_PATH = os.getenv("NEO4J_DATA_PATH", "neo4j_query_table_data_2025-12-5.json")

settings = Settings()
