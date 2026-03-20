"""
Dynamic Cypher Query Generator
Generates Cypher queries based on FAISS search results and user intent
"""
import re
from typing import Dict, List, Optional, Tuple
from core.faiss_indexer import get_indexer
from core.entity_extractor import extract_entities, expand_location_variants
from core.gemini_client import generate_text


class DynamicCypherGenerator:
    """Sinh Cypher query động dựa trên FAISS search results và entity extraction"""
    
    def __init__(self):
        self.indexer = get_indexer()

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
    
    def _build_cypher_from_nodes(self, nodes: List[Tuple[Dict, float]], entities: Dict, question: str) -> str:
        """Xây dựng Cypher query từ nodes tìm được"""
        if not nodes:
            return ""
        
        top_node = nodes[0][0]
        labels = top_node.get("labels", [])
        main_entity = self._clean_entity_value(entities.get("main_entity"), entities)
        intent_type = entities.get("intent_type", "ask")
        primary_label = self._resolve_primary_label(labels, entities, question)
        
        if intent_type == "ask" and main_entity:
            return f"""
MATCH (n:{primary_label})
WHERE toLower(n.name) CONTAINS toLower($entity)
   OR toLower($entity) CONTAINS toLower(n.name)
OPTIONAL MATCH (n)-[:IN_PROVINCE]->(p:Province)
OPTIONAL MATCH (n)-[:IN_REGION]->(r:Region)
RETURN n.name AS name, n.description AS description, n.address AS address,
       n.address_new AS address_new,
       n.category AS category, n.latitude AS latitude, n.longitude AS longitude,
       p.name AS province, r.name AS region
LIMIT 5
""".strip()
        
        elif intent_type == "nearby" and main_entity:
            return f"""
MATCH (center:{primary_label})
WHERE toLower(center.name) CONTAINS toLower($entity)
   OR toLower($entity) CONTAINS toLower(center.name)
WITH center
MATCH (nearby:Destination)
WHERE nearby <> center AND nearby.latitude IS NOT NULL AND nearby.longitude IS NOT NULL
  AND center.latitude IS NOT NULL AND center.longitude IS NOT NULL
WITH center, nearby,
     point.distance(
       point({{latitude: center.latitude, longitude: center.longitude}}),
       point({{latitude: nearby.latitude, longitude: nearby.longitude}})
     ) AS dist
WHERE dist < 5000
OPTIONAL MATCH (nearby)-[:IN_PROVINCE]->(p:Province)
RETURN nearby.name AS name, nearby.description AS description, nearby.address AS address,
       nearby.address_new AS address_new,
       nearby.category AS category, p.name AS province, round(dist) AS distance_meters
ORDER BY dist LIMIT 10
""".strip()

        elif intent_type == "festival":
            return f"""
{self._location_with_clause()}
MATCH (f:Festival)
WHERE ($month IS NULL OR f.month CONTAINS toString($month))
  AND {self._location_condition('f')}
OPTIONAL MATCH (f)-[:IN_PROVINCE]->(p:Province)
RETURN f.name AS name, f.description AS description, f.month AS month, p.name AS province
LIMIT 10
""".strip()
        
        elif intent_type == "activity":
            # Tìm cả Activity và Destination vì có thể không có Activity riêng
            return f"""
{self._location_with_clause()}
MATCH (n)
WHERE (n:Activity OR n:Destination OR n:Hotel)
  AND {self._location_condition('n')}
OPTIONAL MATCH (n)-[:IN_PROVINCE]->(p:Province)
RETURN n.name AS name, n.description AS description, n.category AS category,
       n.address AS address, n.address_new AS address_new, labels(n)[0] AS type, p.name AS province
LIMIT 10
""".strip()
        
        elif intent_type == "recommend":
            if "Hotel" in labels or "hotel" in question.lower() or "khách sạn" in question.lower():
                return f"""
{self._location_with_clause()}
MATCH (h:Hotel)
WHERE {self._location_condition('h')}
OPTIONAL MATCH (h)-[:IN_PROVINCE]->(p:Province)
OPTIONAL MATCH (h)-[:IN_DESTINATION]->(d:Destination)
RETURN h.name AS name, h.stars AS stars, h.priceRange AS priceRange, h.address AS address,
       p.name AS province, d.name AS destination
ORDER BY h.stars DESC LIMIT 10
""".strip()
            
            elif "Restaurant" in labels or "nhà hàng" in question.lower() or "quán ăn" in question.lower():
                return f"""
{self._location_with_clause()}
MATCH (r:Restaurant)
WHERE {self._location_condition('r')}
OPTIONAL MATCH (r)-[:IN_PROVINCE]->(p:Province)
OPTIONAL MATCH (r)-[:IN_DESTINATION]->(d:Destination)
RETURN r.name AS name, r.cuisine AS cuisine, r.averagePrice AS averagePrice, r.address AS address,
       p.name AS province, d.name AS destination
LIMIT 10
""".strip()
        
        # Default: search destinations by location
        return f"""
{self._location_with_clause()}
MATCH (d:Destination)
WHERE {self._location_condition('d')}
OPTIONAL MATCH (d)-[:IN_PROVINCE]->(p:Province)
OPTIONAL MATCH (d)-[:IN_REGION]->(r:Region)
RETURN d.name AS name, d.description AS description, d.address AS address,
       d.address_new AS address_new, d.category AS category, p.name AS province, r.name AS region
LIMIT 10
""".strip()
    
    def _build_query_params(self, entities: Dict) -> Dict:
        """Xây dựng parameters cho Cypher query"""
        location_value = entities.get("location")
        if not location_value:
            simple = entities.get("_simple") or {}
            location_value = simple.get("province")

        cleaned_entity = self._clean_entity_value(entities.get("main_entity"), entities)

        return {
            "entity": cleaned_entity,
            "location": location_value,
            "location_variants": expand_location_variants(location_value),
            "month": entities.get("month"),
            "region": entities.get("region")
        }
    
    def generate(self, question: str, use_llm_refinement: bool = False) -> Tuple[str, Dict]:
        """Generate Cypher query động"""
        entities = extract_entities(question, use_llm=True)
        print(f"🔍 Extracted entities: {entities}")
        
        nodes = self.indexer.search(question, top_k=5)
        print(f"📊 Found {len(nodes)} relevant nodes")
        
        if nodes:
            for node, score in nodes[:3]:
                print(f"  - {node['labels']}: {node['searchable_text'][:80]}... (score: {score:.3f})")
        
        cypher = self._build_cypher_from_nodes(nodes, entities, question)
        params = self._build_query_params(entities)
        
        if use_llm_refinement and cypher:
            cypher = self._refine_with_llm(question, cypher, nodes, entities)
        
        return cypher, params
    
    def _refine_with_llm(self, question: str, cypher: str, nodes: List[Tuple[Dict, float]], entities: Dict) -> str:
        """Sử dụng LLM để tinh chỉnh Cypher query"""
        node_context = "\n".join([f"- {n[0]['labels']}: {n[0]['searchable_text'][:100]}" for n in nodes[:3]])
        
        prompt = f"""Kiểm tra và tối ưu Cypher query:
Câu hỏi: "{question}"
Entities: {entities}
Nodes: {node_context}
Cypher: {cypher}
Chỉ trả về Cypher đã tối ưu."""
        
        try:
            refined = generate_text(prompt, temperature=0.1, max_output_tokens=512)
            if refined and "MATCH" in refined:
                refined = refined.strip()
                if refined.startswith("```"):
                    lines = refined.split("\n")
                    refined = "\n".join([l for l in lines if not l.startswith("```")])
                return refined.strip()
        except Exception as e:
            print(f"⚠️ LLM refinement failed: {e}")
        return cypher

    def _resolve_primary_label(self, labels: List[str], entities: Dict, question: str) -> str:
        """Determine which label should be used for entity lookups."""
        intent_type = (entities.get("intent_type") or "ask").lower()
        entity_type = (entities.get("entity_type") or "").lower()
        question_lower = question.lower()

        # Prioritize detected entity type when available
        type_map = {
            "destination": "Destination",
            "hotel": "Hotel",
            "restaurant": "Restaurant",
            "festival": "Festival",
            "activity": "Activity"
        }

        if entity_type in type_map:
            return type_map[entity_type]

        if intent_type in {"ask", "nearby"}:
            return "Destination"

        if "khách sạn" in question_lower or "hotel" in question_lower:
            return "Hotel"
        if "nhà hàng" in question_lower or "restaurant" in question_lower or "quán ăn" in question_lower:
            return "Restaurant"

        if labels:
            return labels[0]

        # Fallback
        if intent_type == "activity":
            return "Activity"
        return "Destination"

    def _clean_entity_value(self, value: Optional[str], entities: Dict) -> Optional[str]:
        """Normalize entity text by removing duplicated location suffixes."""
        simple = entities.get("_simple") or {}
        base_value = value or simple.get("destination")
        if not base_value:
            return None

        cleaned = base_value
        location_candidates: List[str] = []
        if entities.get("location"):
            location_candidates.append(str(entities["location"]))
        if simple.get("province"):
            location_candidates.append(str(simple.get("province")))

        for loc in location_candidates:
            if not loc:
                continue
            pattern = re.compile(r"\b" + re.escape(loc) + r"\b", flags=re.IGNORECASE)
            cleaned = pattern.sub("", cleaned)

        cleaned = re.sub(r"\s{2,}", " ", cleaned).strip(" ,-|\t")
        return cleaned or base_value.strip()


_generator: Optional[DynamicCypherGenerator] = None

def get_generator() -> DynamicCypherGenerator:
    """Get or create global Cypher generator"""
    global _generator
    if _generator is None:
        _generator = DynamicCypherGenerator()
    return _generator
