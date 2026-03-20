"""
Multi-Stage RAG Pipeline
Combines RAG + FAISS + Neo4j Vector Index + Dynamic Cypher
Replaces hardcoded Cypher with intelligent query generation
"""
import json
import logging
from typing import Any, Dict, List, Optional, Tuple

from core.entity_extractor import (
    extract_entities,
    expand_location_variants,
    normalize_location_value,
)
from core.faiss_indexer import get_indexer
from core.rag_query_engine import get_rag_engine
from core.gemini_client import generate_text

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def _combine_address_text(legacy: Optional[str], new: Optional[str]) -> str:
    legacy_clean = (legacy or "").strip()
    new_clean = (new or "").strip()

    if legacy_clean and new_clean:
        if legacy_clean.lower() == new_clean.lower():
            return legacy_clean
        return f"{legacy_clean} | Đ/c mới: {new_clean}"

    return new_clean or legacy_clean


class MultiStagePipeline:
    """
    🚀 Multi-Stage RAG Pipeline
    
    Stage 1: Intent Analysis & Entity Extraction
    Stage 2: Vector Search (FAISS)
    Stage 3: Dynamic Cypher Generation
    Stage 4: Neo4j Execution
    Stage 5: Answer Synthesis
    """
    
    def __init__(self):
        self.indexer = get_indexer()
        self.rag_engine = get_rag_engine()
        logger.info("✅ Multi-Stage Pipeline initialized")
    
    def execute(
        self,
        question: str,
        context: Optional[Dict[str, Any]] = None,
        return_debug: bool = False
    ) -> Dict[str, Any]:
        """
        Execute full multi-stage pipeline
        
        Args:
            question: User question
            context: Optional context (memory, session, location hints)
            return_debug: Return debug information
        
        Returns:
            {
                "answer": str,
                "records": List[Dict],
                "mode": str,
                "pipeline_stages": Dict (if debug)
            }
        """
        context = context or {}
        pipeline_stages = {}
        
        try:
            # ============================================================
            # STAGE 1: Intent Analysis & Entity Extraction
            # ============================================================
            logger.info("🔍 [Stage 1] Intent Analysis & Entity Extraction")
            
            entities = extract_entities(question, use_llm=True)
            intent_type = entities.get("intent_type", "ask")
            main_entity = entities.get("main_entity")
            location = entities.get("location")
            
            # Merge with context location if available
            if not location and context.get("context_location"):
                ctx_loc = context["context_location"].get("province")
                location = normalize_location_value(ctx_loc)
                entities["location"] = location
            
            pipeline_stages["stage1_entities"] = entities
            logger.info(f"  ✓ Intent: {intent_type}, Entity: {main_entity}, Location: {location}")
            
            # ============================================================
            # SPECIAL HANDLERS: Distance & Nearby with coordinates
            # ============================================================
            logger.info(f"🔎 [Check] intent_type={intent_type}, main_entity={main_entity}")
            
            # Handle distance queries (từ A đến B bao xa?)
            if intent_type == "distance":
                logger.info("🗺️ [Special] Distance calculation requested")
                return self._handle_distance_query(question, entities, pipeline_stages, return_debug)
            
            # Handle nearby queries with specific location (gần Chợ Bến Thành có gì?)
            # 🔧 IMPROVED: Also check locations list if main_entity is None
            nearby_center = main_entity
            if not nearby_center and entities.get("locations"):
                nearby_center = entities["locations"][0]
                entities["main_entity"] = nearby_center
                logger.info(f"🔧 [Nearby] Using first location as center: {nearby_center}")
            
            if intent_type == "nearby" and nearby_center:
                logger.info(f"📍 [Special] Nearby search with coordinates for: {nearby_center}")
                return self._handle_nearby_with_coordinates(question, entities, pipeline_stages, return_debug)
            
            # 🔧 NEW: Handle nearby without specific location - search general nearby
            if intent_type == "nearby" and not nearby_center:
                logger.info("📍 [Special] Nearby search without specific center - using general search")
                # Fall through to FAISS search which will find relevant places
            
            # ============================================================
            # STAGE 2: Vector Search (FAISS)
            # ============================================================
            logger.info("🔍 [Stage 2] FAISS Vector Search")
            
            # Determine label filter based on intent
            label_filter = self._get_label_filter(intent_type, question)
            
            nodes = self.indexer.search(
                question,
                top_k=10,
                label_filter=label_filter
            )
            
            # Check if FAISS results are valid (not all zero scores)
            faiss_valid = nodes and any(score > 0.1 for _, score in nodes)
            
            pipeline_stages["stage2_nodes"] = {
                "count": len(nodes),
                "faiss_valid": faiss_valid,
                "top_3": [
                    {
                        "labels": n[0]["labels"],
                        "text": n[0]["searchable_text"][:100],
                        "score": n[1]
                    }
                    for n in nodes[:3]
                ] if nodes else []
            }
            
            logger.info(f"  ✓ Found {len(nodes)} relevant nodes (valid={faiss_valid})")
            
            if not nodes or not faiss_valid:
                # Fallback: query Neo4j directly without FAISS
                logger.info("⚠️ FAISS returned invalid results, falling back to direct Neo4j query")
                return self._fallback_direct_neo4j(question, entities, pipeline_stages, return_debug)
            
            # ============================================================
            # STAGE 3: Dynamic Cypher Generation
            # ============================================================
            logger.info("🔨 [Stage 3] Dynamic Cypher Generation")
            
            cypher, params = self._generate_cypher_with_context(
                question=question,
                entities=entities,
                nodes=nodes,
                context=context
            )
            
            pipeline_stages["stage3_cypher"] = {
                "query": cypher,
                "params": params
            }
            
            logger.info(f"  ✓ Generated Cypher ({len(cypher)} chars)")
            
            if not cypher:
                # Fallback to FAISS-only mode
                return self._fallback_faiss_only(question, nodes, pipeline_stages, return_debug)
            
            # ============================================================
            # STAGE 4: Neo4j Execution
            # ============================================================
            logger.info("⚡ [Stage 4] Neo4j Query Execution")
            
            records = self.rag_engine.execute_cypher(cypher, params)
            
            pipeline_stages["stage4_execution"] = {
                "records_count": len(records),
                "success": len(records) > 0
            }
            
            logger.info(f"  ✓ Retrieved {len(records)} records")
            
            if not records:
                # Fallback to FAISS-only mode
                return self._fallback_faiss_only(question, nodes, pipeline_stages, return_debug)
            
            # ============================================================
            # STAGE 5: Answer Synthesis
            # ============================================================
            logger.info("🧠 [Stage 5] Answer Synthesis")
            
            answer = self._synthesize_answer(
                question=question,
                records=records,
                nodes=nodes,
                entities=entities,
                context=context
            )
            
            pipeline_stages["stage5_synthesis"] = {
                "answer_length": len(answer),
                "method": "llm_synthesis"
            }
            
            logger.info(f"  ✓ Generated answer ({len(answer)} chars)")
            
            # ============================================================
            # Build Response
            # ============================================================
            result = {
                "answer": answer,
                "records": records,
                "mode": "multi_stage_rag",
                "intent": intent_type,
                "entities": entities
            }
            
            if return_debug:
                result["pipeline_stages"] = pipeline_stages
                result["cypher"] = cypher
                result["params"] = params
            
            return result
            
        except Exception as e:
            logger.error(f"❌ Pipeline error: {e}")
            import traceback
            traceback.print_exc()
            
            return {
                "answer": f"Xin lỗi, đã xảy ra lỗi khi xử lý câu hỏi: {str(e)}",
                "records": [],
                "mode": "error",
                "error": str(e),
                "pipeline_stages": pipeline_stages if return_debug else None
            }
    
    def _get_label_filter(self, intent_type: str, question: str) -> Optional[List[str]]:
        """Determine Neo4j label filter based on intent - return None to search all"""
        # Don't filter by label - let FAISS search all nodes
        # The semantic search will find relevant nodes regardless of label
        return None

    def _ensure_location_params(self, params: Dict[str, Any]) -> Dict[str, Any]:
        """Normalize location params and attach variant list for Cypher queries."""
        location = params.get("location")
        if location:
            normalized_location = normalize_location_value(location)
            params["location"] = normalized_location
            params["location_variants"] = expand_location_variants(normalized_location)
        else:
            params["location_variants"] = []
        return params

    def _location_with_clause(self) -> str:
        return (
            "WITH CASE\n"
            "    WHEN $location_variants IS NOT NULL AND size($location_variants) > 0 THEN $location_variants\n"
            "    WHEN $location IS NOT NULL THEN [$location]\n"
            "    ELSE []\n"
            "END AS locationList"
        )

    def _location_condition(self, alias: str) -> str:
        return (
            f"(size(locationList) = 0 OR ANY(loc IN locationList WHERE\n"
            f"        toLower({alias}.address) CONTAINS toLower(loc)\n"
            f"        OR toLower({alias}.address_new) CONTAINS toLower(loc)\n"
            f"        OR toLower({alias}.name) CONTAINS toLower(loc)\n"
            f"        OR EXISTS {{\n"
            f"            MATCH ({alias})-[:IN_PROVINCE]->(p:Province)\n"
            f"            WHERE toLower(p.name) CONTAINS toLower(loc)\n"
            f"        }}\n"
            f"    ))"
        )
    
    def _generate_cypher_with_context(
        self,
        question: str,
        entities: Dict,
        nodes: List[Tuple[Dict, float]],
        context: Dict
    ) -> Tuple[str, Dict]:
        """
        Generate Cypher with enhanced context
        """
        # Use RAG engine's generator
        cypher, params = self.rag_engine.generate_cypher(
            question,
            use_llm_refinement=False
        )
        
        # Enhance params with context
        if context.get("context_location"):
            ctx_loc = context["context_location"]
            if not params.get("location") and ctx_loc.get("province"):
                params["location"] = normalize_location_value(ctx_loc["province"])

        params = self._ensure_location_params(params)

        return cypher, params
    
    def _synthesize_answer(
        self,
        question: str,
        records: List[Dict],
        nodes: List[Tuple[Dict, float]],
        entities: Dict,
        context: Dict
    ) -> str:
        """
        Synthesize natural answer from records + context
        """
        # Prepare simplified records (only key fields)
        simplified_records = []
        for rec in records[:5]:
            simple = {}
            for key in [
                "name",
                "title",
                "description",
                "address",
                "address_new",
                "province",
                "category",
                "stars",
                "priceRange",
            ]:
                if key in rec and rec[key]:
                    simple[key] = str(rec[key])[:200]  # Truncate long values
            if simple:
                simplified_records.append(simple)
        
        records_text = json.dumps(simplified_records, ensure_ascii=False, indent=2)
        
        # Truncate to avoid too long prompt
        if len(records_text) > 1500:
            records_text = records_text[:1500] + "..."
        
        # Build concise prompt
        prompt = f"""Bạn là hướng dẫn viên du lịch Việt Nam.

Câu hỏi: {question}

Thông tin:
{records_text}

Trả lời tự nhiên, thân thiện, luôn dùng tiếng Việt có dấu và không đề cập database/kỹ thuật."""
        
        try:
            answer = generate_text(prompt, temperature=0.3, max_output_tokens=800)
            
            # Check if answer is valid (not raw JSON)
            if answer and not answer.strip().startswith("{"):
                return answer.strip()
            
            # Fallback to formatted records
            logger.warning("⚠️ LLM returned invalid response, using fallback")
            return self._format_records_fallback(records)
            
        except Exception as e:
            logger.error(f"⚠️ Answer synthesis failed: {e}")
            return self._format_records_fallback(records)
    
    def _format_records_fallback(self, records: List[Dict]) -> str:
        """Format records as simple text (fallback)"""
        if not records:
            return "Không tìm thấy thông tin phù hợp."
        
        lines = []
        for i, rec in enumerate(records[:10], 1):
            name = rec.get("name") or rec.get("title") or f"Kết quả {i}"
            desc = rec.get("description", "")
            address = _combine_address_text(rec.get("address"), rec.get("address_new"))
            province = rec.get("province", "")
            category = rec.get("category", "")
            
            line = f"{i}. **{name}**"
            if province:
                line += f" ({province})"
            if category:
                line += f" - {category}"
            if desc:
                line += f"\n   {desc[:250]}"
            if address:
                line += f"\n   📍 {address}"
            
            lines.append(line)
        
        return "\n\n".join(lines)
    
    def _fallback_direct_neo4j(
        self,
        question: str,
        entities: Dict,
        pipeline_stages: Dict,
        return_debug: bool
    ) -> Dict[str, Any]:
        """Fallback: query Neo4j directly when FAISS returns no results"""
        intent_type = entities.get("intent_type", "ask")
        location = entities.get("location")
        location_with_clause = self._location_with_clause()

        # Build direct Cypher based on intent
        if intent_type == "festival" or "lễ hội" in question.lower():
            cypher = f"""
{location_with_clause}
MATCH (f:Festival)
WHERE {self._location_condition('f')}
OPTIONAL MATCH (f)-[:IN_PROVINCE]->(p:Province)
RETURN f.name AS name, f.description AS description, f.month AS month, p.name AS province
LIMIT 10
"""
        elif intent_type == "recommend" or "khách sạn" in question.lower() or "hotel" in question.lower():
            cypher = f"""
{location_with_clause}
MATCH (h:Hotel)
WHERE {self._location_condition('h')}
OPTIONAL MATCH (h)-[:IN_PROVINCE]->(p:Province)
RETURN h.name AS name, h.stars AS stars, h.priceRange AS priceRange, h.address AS address, p.name AS province
ORDER BY h.stars DESC
LIMIT 10
"""
        elif "nhà hàng" in question.lower() or "quán ăn" in question.lower():
            cypher = f"""
{location_with_clause}
MATCH (r:Restaurant)
WHERE {self._location_condition('r')}
OPTIONAL MATCH (r)-[:IN_PROVINCE]->(p:Province)
RETURN r.name AS name, r.cuisine AS cuisine, r.address AS address, p.name AS province
LIMIT 10
"""
        else:
            cypher = f"""
{location_with_clause}
MATCH (d:Destination)
WHERE {self._location_condition('d')}
OPTIONAL MATCH (d)-[:IN_PROVINCE]->(p:Province)
RETURN d.name AS name, d.description AS description, d.address AS address, d.address_new AS address_new, d.category AS category, p.name AS province
LIMIT 10
"""

        params = self._ensure_location_params({"location": location})
        
        try:
            records = self.rag_engine.execute_cypher(cypher, params)
            
            if records:
                answer = self._format_records_fallback(records)
                return {
                    "answer": answer,
                    "records": records,
                    "mode": "direct_neo4j_fallback",
                    "entities": entities,
                    "pipeline_stages": pipeline_stages if return_debug else None
                }
        except Exception as e:
            logger.error(f"Direct Neo4j fallback failed: {e}")
        
        # Final fallback
        return self._handle_no_results(question, entities, pipeline_stages, return_debug)
    
    def _handle_no_results(
        self,
        question: str,
        entities: Dict,
        pipeline_stages: Dict,
        return_debug: bool
    ) -> Dict[str, Any]:
        """Handle case when no nodes found"""
        logger.warning("⚠️ No nodes found in FAISS search")
        
        answer = self._generate_no_results_message(question, entities)
        
        result = {
            "answer": answer,
            "records": [],
            "mode": "no_results",
            "entities": entities
        }
        
        if return_debug:
            result["pipeline_stages"] = pipeline_stages
        
        return result
    
    def _fallback_faiss_only(
        self,
        question: str,
        nodes: List[Tuple[Dict, float]],
        pipeline_stages: Dict,
        return_debug: bool
    ) -> Dict[str, Any]:
        """Fallback to FAISS-only mode (no Cypher execution)"""
        logger.info("⚠️ Falling back to FAISS-only mode")
        
        # Create records from nodes
        records = []
        for node, score in nodes[:10]:
            props = node["props"].copy()
            props["_score"] = score
            props["_labels"] = node["labels"]
            records.append(props)
        
        # Generate answer from nodes
        answer = self._generate_answer_from_nodes(question, nodes)
        
        result = {
            "answer": answer,
            "records": records,
            "mode": "faiss_fallback"
        }
        
        if return_debug:
            pipeline_stages["fallback"] = "faiss_only"
            result["pipeline_stages"] = pipeline_stages
        
        return result
    
    def _generate_answer_from_nodes(
        self,
        question: str,
        nodes: List[Tuple[Dict, float]]
    ) -> str:
        """Generate answer from FAISS nodes only"""
        nodes_text = "\n\n".join([
            f"**{' / '.join(n[0]['labels'])}**: {n[0]['searchable_text']}"
            for n in nodes[:5]
        ])
        
        prompt = f"""
Bạn là hướng dẫn viên du lịch Việt Nam.

Câu hỏi: "{question}"

Thông tin tìm được:
{nodes_text}

Hãy trả lời dựa trên thông tin trên một cách tự nhiên, thân thiện.
Nếu thông tin chưa đủ, hãy nói rõ và gợi ý cách hỏi cụ thể hơn.
Luôn trả lời bằng tiếng Việt có dấu và không đề cập kỹ thuật/database.
""".strip()
        
        try:
            answer = generate_text(prompt, temperature=0.3, max_output_tokens=600)
            return answer.strip() if answer else nodes_text
        except Exception as e:
            logger.error(f"⚠️ Node answer generation failed: {e}")
            return nodes_text
    
    def _generate_no_results_message(self, question: str, entities: Dict) -> str:
        """Generate helpful message when no results found"""
        location = entities.get("location")
        main_entity = entities.get("main_entity")
        
        if main_entity:
            return f"""
Xin lỗi, tôi không tìm thấy thông tin về "{main_entity}" trong cơ sở dữ liệu.

Gợi ý:
- Kiểm tra lại tên địa điểm (có thể viết khác đi)
- Hỏi về địa điểm nổi tiếng hơn trong khu vực
- Thử hỏi: "Địa điểm du lịch ở {location or 'Việt Nam'}"
""".strip()
        
        return f"""
Xin lỗi, tôi chưa tìm thấy thông tin phù hợp với câu hỏi của bạn.

Bạn có thể hỏi tôi về:
- Địa điểm du lịch: "Nhà Thờ Đức Bà ở đâu?"
- Lễ hội: "Lễ hội tháng 3 ở TP.HCM"
- Hoạt động: "Hoạt động vui chơi ở Đà Nẵng"
- Khách sạn/Nhà hàng: "Gợi ý khách sạn 5 sao ở Hà Nội"
- Khoảng cách: "Từ Chợ Bến Thành đến Nhà Thờ Đức Bà bao xa?"
- Địa điểm gần: "Gần Hồ Hoàn Kiếm có gì?"
""".strip()
    
    def _handle_distance_query(
        self,
        question: str,
        entities: Dict,
        pipeline_stages: Dict,
        return_debug: bool
    ) -> Dict[str, Any]:
        """
        Handle distance calculation between 2 locations
        Uses OSRM API for road distance
        """
        from routes.chat_tools import handle_distance
        
        logger.info("🗺️ Executing distance calculation...")
        
        try:
            result = handle_distance(question)
            
            pipeline_stages["special_handler"] = "distance"
            pipeline_stages["distance_result"] = {
                "origin": result.get("origin", {}).get("name"),
                "destination": result.get("destination", {}).get("name"),
                "route_info": result.get("route_info")
            }
            
            response = {
                "answer": result.get("answer", "Không thể tính khoảng cách."),
                "records": [],
                "mode": "distance_calculation",
                "intent": "distance",
                "entities": entities,
                "distance_data": {
                    "origin": result.get("origin"),
                    "destination": result.get("destination"),
                    "route_info": result.get("route_info")
                }
            }
            
            if return_debug:
                response["pipeline_stages"] = pipeline_stages
            
            return response
            
        except Exception as e:
            logger.error(f"❌ Distance calculation failed: {e}")
            return {
                "answer": f"Xin lỗi, không thể tính khoảng cách: {str(e)}",
                "records": [],
                "mode": "error",
                "entities": entities
            }
    
    def _handle_nearby_with_coordinates(
        self,
        question: str,
        entities: Dict,
        pipeline_stages: Dict,
        return_debug: bool
    ) -> Dict[str, Any]:
        """
        Handle nearby search using coordinates
        Returns places within radius with actual distances
        """
        from routes.chat_tools import handle_nearby
        
        logger.info("📍 Executing nearby search with coordinates...")
        
        try:
            result = handle_nearby(question)
            
            # Check if it's a clarify response
            if result.get("mode") == "clarify":
                return {
                    "answer": result.get("answer"),
                    "records": [],
                    "mode": "clarify",
                    "entities": entities
                }
            
            pipeline_stages["special_handler"] = "nearby_coordinates"
            pipeline_stages["nearby_result"] = {
                "center": result.get("center", {}).get("name"),
                "max_distance_km": result.get("max_distance_km"),
                "total_found": result.get("total_found", 0),
                "search_types": result.get("search_types", [])
            }
            
            # Build records from results
            records = []
            results_data = result.get("results", {})
            for category, items in results_data.items():
                for item in items:
                    item["_category"] = category
                    records.append(item)
            
            response = {
                "answer": result.get("answer", "Không tìm thấy địa điểm gần."),
                "records": records,
                "mode": "nearby_coordinates",
                "intent": "nearby",
                "entities": entities,
                "nearby_data": {
                    "center": result.get("center"),
                    "max_distance_km": result.get("max_distance_km"),
                    "results": results_data,
                    "total_found": result.get("total_found", 0)
                }
            }
            
            if return_debug:
                response["pipeline_stages"] = pipeline_stages
            
            return response
            
        except Exception as e:
            logger.error(f"❌ Nearby search failed: {e}")
            import traceback
            traceback.print_exc()
            
            # Fallback to regular pipeline
            return {
                "answer": f"Xin lỗi, không thể tìm địa điểm gần: {str(e)}",
                "records": [],
                "mode": "error",
                "entities": entities
            }


