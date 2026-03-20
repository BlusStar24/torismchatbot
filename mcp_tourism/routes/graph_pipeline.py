from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Any, Callable, Dict, Optional

from core.gemini_client import generate_text
from core.node_resolver import ResolvedNode, rag_text_for, resolve_node
from core.neo4j_client import run_cypher
from core.entity_extractor import extract_entities, build_cypher_query


@dataclass
class GraphIntent:
    template_id: str
    entity_text: str
    label_hint: Optional[str]
    reason: str


@dataclass
class GraphTemplate:
    key: str
    query: str
    build_params: Callable[[ResolvedNode, Dict[str, Any]], Dict[str, Any]]

    def render(self, node: ResolvedNode, parsed: Dict[str, Any]) -> tuple[str, Dict[str, Any]]:
        params = self.build_params(node, parsed)
        return self.query, params


def _region_params(node: ResolvedNode, parsed: Dict[str, Any]) -> Dict[str, Any]:
    name = node.name or parsed.get("region") or node.properties.get("name")
    return {"regionName": name}


def _province_params(node: ResolvedNode, parsed: Dict[str, Any]) -> Dict[str, Any]:
    name = node.name or parsed.get("province") or node.properties.get("name")
    return {"provinceName": name}


def _destination_params(node: ResolvedNode, _: Dict[str, Any]) -> Dict[str, Any]:
    return {"destinationName": node.name or node.properties.get("name")}


GRAPH_TEMPLATES: Dict[str, GraphTemplate] = {
    "region_overview": GraphTemplate(
        key="region_overview",
        query="""
            MATCH (p:Province)-[:IN_REGION]->(r:Region)
            WHERE r.name CONTAINS $regionName
            RETURN p.name AS `Tỉnh/Thành`,
                   p.type AS `Loại`,
                   p.population AS `Dân số`,
                   p.areaKm2 AS `Diện tích (km²)`
            ORDER BY p.name
        """,
        build_params=_region_params,
    ),
    "province_overview": GraphTemplate(
        key="province_overview",
        query="""
            MATCH (p:Province {name: $provinceName})
            OPTIONAL MATCH (d:Destination)-[:IN_PROVINCE]->(p)
            WITH p, collect(DISTINCT d.name)[..10] AS destinations
            OPTIONAL MATCH (h:Hotel)-[:IN_PROVINCE]->(p)
            WITH p, destinations, collect(DISTINCT h.name)[..10] AS hotels
            OPTIONAL MATCH (res:Restaurant)-[:IN_PROVINCE]->(p)
            WITH p, destinations, hotels, collect(DISTINCT res.name)[..10] AS restaurants
            OPTIONAL MATCH (f:Festival)-[:IN_PROVINCE]->(p)
            WITH p, destinations, hotels, restaurants, collect(DISTINCT f.name)[..8] AS festivals
            OPTIONAL MATCH (a:Activity)-[:IN_PROVINCE]->(p)
            WITH p, destinations, hotels, restaurants, festivals, collect(DISTINCT a.name)[..10] AS activities
            RETURN p.name AS `Tỉnh`,
                   destinations AS `Địa điểm du lịch`,
                   hotels AS `Khách sạn`,
                   restaurants AS `Nhà hàng`,
                   festivals AS `Lễ hội`,
                   activities AS `Hoạt động`
        """,
        build_params=_province_params,
    ),
    "province_destinations": GraphTemplate(
        key="province_destinations",
        query="""
            MATCH (d:Destination)-[:IN_PROVINCE]->(p:Province)
            WHERE p.name CONTAINS $provinceName
            RETURN d.name AS `Địa điểm`,
                   d.category AS `Loại hình`,
                   d.description AS `Mô tả`,
                   p.name AS `Tỉnh`
            ORDER BY d.name
            LIMIT 30
        """,
        build_params=_province_params,
    ),
    "destination_detail": GraphTemplate(
        key="destination_detail",
        query="""
            MATCH (d:Destination {name: $destinationName})
            OPTIONAL MATCH (d)-[:IN_PROVINCE]->(p:Province)
            OPTIONAL MATCH (d)-[:IN_REGION]->(r:Region)
            OPTIONAL MATCH (h:Hotel)-[:IN_DESTINATION]->(d)
            OPTIONAL MATCH (res:Restaurant)-[:IN_DESTINATION]->(d)
            RETURN d.name AS `Địa điểm`,
                   d.description AS `Mô tả`,
                   p.name AS `Thuộc tỉnh`,
                   r.name AS `Thuộc vùng`,
                   collect(DISTINCT h.name)[..5] AS `Khách sạn gợi ý`,
                   collect(DISTINCT res.name)[..5] AS `Nhà hàng gợi ý`
        """,
        build_params=_destination_params,
    ),
}


