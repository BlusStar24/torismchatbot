import json
import logging
from typing import Any, Dict, List, Optional, Union

from core.gemini_client import generate_text
from core.neo4j_client import run_cypher
from core.faiss_indexer import get_indexer
from models.request_models import AskRequest
from routes.chat_prompts import parse_question_with_gemini
from routes.chat_support import (
    MAX_TOKENS,
    MODEL_NAME,
    SAFETY_SETTINGS,
    TEMPS,
    annotate_records_with_location,
    detect_province_in_question,
    normalize_text,
    resolve_location,
    safe_get_text,
)
from routes.graph_pipeline import PIPELINE

logger = logging.getLogger(__name__)


def _format_address_display(
    legacy: Optional[str],
    updated: Optional[str],
    new_label: str = "Đ/c mới",
) -> Optional[str]:
    """Return user-facing address string that includes both versions if available."""

    legacy_clean = (legacy or "").strip()
    updated_clean = (updated or "").strip()

    if legacy_clean and updated_clean:
        if legacy_clean.lower() == updated_clean.lower():
            return legacy_clean
        return f"{legacy_clean} | {new_label}: {updated_clean}"

    if updated_clean:
        return updated_clean

    if legacy_clean:
        return legacy_clean

    return None


def _record_address_display(
    record: Dict[str, Any],
    old_key: str = "address",
    new_key: str = "address_new",
    new_label: str = "Đ/c mới",
) -> Optional[str]:
    return _format_address_display(record.get(old_key), record.get(new_key), new_label)


def _search_location_with_faiss(name: str) -> Optional[Dict[str, Any]]:
    """Use FAISS metadata to find a node with coordinates for distance queries."""
    if not name:
        return None

    try:
        indexer = get_indexer()
    except Exception as e:
        logger.warning(f"⚠️ [Distance] Không thể khởi tạo FAISS indexer: {e}")
        return None

    nodes = indexer.search(name, top_k=5)
    for node, score in nodes:
        props = node.get("props", {})
        lat = props.get("latitude") or props.get("lat")
        lon = props.get("longitude") or props.get("lon")
        if lat is None or lon is None:
            continue
        return {
            "name": props.get("name") or props.get("title") or name,
            "latitude": lat,
            "longitude": lon,
            "address": props.get("address"),
            "address_new": props.get("address_new"),
            "description": props.get("description"),
        }

    return None


def handle_festival(question: str) -> Dict[str, Any]:
    # 🔥 NEW: Use entity extractor
    from core.entity_extractor import extract_entities, build_cypher_query
    entities = extract_entities(question, use_llm=True)
    
    # Fallback to old parser
    parsed = parse_question_with_gemini(question)
    location_str = entities.get("location")
    
    # If entity extractor found location, use it
    if location_str:
        location = {"province": location_str, "region": entities.get("region")}
    else:
        location = resolve_location(question, parsed)
    province = location.get("province")
    month = parsed.get("month")

    if not province and not month:
        return {
            "tool": "festival",
            "mode": "clarify",
            "answer": "Bạn muốn xem **lễ hội** ở tỉnh nào hoặc **tháng mấy** ạ?",
        }

    cypher = """
    MATCH (f:Festival)-[:IN_PROVINCE]->(p:Province)
    OPTIONAL MATCH (f)-[:AT_DESTINATION]->(d:Destination)
    WHERE p.name CONTAINS $provinceName OR f.month CONTAINS $month
    RETURN f.name AS `Lễ hội`, 
        coalesce(f.festivalId, f.festival_id, elementId(f)) AS `festivalId`,
        f.month AS `Tháng`, 
        f.description AS `Mô tả`, 
        p.name AS `Tỉnh`,
        d.name AS `Địa điểm`, 
        d.address AS `Địa chỉ`,
        d.address_new AS `Địa chỉ mới`,
        coalesce(d.destinationId, d.destination_id, elementId(d)) AS `destinationId`
    ORDER BY f.month
    """
    params = {"provinceName": province or "", "month": str(month) if month else ""}
    records = run_cypher(cypher, params)
    records = annotate_records_with_location(records, province, location.get("region"))

    if not records:
        return {
            "tool": "festival",
            "answer": f"Hiện chưa có dữ liệu lễ hội cho {province or month}.",
        }

    header = f"🎉 Lễ hội nổi bật tại {province or 'các tỉnh liên quan'}:\n"
    lines = []
    for r in records:
        addr_display = _format_address_display(r.get('Địa chỉ'), r.get('Địa chỉ mới'))
        line = (
            f"- 🎊 {r['Lễ hội']} (tháng {r.get('Tháng','?')}) — {r.get('Tỉnh','')}"
            + (f" 📍 {r['Địa điểm']}" if r.get('Địa điểm') else "")
        )
        if addr_display:
            line += f" — {addr_display}"
        lines.append(line)
    return {
        "tool": "festival",
        "cypher": cypher,
        "records": records,
        "answer": header + "\n".join(lines),
    }