# Global pipeline instance
_pipeline: Optional[MultiStagePipeline] = None


def get_pipeline() -> MultiStagePipeline:
    """Get or create global pipeline instance"""
    global _pipeline
    if _pipeline is None:
        _pipeline = MultiStagePipeline()
    return _pipeline


if __name__ == "__main__":
    # Test pipeline
    pipeline = MultiStagePipeline()
    
    test_cases = [
        "Nhà Thờ Đức Bà ở đâu?",
        "Có gì gần Nhà Thờ Đức Bà?",
        "Lễ hội tháng 3 ở TP.HCM",
        "Hoạt động vui chơi ở Đà Nẵng",
        "Gợi ý khách sạn 5 sao ở Hà Nội"
    ]
    
    for question in test_cases:
        print(f"\n{'='*80}")
        print(f"Q: {question}")
        print(f"{'='*80}")
        
        result = pipeline.execute(question, return_debug=True)
        
        print(f"\n📝 Answer:\n{result['answer']}")
        print(f"\n📊 Mode: {result['mode']}")
        print(f"📦 Records: {len(result.get('records', []))}")
        
        if result.get("pipeline_stages"):
            print(f"\n🔧 Pipeline Stages:")
            for stage, data in result["pipeline_stages"].items():
                print(f"  {stage}: {data}")