class GraphPipeline:
    def infer_intent(self, question: str, parsed: Dict[str, Any]) -> GraphIntent:
        """
        Improved intent inference with entity extraction
        """
        q_lower = question.lower()
        
        # 🔥 NEW: Extract entities first
        entities = extract_entities(question, use_llm=True)
        main_entity = entities.get("main_entity")
        location = entities.get("location")
        entity_type = entities.get("entity_type")
        
        print(f"🔍 [GraphPipeline] Extracted entities: {entities}")
        
        # Use extracted entity or fallback to parsed
        province = location or (parsed.get("province") or "").strip()
        region = entities.get("region") or (parsed.get("region") or "").strip()
        intent_list = [i.lower() for i in parsed.get("intent", [])]

        # If we have a specific destination entity, use it
        if main_entity and entity_type == "destination":
            return GraphIntent(
                template_id="destination_detail",
                entity_text=main_entity,  # Use extracted entity, not full question
                label_hint="Destination",
                reason=f"Truy vấn địa điểm cụ thể: {main_entity}",
            )

        if region:
            return GraphIntent(
                template_id="region_overview",
                entity_text=region,
                label_hint="Region",
                reason="Nhận diện câu hỏi về vùng miền",
            )

        if province:
            overview_keywords = ["tổng quan", "giới thiệu", "thông tin", "overview"]
            if any(kw in q_lower for kw in overview_keywords):
                return GraphIntent(
                    template_id="province_overview",
                    entity_text=province,
                    label_hint="Province",
                    reason="Tổng quan tỉnh",
                )
            if "destination" in intent_list or "địa điểm" in q_lower or "nên đi" in q_lower:
                return GraphIntent(
                    template_id="province_destinations",
                    entity_text=province,
                    label_hint="Province",
                    reason="Tìm địa điểm trong tỉnh",
                )
            return GraphIntent(
                template_id="province_overview",
                entity_text=province,
                label_hint="Province",
                reason="Mặc định xem tổng quan tỉnh",
            )

        # Fallback: try to extract any entity from question
        if main_entity:
            return GraphIntent(
                template_id="destination_detail",
                entity_text=main_entity,
                label_hint="Destination",
                reason=f"Fallback: sử dụng entity {main_entity}",
            )

        return GraphIntent(
            template_id="destination_detail",
            entity_text=question,
            label_hint="Destination",
            reason="Truy vấn cụ thể một điểm đến",
        )

    def summarize(
        self,
        question: str,
        node: ResolvedNode,
        records: list[dict],
        rag_text: str,
        intent: GraphIntent,
    ) -> str:
        prompt = f"""
        Bạn là hướng dẫn viên du lịch Việt Nam.
        Câu hỏi: "{question}"
        Node đã resolve: {node.name} ({', '.join(node.labels)}) — nguồn {node.source} score={node.score:.2f}
        Intent: {intent.template_id} ({intent.reason})
        Dữ liệu từ Neo4j: {json.dumps(records[:5], ensure_ascii=False)}
        Văn bản RAG: {rag_text or '(không có)'}

        Viết câu trả lời tự nhiên, có ngữ cảnh, tối đa 6 câu, tiếng Việt.
        Ghép dữ liệu graph + mô tả RAG, nhấn mạnh địa điểm/vùng, tránh lặp câu.
        """.strip()

        try:
            return generate_text(prompt, temperature=0.3, max_output_tokens=512).strip()
        except Exception:
            return "Mình đã lấy dữ liệu du lịch từ Neo4j và tổng hợp ở trên để bạn tham khảo."

    def run(self, question: str, parsed: Dict[str, Any]) -> Dict[str, Any]:
        intent = self.infer_intent(question, parsed)

        resolved = resolve_node(intent.entity_text, intent.label_hint)
        if not resolved:
            return {
                "mode": "clarify",
                "tool": "ask",
                "answer": f"Mình chưa xác định được địa danh `{intent.entity_text}` trong đồ thị. Bạn mô tả rõ hơn giúp mình nhé!",
            }

        template = GRAPH_TEMPLATES.get(intent.template_id)
        if not template:
            return {
                "mode": "clarify",
                "tool": "ask",
                "answer": "Chưa có template Cypher phù hợp cho câu hỏi này.",
            }

        query, params = template.render(resolved, parsed)
        records = run_cypher(query, params)
        if not records:
            return {
                "tool": "ask",
                "cypher": query,
                "params": params,
                "records": [],
                "answer": "Không tìm thấy dữ liệu phù hợp trong đồ thị Neo4j.",
                "resolved_node": resolved.__dict__,
                "intent": intent.template_id,
            }

        rag_text = rag_text_for(resolved.rag_record or resolved.name)
        summary = self.summarize(question, resolved, records, rag_text, intent)

        return {
            "tool": "ask",
            "cypher": query,
            "params": params,
            "records": records,
            "answer": summary,
            "resolved_node": {
                "name": resolved.name,
                "labels": resolved.labels,
                "source": resolved.source,
                "score": resolved.score,
            },
            "intent": intent.template_id,
            "rag_context": rag_text,
        }


PIPELINE = GraphPipeline()


__all__ = ["GraphPipeline", "PIPELINE", "GraphIntent"]