def handle_activity(question: str) -> Dict[str, Any]:
    # 🔥 NEW: Use entity extractor
    from core.entity_extractor import extract_entities
    entities = extract_entities(question, use_llm=True)
    
    # Fallback to old parser
    parsed = parse_question_with_gemini(question)
    location_str = entities.get("location")
    
    # If entity extractor found location, use it
    if location_str:
        province = location_str
        region = entities.get("region")
    else:
        # Fallback to old resolver
        location = resolve_location(question, parsed)
        province = location.get("province") if isinstance(location, dict) else location
        region = location.get("region") if isinstance(location, dict) else None

    if not (province or region):
        return {
            "tool": "activity",
            "mode": "clarify",
            "answer": "Chào bạn mình là Chatbot tư vấn du lịch bạn muốn biết **hoạt động du lịch** ở tỉnh hoặc vùng nào ạ để mình giúp đỡ cho nè.",
        }

    cypher = """
    MATCH (a:Activity)-[:IN_PROVINCE]->(p:Province)-[:IN_REGION]->(r:Region)
    OPTIONAL MATCH (a)-[:AT_DESTINATION]->(d:Destination)
    WHERE p.name CONTAINS $provinceName OR r.name CONTAINS $regionName
    RETURN a.name AS `Hoạt động`, 
        coalesce(a.activityId, a.activity_id, elementId(a)) AS `activityId`,
        a.description AS `Mô tả`, 
        p.name AS `Tỉnh`, 
        r.name AS `Vùng`,
        d.name AS `Địa điểm`, 
        d.address AS `Địa chỉ`,
        d.address_new AS `Địa chỉ mới`,
        coalesce(d.destinationId, d.destination_id, elementId(d)) AS `destinationId`
    """
    records = run_cypher(
        cypher, {"provinceName": province or "", "regionName": region or ""}
    )
    records = annotate_records_with_location(records, province, region)
    if not records:
        return {
            "tool": "activity",
            "answer": f"Không có hoạt động nào được ghi nhận ở {province or region}.",
        }

    header = f"🎯 Hoạt động nên thử tại {province or region}:\n"
    lines = []
    for r in records:
        addr_display = _format_address_display(r.get('Địa chỉ'), r.get('Địa chỉ mới'))
        line = f"- {r['Hoạt động']} — {r.get('Tỉnh','')} ({r.get('Vùng','')})"
        if addr_display:
            line += f" 📍 {addr_display}"
        lines.append(line)
    return {
        "tool": "activity",
        "cypher": cypher,
        "records": records,
        "answer": header + "\n".join(lines),
    }


def handle_nearby(question: str) -> Dict[str, Any]:
    """
    Tìm các địa điểm gần một vị trí cụ thể
    Hỗ trợ 2 mode:
    1. Gần một địa điểm cụ thể (có tọa độ) → tính khoảng cách thực tế
    2. Gần một tỉnh/thành phố → tìm trong cùng tỉnh
    """
    from core.entity_extractor import extract_entities
    from core.distance_calculator import haversine_distance, get_route_distance, format_duration
    
    entities = extract_entities(question, use_llm=True)
    parsed = parse_question_with_gemini(question)
    
    # Kiểm tra xem có địa điểm cụ thể không (Chợ Bến Thành, Nhà Thờ Đức Bà...)
    main_entity = entities.get("main_entity")
    location_str = entities.get("location")
    
    # Nếu có địa điểm cụ thể → tìm theo tọa độ
    if main_entity:
        return _handle_nearby_by_coordinates(question, main_entity, entities)
    
    # Fallback: tìm theo tỉnh/thành phố
    if location_str:
        location = {"province": location_str, "region": entities.get("region")}
    else:
        location = resolve_location(question, parsed)
    
    province = location.get("province")
    if not province:
        return {
            "tool": "nearby",
            "mode": "clarify",
            "answer": "🗺️ Bạn muốn tìm **địa điểm gần** ở đâu ạ?\n"
                     "Ví dụ: 'Gần Chợ Bến Thành có gì?' hoặc 'Địa điểm gần Đà Nẵng'"
        }

    # Query theo tỉnh (mode cũ)
    cypher = """
    MATCH (p:Province)
    WHERE toLower(p.name) CONTAINS toLower($provinceName)
    OPTIONAL MATCH (d:Destination)-[:IN_PROVINCE]->(p)
    OPTIONAL MATCH (h:Hotel)-[:IN_PROVINCE]->(p)
    OPTIONAL MATCH (r:Restaurant)-[:IN_PROVINCE]->(p)
    RETURN p.name AS `Tỉnh`,
        collect(
            DISTINCT d{
                .name,
                .address,
                address_new: d.address_new,
                destinationId: coalesce(d.destinationId, d.destination_id, elementId(d))
            }
        )[..5] AS `Điểm đến`,
        collect(
            DISTINCT h{
                .name,
                .address,
                destinationId: coalesce(h.destinationId, h.destination_id)
            }
        )[..5] AS `Khách sạn`,
        collect(
            DISTINCT r{
                .name,
                .address,
                destinationId: coalesce(r.destinationId, r.destination_id)
            }
        )[..5] AS `Nhà hàng`
    """
    records = run_cypher(cypher, {"provinceName": province})
    records = annotate_records_with_location(records, province, location.get("region"))

    if not records:
        return {
            "tool": "nearby",
            "question": question,
            "answer": f"Hiện chưa có dữ liệu địa điểm gần tại {province}.",
        }

    record = records[0]
    answer = f"📍 Gợi ý gần ở **{province}**:\n"
    if record.get("Điểm đến"):
        dests = []
        for d in record["Điểm đến"]:
            addr = _record_address_display(d)
            if addr:
                dests.append(f"{d['name']} ({addr})")
        if dests:
            answer += "🏖 Điểm đến: " + ", ".join(dests[:5]) + "\n"

    if record.get("Khách sạn"):
        hotels = [f"{h['name']} ({h['address']})" for h in record["Khách sạn"] if h.get('address')]
        answer += "🏨 Khách sạn: " + ", ".join(hotels[:5]) + "\n"

    if record.get("Nhà hàng"):
        restos = [f"{r['name']} ({r['address']})" for r in record["Nhà hàng"] if r.get('address')]
        answer += "🍜 Nhà hàng: " + ", ".join(restos[:5])

    return {
        "tool": "nearby",
        "question": question,
        "cypher": cypher,
        "records": records,
        "answer": answer,
    }


