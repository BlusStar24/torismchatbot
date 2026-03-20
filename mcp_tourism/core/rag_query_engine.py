"""
RAG Query Engine
Combines FAISS search + Dynamic Cypher + Neo4j execution
"""
import json
from typing import Any, Dict, List, Optional, Tuple

from core.config import settings
from core.dynamic_cypher_generator import get_generator
from core.faiss_indexer import get_indexer
from core.gemini_client import generate_text


class RAGQueryEngine:
    """
    Engine chính cho RAG-based query:
    1. FAISS semantic search → tìm nodes liên quan
    2. Dynamic Cypher generation → sinh query từ context
    3. Neo4j execution → lấy data thực
    4. LLM summarization → tạo câu trả lời tự nhiên
    """
    
    def __init__(self):
        self.indexer = get_indexer()
        self.generator = get_generator()
        self.use_mcp = False
        self.mcp_url = None
        self._init_neo4j()
    
    def _init_neo4j(self):
        """Initialize Neo4j connection via MCP Cypher"""
        try:
            self.use_mcp = True
            self.mcp_url = settings.MCP_CYPHER_URL
            print(f"✅ Using MCP Cypher service: {self.mcp_url}")
        except Exception as e:
            print(f"⚠️ MCP Cypher setup failed: {e}")
            self.use_mcp = False
    
    def search_nodes(self, question: str, top_k: int = 10, label_filter: Optional[List[str]] = None) -> List[Tuple[Dict, float]]:
        """Tìm kiếm nodes liên quan qua FAISS"""
        return self.indexer.search(question, top_k=top_k, label_filter=label_filter)
    
    def generate_cypher(self, question: str, use_llm_refinement: bool = False) -> Tuple[str, Dict]:
        """Sinh Cypher query động"""
        return self.generator.generate(question, use_llm_refinement=use_llm_refinement)

    def execute_cypher(self, cypher: str, params: Dict) -> List[Dict[str, Any]]:
        """Thực thi Cypher query qua MCP Cypher service"""
        if not self.use_mcp:
            raise RuntimeError("MCP Cypher service not initialized")
        
        try:
            import requests
            
            headers = {
                "Content-Type": "application/json",
                "Accept": "application/json, text/event-stream"
            }
            
            response = requests.post(
                self.mcp_url,
                json={
                    "jsonrpc": "2.0",
                    "id": 1,
                    "method": "tools/call",
                    "params": {
                        "name": "read_neo4j_cypher",
                        "arguments": {"query": cypher, "params": params}
                    }
                },
                headers=headers,
                timeout=30
            )
            
            response.raise_for_status()
            result = response.json()
            
            if result.get("result", {}).get("isError"):
                error_content = result["result"].get("content", [])
                if error_content:
                    print(f"❌ Neo4j Error: {error_content[0].get('text', 'Unknown')[:200]}")
                return []
            
            if "result" in result and "content" in result["result"]:
                content = result["result"]["content"]
                if isinstance(content, list) and len(content) > 0:
                    text = content[0].get("text", "")
                    if text:
                        try:
                            parsed = json.loads(text)
                            if isinstance(parsed, list) and len(parsed) > 0:
                                first = parsed[0]
                                if isinstance(first, dict) and "content" in first:
                                    inner_content = first.get("content", [])
                                    if inner_content and isinstance(inner_content, list):
                                        inner_text = inner_content[0].get("text", "")
                                        if inner_text:
                                            records = json.loads(inner_text)
                                            return records if isinstance(records, list) else []
                                else:
                                    return parsed
                            return parsed if isinstance(parsed, list) else []
                        except json.JSONDecodeError as e:
                            print(f"⚠️ JSON parse error: {e}")
                            return []
            return []
            
        except Exception as e:
            print(f"❌ MCP Cypher execution error: {e}")
            raise
    
    def query(self, question: str, use_llm_refinement: bool = False, return_debug: bool = False) -> Dict[str, Any]:
        """Main RAG query pipeline"""
        try:
            print(f"🔍 [RAG] Searching nodes for: {question}")
            nodes = self.search_nodes(question, top_k=10)
            
            if not nodes:
                return {"answer": "Xin lỗi, tôi không tìm thấy thông tin liên quan.", "records": []}
            
            print(f"📊 [RAG] Found {len(nodes)} relevant nodes")
            
            cypher, params = self.generate_cypher(question, use_llm_refinement=use_llm_refinement)
            
            if not cypher:
                return self._fallback_from_nodes(question, nodes, return_debug)
            
            records = self.execute_cypher(cypher, params)
            
            if not records:
                return self._fallback_from_nodes(question, nodes, return_debug)
            
            answer = self._generate_answer(question, records, nodes)
            
            result = {"answer": answer, "records": records}
            if return_debug:
                result.update({"cypher": cypher, "params": params})
            return result
            
        except Exception as e:
            print(f"❌ [RAG] Query error: {e}")
            return {"answer": f"Xin lỗi, đã xảy ra lỗi: {str(e)}", "records": [], "error": str(e)}
    
    def _fallback_from_nodes(self, question: str, nodes: List[Tuple[Dict, float]], return_debug: bool) -> Dict[str, Any]:
        """Fallback: tạo câu trả lời từ FAISS nodes"""
        top_nodes = nodes[:5]
        records = [{"_score": score, "_labels": node["labels"], **node["props"]} for node, score in top_nodes]
        answer = self._generate_answer_from_nodes(question, top_nodes)
        return {"answer": answer, "records": records, "mode": "faiss_fallback"}
    
    def _generate_answer(self, question: str, records: List[Dict], nodes: List[Tuple[Dict, float]]) -> str:
        """Sinh câu trả lời tự nhiên từ Neo4j records"""
        simplified = [{k: str(v)[:200] for k, v in rec.items() if k in ["name", "title", "description", "address", "province", "category"] and v} for rec in records[:5]]
        records_text = json.dumps(simplified, ensure_ascii=False, indent=2)[:1500]
        
        prompt = f"""Bạn là hướng dẫn viên du lịch Việt Nam.
Câu hỏi: {question}
Thông tin:
{records_text}
Trả lời tự nhiên, thân thiện và luôn dùng tiếng Việt có dấu."""
        
        try:
            answer = generate_text(prompt, temperature=0.3, max_output_tokens=800)
            if answer and not answer.strip().startswith("{"):
                return answer.strip()
        except Exception as e:
            print(f"⚠️ Answer generation failed: {e}")
        return self._format_records_simple(records)
    
    def _generate_answer_from_nodes(self, question: str, nodes: List[Tuple[Dict, float]]) -> str:
        """Sinh câu trả lời từ FAISS nodes (fallback)"""
        nodes_text = "\n".join([f"- {n[0]['labels'][0]}: {n[0]['searchable_text'][:100]}" for n in nodes[:5]])
        prompt = (
            f"Câu hỏi: \"{question}\"\nThông tin:\n{nodes_text}\n"
            "Trả lời tự nhiên và luôn dùng tiếng Việt có dấu."
        )
        try:
            answer = generate_text(prompt, temperature=0.3, max_output_tokens=600)
            return answer.strip() if answer else nodes_text
        except:
            return nodes_text
    
    def _format_records_simple(self, records: List[Dict]) -> str:
        """Format records thành text đơn giản"""
        if not records:
            return "Không tìm thấy thông tin."
        lines = []
        for i, rec in enumerate(records[:10], 1):
            name = rec.get("name") or rec.get("title") or f"Kết quả {i}"
            desc = rec.get("description", "")[:200]
            lines.append(f"{i}. **{name}**\n   {desc}" if desc else f"{i}. **{name}**")
        return "\n\n".join(lines)


_engine: Optional[RAGQueryEngine] = None

def get_rag_engine() -> RAGQueryEngine:
    """Get or create global RAG engine"""
    global _engine
    if _engine is None:
        _engine = RAGQueryEngine()
    return _engine