def _handle_nearby_by_coordinates(question: str, center_name: str, entities: dict) -> Dict[str, Any]:
    """
    Tìm các địa điểm gần một địa điểm cụ thể dựa trên tọa độ
    Sử dụng haversine distance để tính khoảng cách
    Hỗ trợ filter theo search_types (destination, hotel, restaurant, festival)
    """
    from core.distance_calculator import haversine_distance, format_duration
    
    # Lấy search_types từ entities (nếu có)
    search_types = entities.get("search_types", [])
    # Nếu không có search_types cụ thể, tìm tất cả
    if not search_types:
        search_types = ["destination", "hotel", "restaurant", "festival"]
    
    # Lấy tọa độ của địa điểm trung tâm
    cypher_center = """
    MATCH (d:Destination)
    WHERE toLower(d.name) CONTAINS toLower($name)
    RETURN d.name AS name, d.latitude AS latitude, d.longitude AS longitude,
           d.address AS address, d.address_new AS address_new, d.description AS description,
           coalesce(d.destinationId, d.destination_id, elementId(d)) AS destinationId
    LIMIT 1
    """
    center_records = run_cypher(cypher_center, {"name": center_name})
    
    if not center_records:
        return {
            "tool": "nearby",
            "answer": f"❌ Không tìm thấy địa điểm **{center_name}** trong hệ thống."
        }
    
    center = center_records[0]
    center_lat = center.get("latitude")
    center_lon = center.get("longitude")
    
    if not center_lat or not center_lon:
        return {
            "tool": "nearby",
            "answer": f"⚠️ Địa điểm **{center.get('name')}** chưa có tọa độ, không thể tìm địa điểm gần."
        }
    
    # Tìm tất cả địa điểm có tọa độ
    max_distance_km = 20  # Bán kính tìm kiếm 20km
    
    results = {
        "destinations": [],
        "hotels": [],
        "restaurants": [],
        "festivals": [],
        "activities": []
    }
    
    # Query Destinations
    if "destination" in search_types:
        cypher_dest = """
        MATCH (d:Destination)
        WHERE d.latitude IS NOT NULL AND d.longitude IS NOT NULL
          AND toLower(d.name) <> toLower($centerName)
        OPTIONAL MATCH (d)-[:IN_PROVINCE]->(p:Province)
        RETURN d.name AS name, d.latitude AS latitude, d.longitude AS longitude,
               d.address AS address, d.address_new AS address_new, d.category AS category, p.name AS province,
               coalesce(d.destinationId, d.destination_id, elementId(d)) AS destinationId
        """
        destinations = run_cypher(cypher_dest, {"centerName": center_name})
        
        for dest in destinations:
            if dest.get("latitude") and dest.get("longitude"):
                dist = haversine_distance(center_lat, center_lon, dest["latitude"], dest["longitude"])
                if dist <= max_distance_km:
                    results["destinations"].append({
                        **dest,
                        "distance_km": round(dist, 2)
                    })
    
    # Query Hotels
    if "hotel" in search_types:
        cypher_hotel = """
        MATCH (h:Hotel)
        WHERE h.latitude IS NOT NULL AND h.longitude IS NOT NULL
        OPTIONAL MATCH (h)-[:IN_PROVINCE]->(p:Province)
        RETURN h.name AS name, h.latitude AS latitude, h.longitude AS longitude,
               h.address AS address, h.stars AS stars, h.priceRange AS priceRange, p.name AS province,
               coalesce(h.destinationId, h.destination_id) AS destinationId,
               coalesce(h.hotelId, h.hotel_id, elementId(h)) AS hotelId
        """
        hotels = run_cypher(cypher_hotel, {})
        
        for hotel in hotels:
            if hotel.get("latitude") and hotel.get("longitude"):
                dist = haversine_distance(center_lat, center_lon, hotel["latitude"], hotel["longitude"])
                if dist <= max_distance_km:
                    results["hotels"].append({
                        **hotel,
                        "distance_km": round(dist, 2)
                    })
    
    # Query Restaurants
    if "restaurant" in search_types:
        cypher_resto = """
        MATCH (r:Restaurant)
        WHERE r.latitude IS NOT NULL AND r.longitude IS NOT NULL
        OPTIONAL MATCH (r)-[:IN_PROVINCE]->(p:Province)
        RETURN r.name AS name, r.latitude AS latitude, r.longitude AS longitude,
               r.address AS address, r.cuisine AS cuisine, p.name AS province,
               coalesce(r.destinationId, r.destination_id) AS destinationId,
               coalesce(r.restaurantId, r.restaurant_id, elementId(r)) AS restaurantId
        """
        restaurants = run_cypher(cypher_resto, {})
        
        for resto in restaurants:
            if resto.get("latitude") and resto.get("longitude"):
                dist = haversine_distance(center_lat, center_lon, resto["latitude"], resto["longitude"])
                if dist <= max_distance_km:
                    results["restaurants"].append({
                        **resto,
                        "distance_km": round(dist, 2)
                    })
    
    # Query Festivals (lễ hội gần đó)
    if "festival" in search_types:
        cypher_festival = """
        MATCH (f:Festival)-[:AT_DESTINATION]->(d:Destination)
        WHERE d.latitude IS NOT NULL AND d.longitude IS NOT NULL
        RETURN f.name AS name, f.month AS month, f.description AS description,
               d.name AS location_name, d.latitude AS latitude, d.longitude AS longitude,
               coalesce(f.festivalId, f.festival_id, elementId(f)) AS festivalId,
               coalesce(d.destinationId, d.destination_id, elementId(d)) AS destinationId
        """
        festivals = run_cypher(cypher_festival, {})
        
        for fest in festivals:
            if fest.get("latitude") and fest.get("longitude"):
                dist = haversine_distance(center_lat, center_lon, fest["latitude"], fest["longitude"])
                if dist <= max_distance_km:
                    results["festivals"].append({
                        **fest,
                        "distance_km": round(dist, 2)
                    })
    
    # Query Activities (hoạt động gần đó)
    if "activity" in search_types:
        cypher_activity = """
        MATCH (a:Activity)-[:AT_DESTINATION]->(d:Destination)
        WHERE d.latitude IS NOT NULL AND d.longitude IS NOT NULL
        RETURN a.name AS name, a.description AS description,
               d.name AS location_name, d.latitude AS latitude, d.longitude AS longitude,
               coalesce(a.activityId, a.activity_id, elementId(a)) AS activityId,
               coalesce(d.destinationId, d.destination_id, elementId(d)) AS destinationId
        """
        activities = run_cypher(cypher_activity, {})
        
        for act in activities:
            if act.get("latitude") and act.get("longitude"):
                dist = haversine_distance(center_lat, center_lon, act["latitude"], act["longitude"])
                if dist <= max_distance_km:
                    results["activities"].append({
                        **act,
                        "distance_km": round(dist, 2)
                    })
    
    # Sort by distance
    for key in results:
        results[key].sort(key=lambda x: x["distance_km"])
    
    # Format answer based on what was searched
    search_desc = ""
    if len(search_types) == 1:
        type_names = {
            "destination": "điểm tham quan",
            "hotel": "khách sạn",
            "restaurant": "nhà hàng",
            "festival": "lễ hội",
            "activity": "hoạt động"
        }
        search_desc = type_names.get(search_types[0], "địa điểm")
    
    answer = f"📍 {search_desc.capitalize() if search_desc else 'Các địa điểm'} gần **{center.get('name')}** (bán kính {max_distance_km}km):\n\n"
    
    if results["destinations"]:
        answer += "🏖 **Điểm tham quan:**\n"
        for d in results["destinations"][:5]:
            answer += f"  • {d['name']} — {d['distance_km']}km"
            addr = _record_address_display(d)
            if addr:
                answer += f" ({addr})"
            answer += "\n"
        answer += "\n"
    
    if results["hotels"]:
        answer += "🏨 **Khách sạn:**\n"
        for h in results["hotels"][:5]:
            stars = f" ⭐{h['stars']}" if h.get('stars') else ""
            answer += f"  • {h['name']}{stars} — {h['distance_km']}km\n"
        answer += "\n"
    
    if results["restaurants"]:
        answer += "🍜 **Nhà hàng:**\n"
        for r in results["restaurants"][:5]:
            cuisine = f" ({r['cuisine']})" if r.get('cuisine') else ""
            answer += f"  • {r['name']}{cuisine} — {r['distance_km']}km\n"
        answer += "\n"
    
    if results["festivals"]:
        answer += "🎉 **Lễ hội:**\n"
        for f in results["festivals"][:3]:
            month = f" (tháng {f['month']})" if f.get('month') else ""
            loc = f" tại {f['location_name']}" if f.get('location_name') else ""
            answer += f"  • {f['name']}{month}{loc} — {f['distance_km']}km\n"
        answer += "\n"
    
    if results["activities"]:
        answer += "🎯 **Hoạt động:**\n"
        for a in results["activities"][:3]:
            loc = f" tại {a['location_name']}" if a.get('location_name') else ""
            answer += f"  • {a['name']}{loc} — {a['distance_km']}km\n"
    
    total_found = sum(len(v) for v in results.values())
    if total_found == 0:
        if search_desc:
            answer = f"😅 Không tìm thấy {search_desc} nào trong bán kính {max_distance_km}km quanh **{center.get('name')}**."
        else:
            answer = f"😅 Không tìm thấy địa điểm nào trong bán kính {max_distance_km}km quanh **{center.get('name')}**."
    
    return {
        "tool": "nearby",
        "center": {
            "name": center.get("name"),
            "latitude": center_lat,
            "longitude": center_lon,
            "address": center.get("address"),
            "address_new": center.get("address_new")
        },
        "max_distance_km": max_distance_km,
        "search_types": search_types,
        "results": results,
        "total_found": total_found,
        "answer": answer
    }


def handle_recommend(question: str) -> Dict[str, Any]:
    # 🔥 NEW: Use entity extractor
    from core.entity_extractor import extract_entities
    entities = extract_entities(question, use_llm=True)
    
    # Fallback to old parser
    parsed = parse_question_with_gemini(question)
    location_str = entities.get("location")
    
    # If entity extractor found location, use it
    if location_str:
        location = {"province": location_str, "region": entities.get("region")}
    else:
        location = resolve_location(question, parsed)
    province = location.get("province")
    region = location.get("region")

    if not (province or region):
        return {
            "tool": "recommend",
            "mode": "clarify",
            "answer": "✨ Bạn muốn gợi ý tour ở **tỉnh** hoặc **vùng** nào ạ? (vd: 'tour du lịch Đà Lạt 3 ngày 2 đêm' hoặc 'tour miền Tây')",
        }

    params = {"provinceName": province or "", "regionName": region or ""}
    results: Dict[str, List[Dict[str, Any]]] = {}

    cypher_dest = """
    MATCH (d:Destination)-[:IN_PROVINCE]->(p:Province)
    WHERE p.name CONTAINS $provinceName
    RETURN d.name AS `Địa điểm`, 
        coalesce(d.destinationId, d.destination_id, elementId(d)) AS `destinationId`,
        d.category AS `Loại`, 
        d.description AS `Mô tả`, 
        d.address AS `Địa chỉ`,
        d.address_new AS `Địa chỉ mới`,
        p.name AS `Tỉnh`
    LIMIT 8
    """
    destinations = annotate_records_with_location(
        run_cypher(cypher_dest, params), province, region
    )
    if destinations:
        results["destinations"] = destinations

    cypher_festival = """
    MATCH (f:Festival)-[:IN_PROVINCE]->(p:Province)
    OPTIONAL MATCH (f)-[:AT_DESTINATION]->(d:Destination)
    WHERE p.name CONTAINS $provinceName
    RETURN f.name AS `Lễ hội`,
        coalesce(f.festivalId, f.festival_id, elementId(f)) AS `festivalId`,
        f.month AS `Tháng`,
        f.description AS `Mô tả`,
        p.name AS `Tỉnh`,
        coalesce(d.destinationId, d.destination_id, elementId(d)) AS `destinationId`
    LIMIT 5
    """
    festivals = annotate_records_with_location(
        run_cypher(cypher_festival, params), province, region
    )
    if festivals:
        results["festivals"] = festivals

    cypher_activity = """
    MATCH (a:Activity)-[:IN_PROVINCE]->(p:Province)
    OPTIONAL MATCH (a)-[:AT_DESTINATION]->(d:Destination)
    WHERE p.name CONTAINS $provinceName
    RETURN a.name AS `Hoạt động`, 
        coalesce(a.activityId, a.activity_id, elementId(a)) AS `activityId`,
        a.description AS `Mô tả`,
        d.address AS `Địa chỉ`,
        d.address_new AS `Địa chỉ mới`,
        p.name AS `Tỉnh`,
        coalesce(d.destinationId, d.destination_id, elementId(d)) AS `destinationId`
    LIMIT 6
    """
    activities = annotate_records_with_location(
        run_cypher(cypher_activity, params), province, region
    )
    if activities:
        results["activities"] = activities

    cypher_hotel = """
    MATCH (h:Hotel)-[:IN_PROVINCE]->(p:Province)
    WHERE p.name CONTAINS $provinceName
    RETURN h.name AS `Khách sạn`, 
        coalesce(h.hotelId, h.hotel_id, elementId(h)) AS `hotelId`,
        coalesce(h.destinationId, h.destination_id) AS `destinationId`,
        h.stars AS `Sao`, 
        h.priceRange AS `Giá`, 
        h.address AS `Địa chỉ`, 
        p.name AS `Tỉnh`
    ORDER BY h.stars DESC
    LIMIT 5
    """
    hotels = annotate_records_with_location(
        run_cypher(cypher_hotel, params), province, region
    )
    if hotels:
        results["hotels"] = hotels

    if not results:
        return {
            "tool": "recommend",
            "answer": f"😅 Hiện mình chưa có dữ liệu tour du lịch cho {province or region}.",
        }

    sample_data = json.dumps(results, ensure_ascii=False, indent=2)[:1500]
    prompt = f"""
Bạn là chuyên gia thiết kế tour du lịch Việt Nam 🇻🇳.
Người dùng hỏi: "{question}"

Dưới đây là dữ liệu về {province or region}:
{sample_data}

Hãy gợi ý 2–3 tour du lịch hợp lý (<300 từ, có emoji, dạng hành trình).
""".strip()

    try:
        text = generate_text(
            prompt,
            temperature=TEMPS["creative"],
            max_output_tokens=MAX_TOKENS["long"],
        )
    except Exception as exc:  # pragma: no cover - defensive
        logger.error("⚠️ Lỗi recommend LLaMA4: %s", exc)
        text = f"Gợi ý tour cơ bản cho {province or region}:\n" + json.dumps(
            results, ensure_ascii=False, indent=2
        )

    flat_records: List[Dict[str, Any]] = []
    for key, lst in results.items():
        if isinstance(lst, list):
            for item in lst:
                if isinstance(item, dict):
                    item = dict(item)
                    item["_from_tool"] = "recommend"
                    item["_goal_label"] = f"Gợi ý tour cho {province or region}"
                    flat_records.append(item)

    return {
        "tool": "recommend",
        "cypher": {
            "dest": cypher_dest,
            "festival": cypher_festival,
            "activity": cypher_activity,
            "hotel": cypher_hotel,
        },
        "records": flat_records,
        "answer": text,
    }


def handle_distance(question: str) -> Dict[str, Any]:
    """
    Tính khoảng cách đường bộ giữa 2 địa điểm du lịch
    Sử dụng OSRM API (OpenStreetMap) để tính khoảng cách thực tế
    """
    from core.entity_extractor import extract_entities
    from core.neo4j_client import run_cypher
    from core.distance_calculator import get_route_distance, format_distance_response
    
    entities = extract_entities(question, use_llm=True)
    
    # Tìm 2 địa điểm trong câu hỏi
    # Patterns: "từ A đến B", "A cách B", "khoảng cách A B"
    import re
    
    # Extract location names from question
    patterns = [
        r"từ\s+(.+?)\s+(?:đến|tới|sang)\s+(.+?)(?:\s+bao|\s+là|\s+khoảng|\?|$)",
        r"(.+?)\s+cách\s+(.+?)\s+(?:bao|là|khoảng|\?|$)",
        r"khoảng cách\s+(?:từ\s+)?(.+?)\s+(?:đến|tới|và)\s+(.+?)(?:\s+là|\?|$)",
        r"đi từ\s+(.+?)\s+(?:đến|tới)\s+(.+?)(?:\s+bao|\s+mất|\?|$)",
    ]
    
    origin_name = None
    dest_name = None
    
    for pattern in patterns:
        match = re.search(pattern, question, re.IGNORECASE)
        if match:
            origin_name = match.group(1).strip()
            dest_name = match.group(2).strip()
            break
    
    # Fallback: use entity extractor locations
    if not origin_name or not dest_name:
        locations = entities.get("locations", [])
        if len(locations) >= 2:
            origin_name = locations[0]
            dest_name = locations[1]
        elif entities.get("location") and entities.get("main_entity"):
            origin_name = entities.get("location")
            dest_name = entities.get("main_entity")
    
    if not origin_name or not dest_name:
        return {
            "tool": "distance",
            "mode": "clarify",
            "answer": "🗺️ Bạn muốn tính khoảng cách giữa **2 địa điểm** nào ạ?\n"
                     "Ví dụ: 'Từ Hồ Hoàn Kiếm đến Nhà Thờ Đức Bà bao xa?'"
        }
    
    # Query Neo4j để lấy tọa độ của 2 địa điểm
    cypher = """
    MATCH (d:Destination)
    WHERE toLower(d.name) CONTAINS toLower($name)
       OR toLower(d.address) CONTAINS toLower($name)
       OR toLower(d.address_new) CONTAINS toLower($name)
    RETURN d.name AS name, d.latitude AS latitude, d.longitude AS longitude, 
           d.address AS address, d.address_new AS address_new, d.description AS description,
           coalesce(d.destinationId, d.destination_id, elementId(d)) AS destinationId
    LIMIT 1
    """
    
    origin_record = _search_location_with_faiss(origin_name)
    dest_record = _search_location_with_faiss(dest_name)

    origin_records = []
    dest_records = []

    if not origin_record:
        origin_records = run_cypher(cypher, {"name": origin_name})
        origin_record = origin_records[0] if origin_records else None
    if not dest_record:
        dest_records = run_cypher(cypher, {"name": dest_name})
        dest_record = dest_records[0] if dest_records else None

    # Nếu không tìm thấy trong Destination, thử tìm trong Hotel, Restaurant
    if not origin_record:
        cypher_hotel = """
        MATCH (h:Hotel)
        WHERE toLower(h.name) CONTAINS toLower($name)
        RETURN h.name AS name, h.latitude AS latitude, h.longitude AS longitude,
               h.address AS address,
               coalesce(h.destinationId, h.destination_id) AS destinationId,
               coalesce(h.hotelId, h.hotel_id, elementId(h)) AS hotelId
        LIMIT 1
        """
        origin_records = run_cypher(cypher_hotel, {"name": origin_name})
        origin_record = origin_records[0] if origin_records else None

    if not dest_record:
        cypher_hotel = """
        MATCH (h:Hotel)
        WHERE toLower(h.name) CONTAINS toLower($name)
        RETURN h.name AS name, h.latitude AS latitude, h.longitude AS longitude,
               h.address AS address,
               coalesce(h.destinationId, h.destination_id) AS destinationId,
               coalesce(h.hotelId, h.hotel_id, elementId(h)) AS hotelId
        LIMIT 1
        """
        dest_records = run_cypher(cypher_hotel, {"name": dest_name})
        dest_record = dest_records[0] if dest_records else None
    
    # Kiểm tra có tọa độ không
    if not origin_record:
        return {
            "tool": "distance",
            "answer": f"❌ Không tìm thấy địa điểm **{origin_name}** trong hệ thống.\n"
                     f"Vui lòng kiểm tra lại tên địa điểm."
        }

    if not dest_record:
        return {
            "tool": "distance", 
            "answer": f"❌ Không tìm thấy địa điểm **{dest_name}** trong hệ thống.\n"
                     f"Vui lòng kiểm tra lại tên địa điểm."
        }

    origin = origin_record
    dest = dest_record
    
    origin_lat = origin.get("latitude")
    origin_lon = origin.get("longitude")
    dest_lat = dest.get("latitude")
    dest_lon = dest.get("longitude")
    
    if not all([origin_lat, origin_lon, dest_lat, dest_lon]):
        missing = []
        if not origin_lat or not origin_lon:
            missing.append(origin.get("name", origin_name))
        if not dest_lat or not dest_lon:
            missing.append(dest.get("name", dest_name))
        
        return {
            "tool": "distance",
            "answer": f"⚠️ Địa điểm **{', '.join(missing)}** chưa có tọa độ trong hệ thống.\n"
                     f"Không thể tính khoảng cách."
        }
    
    # Gọi OSRM API để tính khoảng cách đường bộ
    route_info = get_route_distance(origin_lat, origin_lon, dest_lat, dest_lon)
    
    # Format response
    answer = format_distance_response(
        origin.get("name", origin_name),
        dest.get("name", dest_name),
        route_info
    )
    
    return {
        "tool": "distance",
        "origin": {
            "name": origin.get("name"),
            "latitude": origin_lat,
            "longitude": origin_lon,
            "address": origin.get("address"),
            "address_new": origin.get("address_new"),
        },
        "destination": {
            "name": dest.get("name"),
            "latitude": dest_lat,
            "longitude": dest_lon,
            "address": dest.get("address"),
            "address_new": dest.get("address_new"),
        },
        "route_info": route_info,
        "answer": answer
    }


def handle_general(req: Union[AskRequest, str]) -> Dict[str, Any]:
    """
    Improved general handler with entity extraction and direct query
    """
    if isinstance(req, str):
        question = req.strip()
    else:
        question = (req.question or "").strip()

    # 🔥 NEW: Try entity extraction first for simple questions
    from core.entity_extractor import extract_entities, build_cypher_query
    from core.neo4j_client import run_cypher
    
    entities = extract_entities(question, use_llm=True)
    is_simple = entities.get("is_simple_question", False)
    main_entity = entities.get("main_entity")
    intent_type = entities.get("intent_type", "ask")
    
    print(f"🔍 [handle_general] Entities: {entities}")
    print(f"📝 [handle_general] Simple question: {is_simple}, Intent: {intent_type}")
    
    # For simple questions with clear entity, try direct query first
    if is_simple and (main_entity or entities.get("location")):
        try:
            cypher, params = build_cypher_query(entities, intent_type)
            print(f"🚀 [handle_general] Direct Cypher: {cypher}")
            print(f"📊 [handle_general] Params: {params}")
            
            records = run_cypher(cypher, params)
            
            if records:
                # Generate answer from records
                from core.gemini_client import generate_text
                
                records_text = json.dumps(records[:3], ensure_ascii=False, indent=2)
                answer_prompt = f"""
Bạn là hướng dẫn viên du lịch Việt Nam.
Câu hỏi: "{question}"
Dữ liệu từ Neo4j:
{records_text}

Viết câu trả lời tự nhiên, ngắn gọn (3-5 câu), tiếng Việt, dựa trên dữ liệu trên.
Nếu có địa chỉ, mô tả, hãy đưa vào câu trả lời.
""".strip()
                
                answer = generate_text(answer_prompt, temperature=0.3, max_output_tokens=512)
                
                print(f"✅ [handle_general] Direct query success: {len(records)} records")
                
                return {
                    "tool": "ask",
                    "mode": "single",
                    "answer": answer or "Đã tìm thấy thông tin.",
                    "records": records,
                    "cypher": cypher,
                    "params": params,
                    "parsed_intent": entities,
                    "pipeline": {
                        "stage": "direct_query",
                        "entities": entities
                    }
                }
        except Exception as e:
            print(f"⚠️ [handle_general] Direct query failed: {e}")
            # Continue to fallback

    # Fallback to original graph pipeline
    parsed = parse_question_with_gemini(question)
    result = PIPELINE.run(question, parsed)

    if result.get("mode") == "clarify":
        return result

    result.setdefault("tool", "ask")
    result.setdefault("records", [])
    result.setdefault("answer", "")
    result.setdefault("cypher", "")
    result.setdefault("params", {})
    result.setdefault("mode", "single")
    result["parsed_intent"] = parsed
    result.setdefault(
        "pipeline",
        {
            "stage1_parsed": parsed,
            "stage2_resolved": result.get("resolved_node"),
            "stage3_template": result.get("intent"),
        },
    )
    return result


tool_map = {
    "festival": handle_festival,
    "activity": handle_activity,
    "nearby": handle_nearby,
    "recommend": handle_recommend,
    "distance": handle_distance,
    "ask": handle_general,
}


STAGE2_KEYWORDS = {
    "festival": ["lễ hội", "festival", "sự kiện", "tết", "tháng"],
    "activity": ["hoạt động", "làm gì", "trải nghiệm", "chơi", "tham quan"],
    "nearby": ["gần", "lân cận", "xung quanh", "gần đây", "bên cạnh"],
    "recommend": ["gợi ý", "tour", "lịch trình", "nên đi", "khách sạn", "ẩm thực", "ăn gì"],
    "distance": ["khoảng cách", "cách", "bao xa", "đi từ", "đến", "km", "kilomet", "đường đi", "xa không", "mất bao lâu"],
    "ask": ["tổng quan", "giới thiệu", "địa điểm", "vùng", "thông tin"],
    "small_talk": ["xin chào", "hello", "cảm ơn", "bye", "tạm biệt"],
}


def focus_semantic_subgoals(question: str, subgoals: List[dict]) -> List[dict]:
    if not subgoals:
        return []

    q_norm = normalize_text(question)
    prioritized: List[tuple] = []
    for sub in subgoals:
        tool = sub.get("type", "")
        label = sub.get("label", "")
        conf = sub.get("confidence") or []
        
        # 🔧 Fix: confidence có thể là float hoặc list
        if isinstance(conf, (int, float)):
            conf_score = float(conf)
        elif isinstance(conf, list) and conf:
            conf_score = sum(conf) / len(conf)
        else:
            conf_score = 0.6
        keyword_hits = sum(
            1 for kw in STAGE2_KEYWORDS.get(tool, []) if normalize_text(kw) in q_norm
        )
        label_score = 1.0 if label and normalize_text(label) in q_norm else 0.0
        location_hint = detect_province_in_question(label) or detect_province_in_question(
            question
        )
        loc_score = 0.5 if location_hint else 0.0
        total = conf_score + keyword_hits + label_score + loc_score

        if tool == "small_talk" and len(question) > 20 and keyword_hits == 0:
            continue

        prioritized.append((total, {**sub, "location_hint": location_hint}))

    prioritized.sort(key=lambda x: x[0], reverse=True)
    if not prioritized:
        return []

    top_score = prioritized[0][0]
    threshold = max(0.5 * top_score, 0.8)
    focused = [sub for score, sub in prioritized if score >= threshold]
    if not focused:
        focused = [prioritized[0][1]]
    return focused[:3]


__all__ = [
    "focus_semantic_subgoals",
    "handle_activity",
    "handle_distance",
    "handle_festival",
    "handle_general",
    "handle_nearby",
    "handle_recommend",
    "tool_map",
]
