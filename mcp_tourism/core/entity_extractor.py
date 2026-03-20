"""
Enhanced Entity Extractor for Tourism Chatbot
Extracts entities (destinations, provinces, activities, etc.) from user questions
"""
import json
import re
import unicodedata
from typing import Dict, List, Optional, Tuple
from core.gemini_client import generate_text


def _normalize_text_key(text: str) -> str:
    """Normalize text for comparison (remove accents, punctuation, lower-case)."""
    if not text:
        return ""
    normalized = unicodedata.normalize("NFD", text)
    normalized = "".join(ch for ch in normalized if unicodedata.category(ch) != "Mn")
    normalized = normalized.lower().replace(".", " ")
    normalized = re.sub(r"[^a-z0-9]+", " ", normalized)
    return normalized.strip()


LOCATION_VARIANTS: Dict[str, List[str]] = {
    "Hồ Chí Minh": [
        "Hồ Chí Minh",
        "Thành phố Hồ Chí Minh",
        "TP.HCM",
        "TP HCM",
        "TPHCM",
        "Ho Chi Minh",
        "Ho Chi Minh City",
        "HCM",
        "HCMC",
        "Sai Gon",
        "Sài Gòn",
        "Saigon"
    ],
    "Hà Nội": [
        "Hà Nội",
        "Ha Noi",
        "Thủ đô Hà Nội",
        "Hanoi"
    ],
    "Đà Nẵng": [
        "Đà Nẵng",
        "Da Nang",
        "Thành phố Đà Nẵng"
    ]
}


LOCATION_SYNONYM_MAP: Dict[str, str] = {}
for canonical, variants in LOCATION_VARIANTS.items():
    for variant in variants:
        key = _normalize_text_key(variant)
        if key:
            LOCATION_SYNONYM_MAP[key] = canonical


def normalize_location_value(value: Optional[str]) -> Optional[str]:
    """Normalize a location/province value to canonical form if possible."""
    if not value:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    key = _normalize_text_key(cleaned)
    return LOCATION_SYNONYM_MAP.get(key, cleaned)


def expand_location_variants(value: Optional[str]) -> List[str]:
    """Return list of common variants for a location (canonical first)."""
    normalized_value = normalize_location_value(value)
    if not normalized_value:
        return []
    variants = LOCATION_VARIANTS.get(normalized_value, [normalized_value])
    seen = set()
    ordered: List[str] = []
    for variant in [normalized_value] + variants:
        candidate = variant.strip()
        if not candidate:
            continue
        lower_candidate = candidate.lower()
        if lower_candidate in seen:
            continue
        seen.add(lower_candidate)
        ordered.append(candidate)
    return ordered

# Known entities from Neo4j data
KNOWN_DESTINATIONS = [
    "Hồ Hoàn Kiếm", "Bà Nà Hills", "Hồ Xuân Hương", "Nhà Thờ Đức Bà",
    "Chợ Bến Thành", "Dinh Độc Lập", "Bảo tàng Chứng tích Chiến tranh",
    "Phố cổ Hội An", "Cầu Rồng", "Bãi biển Mỹ Khê", "Vịnh Hạ Long",
    "Phố đi bộ Nguyễn Huệ", "Nhà hát Lớn", "Lăng Bác", "Chùa Một Cột",
    # Thêm các địa điểm phổ biến khác
    "Đầm Sen", "Suối Tiên", "Thảo Cầm Viên", "Bưu điện Trung tâm",
    "Chùa Bà Thiên Hậu", "Chợ Lớn", "Bitexco", "Landmark 81",
    "Cầu Vàng", "Ngũ Hành Sơn", "Sơn Trà", "Cầu Tình Yêu",
    "Hồ Tây", "Văn Miếu", "Hoàng Thành Thăng Long", "Chùa Trấn Quốc",
    "Nhà Bè", "Củ Chi", "Tây Ninh", "Núi Bà Đen"
]

KNOWN_PROVINCES = [
    "Hà Nội", "Ha Noi", "Hồ Chí Minh", "Thành phố Hồ Chí Minh", "TP.HCM", "Ho Chi Minh City",
    "Đà Nẵng", "Da Nang", "Hải Phòng", "Cần Thơ",
    "Đà Lạt", "Nha Trang", "Vũng Tàu", "Phú Quốc", "Sapa",
    "Hội An", "Huế", "Quảng Ninh", "Lâm Đồng", "Khánh Hòa",
    "Bạc Liêu", "Cà Mau", "Sóc Trăng", "An Giang", "Kiên Giang"
]

KNOWN_REGIONS = [
    "Miền Bắc", "Miền Trung", "Miền Nam", "Đồng bằng sông Hồng",
    "Tây Bắc", "Đông Bắc", "Bắc Trung Bộ", "Nam Trung Bộ",
    "Tây Nguyên", "Đông Nam Bộ", "Đồng bằng sông Cửu Long"
]

ACTIVITY_KEYWORDS = [
    "tham quan", "du lịch", "chơi", "vui chơi", "giải trí",
    "trải nghiệm", "khám phá", "leo núi", "bơi lội", "lặn biển",
    "chụp ảnh", "ăn uống", "mua sắm", "dạo phố", "ngắm cảnh"
]

FESTIVAL_KEYWORDS = [
    "lễ hội", "festival", "sự kiện", "tết", "hội",
    "lễ", "ngày lễ", "kỷ niệm", "hội hè"
]

RECOMMEND_KEYWORDS = [
    "gợi ý", "đề xuất", "nên", "khuyên", "recommend",
    "tour", "khách sạn", "nhà hàng", "quán ăn", "resort"
]

NEARBY_KEYWORDS = [
    "gần", "lân cận", "xung quanh", "khu vực", "nearby",
    "quanh đây", "gần đây", "bên cạnh"
]

DISTANCE_KEYWORDS = [
    "khoảng cách", "cách", "bao xa", "xa không", "đi từ", "đến",
    "km", "kilomet", "đường đi", "mất bao lâu", "đi mất", "từ"
]


def extract_entities_simple(question: str) -> Dict[str, Optional[str]]:
    """
    Simple rule-based entity extraction
    Returns: {destination, province, region, month, activity_type}
    """
    q_lower = question.lower()
    normalized_question = _normalize_text_key(question)
    
    # Extract destination
    destination = None
    for dest in KNOWN_DESTINATIONS:
        if dest.lower() in q_lower:
            destination = dest
            break
    
    # 🔧 NEW: Try to extract entity from patterns like "xung quanh X", "gần X"
    if not destination:
        nearby_patterns = [
            r"(?:xung quanh|quanh|gần)\s+([^\s,?!]+(?:\s+[^\s,?!]+)?)",  # "xung quanh đầm sen"
            r"([^\s,?!]+(?:\s+[^\s,?!]+)?)\s+(?:có gì|có những gì)",  # "đầm sen có gì"
        ]
        for pattern in nearby_patterns:
            match = re.search(pattern, q_lower)
            if match:
                candidate = match.group(1).strip()
                # Clean up common words
                stopwords = ["có", "gì", "không", "nào", "hay", "hoặc", "và", "ở", "tại"]
                words = candidate.split()
                cleaned = [w for w in words if w not in stopwords]
                if cleaned:
                    # Capitalize first letter of each word
                    destination = " ".join(w.capitalize() for w in cleaned)
                    break
    
    # Extract province
    province = None
    for prov in KNOWN_PROVINCES:
        # Match exact or with common variations
        patterns = [
            prov.lower(),
            f"ở {prov.lower()}",
            f"tại {prov.lower()}",
            f"đến {prov.lower()}",
        ]
        if any(p in q_lower for p in patterns):
            province = prov
            break

    if not province:
        for key, canonical in LOCATION_SYNONYM_MAP.items():
            if key and key in normalized_question:
                province = canonical
                break

    province = normalize_location_value(province)
    
    # Extract region
    region = None
    for reg in KNOWN_REGIONS:
        if reg.lower() in q_lower:
            region = reg
            break
    
    # Extract month
    month = None
    month_match = re.search(r'tháng\s+(\d{1,2})', q_lower)
    if month_match:
        month = int(month_match.group(1))
    
    # Detect activity type
    activity_type = None
    
    # Check for distance intent first (higher priority)
    distance_patterns = [
        r"từ\s+.+\s+(?:đến|tới)\s+.+",
        r".+\s+cách\s+.+\s+(?:bao|là|khoảng)",
        r"khoảng cách\s+(?:từ\s+)?.+\s+(?:đến|tới|và)\s+.+",
        r"đi từ\s+.+\s+(?:đến|tới)\s+.+",
        r".+\s+(?:bao xa|xa không)",
    ]
    is_distance_query = any(re.search(p, q_lower) for p in distance_patterns)
    
    if is_distance_query or sum(1 for kw in DISTANCE_KEYWORDS if kw in q_lower) >= 2:
        activity_type = "distance"
    elif any(kw in q_lower for kw in FESTIVAL_KEYWORDS):
        activity_type = "festival"
    elif any(kw in q_lower for kw in NEARBY_KEYWORDS):
        # 🔧 Check nearby BEFORE activity/recommend
        activity_type = "nearby"
    elif any(kw in q_lower for kw in ACTIVITY_KEYWORDS):
        activity_type = "activity"
    elif any(kw in q_lower for kw in RECOMMEND_KEYWORDS):
        activity_type = "recommend"
    
    # 🔧 NEW: If question has "ăn uống" or "nghỉ ngơi" with nearby pattern, it's still nearby
    if any(kw in q_lower for kw in ["ăn uống", "nghỉ ngơi", "ăn gì", "ngủ đâu"]):
        if any(kw in q_lower for kw in NEARBY_KEYWORDS):
            activity_type = "nearby"
        elif not activity_type:
            activity_type = "recommend"
    
    # Extract multiple locations for distance queries
    locations: List[str] = []
    for dest in KNOWN_DESTINATIONS:
        if dest.lower() in q_lower:
            locations.append(dest)
    for prov in KNOWN_PROVINCES:
        if prov.lower() in q_lower and prov not in locations:
            locations.append(prov)

    # Add extracted destination to locations if not already there
    if destination and destination not in locations:
        locations.insert(0, destination)

    normalized_locations: List[str] = []
    seen_locations = set()
    for loc in locations:
        normalized = normalize_location_value(loc) or loc
        normalized = normalized.strip()
        if not normalized:
            continue
        key = normalized.lower()
        if key in seen_locations:
            continue
        seen_locations.add(key)
        normalized_locations.append(normalized)
    
    return {
        "destination": destination,
        "province": province,
        "region": region,
        "month": month,
        "activity_type": activity_type,
        "locations": normalized_locations  # List of all found locations
    }


def extract_entities_with_llm(question: str) -> Dict[str, any]:
    """
    LLM-based entity extraction with structured output
    """
    prompt = f"""
Phân tích câu hỏi du lịch và trích xuất thông tin chính xác:

Câu hỏi: "{question}"

Quy tắc:
1. main_entity: Tên địa điểm cụ thể làm trung tâm (Nhà Thờ Đức Bà, Hồ Hoàn Kiếm, Chợ Bến Thành, Bà Nà Hills...)
   - Với câu hỏi "gần X có gì?" → main_entity = X
2. entity_type: Loại entity chính (destination nếu có tên địa điểm, festival nếu hỏi về lễ hội, activity nếu hỏi về hoạt động)
3. location: Tỉnh/thành phố (Hà Nội, TP.HCM, Đà Nẵng, Đà Lạt...)
4. intent_type: Ý định chính:
   - ask: hỏi thông tin chung
   - festival: lễ hội
   - activity: hoạt động
   - recommend: gợi ý
   - nearby: tìm địa điểm gần một vị trí (gần X có gì, xung quanh Y)
   - distance: hỏi khoảng cách giữa 2 địa điểm (từ A đến B, A cách B bao xa)
5. locations: Danh sách TẤT CẢ địa điểm được đề cập
6. search_types: Loại địa điểm muốn tìm (destination, hotel, restaurant, festival, activity)

Trả về JSON:
{{
  "main_entity": "tên địa điểm trung tâm hoặc null",
  "entity_type": "destination|festival|activity|null",
  "location": "tỉnh/thành phố hoặc null",
  "locations": ["địa điểm 1", "địa điểm 2"],
  "month": số tháng (1-12) hoặc null,
  "intent_type": "ask|festival|activity|recommend|nearby|distance",
  "search_types": ["destination", "hotel", "restaurant", "festival"],
  "keywords": ["từ khóa"],
  "is_simple_question": true/false
}}

Ví dụ:
Q: "Nhà Thờ Đức Bà ở đâu?"
A: {{"main_entity": "Nhà Thờ Đức Bà", "entity_type": "destination", "location": null, "locations": ["Nhà Thờ Đức Bà"], "month": null, "intent_type": "ask", "search_types": [], "keywords": ["địa chỉ"], "is_simple_question": true}}

Q: "Gần Chợ Bến Thành có gì?"
A: {{"main_entity": "Chợ Bến Thành", "entity_type": "destination", "location": null, "locations": ["Chợ Bến Thành"], "month": null, "intent_type": "nearby", "search_types": ["destination", "hotel", "restaurant"], "keywords": ["gần", "có gì"], "is_simple_question": true}}

Q: "Gần Nhà Thờ Đức Bà có lễ hội gì không?"
A: {{"main_entity": "Nhà Thờ Đức Bà", "entity_type": "destination", "location": null, "locations": ["Nhà Thờ Đức Bà"], "month": null, "intent_type": "nearby", "search_types": ["festival"], "keywords": ["gần", "lễ hội"], "is_simple_question": true}}

Q: "Khách sạn gần Hồ Hoàn Kiếm"
A: {{"main_entity": "Hồ Hoàn Kiếm", "entity_type": "destination", "location": null, "locations": ["Hồ Hoàn Kiếm"], "month": null, "intent_type": "nearby", "search_types": ["hotel"], "keywords": ["gần", "khách sạn"], "is_simple_question": true}}

Q: "Từ Hồ Hoàn Kiếm đến Nhà Thờ Đức Bà bao xa?"
A: {{"main_entity": null, "entity_type": "destination", "location": null, "locations": ["Hồ Hoàn Kiếm", "Nhà Thờ Đức Bà"], "month": null, "intent_type": "distance", "search_types": [], "keywords": ["khoảng cách", "bao xa"], "is_simple_question": true}}

Q: "Lễ hội tháng 3 ở TP.HCM"
A: {{"main_entity": null, "entity_type": "festival", "location": "TP.HCM", "locations": ["TP.HCM"], "month": 3, "intent_type": "festival", "search_types": ["festival"], "keywords": ["lễ hội", "tháng 3"], "is_simple_question": true}}

Chỉ trả về JSON, không giải thích thêm.
""".strip()
    
    try:
        text = generate_text(prompt, temperature=0.1, max_output_tokens=512)
        if not text:
            return {}
        
        # Clean response
        text = text.strip()
        if text.startswith("```json"):
            text = text[7:]
        if text.startswith("```"):
            text = text[3:]
        if text.endswith("```"):
            text = text[:-3]
        text = text.strip()
        
        # Parse JSON with robust extraction
        data = _extract_json_robust(text)
        return data if data else {}
    except Exception as e:
        print(f"⚠️ LLM entity extraction failed: {e}")
        return {}


def _extract_json_robust(text: str) -> dict:
    """
    Robust JSON extraction from LLM response.
    """
    if not text:
        return {}
    
    # 1. Try direct parse first
    try:
        return json.loads(text.strip())
    except json.JSONDecodeError:
        pass
    
    # 2. Find the outermost { } pair with balanced braces
    brace_count = 0
    start_idx = -1
    end_idx = -1
    
    for i, char in enumerate(text):
        if char == '{':
            if brace_count == 0:
                start_idx = i
            brace_count += 1
        elif char == '}':
            brace_count -= 1
            if brace_count == 0 and start_idx != -1:
                end_idx = i + 1
                break
    
    if start_idx != -1 and end_idx != -1:
        json_str = text[start_idx:end_idx]
        try:
            return json.loads(json_str)
        except json.JSONDecodeError:
            # Try to fix common JSON issues - trailing commas
            json_str = re.sub(r',\s*([}\]])', r'\1', json_str)
            try:
                return json.loads(json_str)
            except json.JSONDecodeError:
                pass
    
    return {}


def extract_entities(question: str, use_llm: bool = True) -> Dict[str, any]:
    """
    Combined entity extraction: rule-based + LLM
    """
    # Always get rule-based extraction first (reliable fallback)
    simple = extract_entities_simple(question)
    
    # If LLM is enabled, try to get LLM results
    llm_result = {}
    if use_llm:
        try:
            llm_result = extract_entities_with_llm(question)
        except Exception as e:
            print(f"⚠️ LLM entity extraction failed: {e}")
            llm_result = {}
    
    # Merge results: LLM takes priority, but fallback to simple
    if llm_result:
        # Merge locations from both sources
        llm_locations = llm_result.get("locations", [])
        simple_locations = simple.get("locations", [])
        merged_locations_raw = [loc for loc in llm_locations + simple_locations if loc]
        merged_locations: List[str] = []
        seen = set()
        for loc in merged_locations_raw:
            normalized = normalize_location_value(loc) or str(loc).strip()
            if not normalized:
                continue
            key = normalized.lower()
            if key in seen:
                continue
            seen.add(key)
            merged_locations.append(normalized)

        normalized_location = normalize_location_value(
            llm_result.get("location") or simple.get("province")
        )

        return {
            "main_entity": llm_result.get("main_entity") or simple.get("destination"),
            "entity_type": llm_result.get("entity_type") or ("destination" if simple.get("destination") else None),
            "location": normalized_location,
            "locations": merged_locations,
            "region": simple.get("region"),
            "month": llm_result.get("month") or simple.get("month"),
            "intent_type": llm_result.get("intent_type") or simple.get("activity_type") or "ask",
            "search_types": llm_result.get("search_types", []),
            "keywords": llm_result.get("keywords", []),
            "is_simple_question": llm_result.get("is_simple_question", True),
            # Keep simple extraction for reference
            "_simple": simple
        }
    
    # Fallback to simple only (when LLM fails or is disabled)
    print(f"🔧 [Entity] Using rule-based extraction: {simple}")
    
    # Infer search_types from activity_type
    search_types = []
    activity_type = simple.get("activity_type")
    if activity_type == "nearby":
        search_types = ["destination", "hotel", "restaurant"]
    elif activity_type == "recommend":
        search_types = ["hotel", "restaurant"]
    elif activity_type == "festival":
        search_types = ["festival"]
    elif activity_type == "activity":
        search_types = ["activity"]
    
    normalized_location = normalize_location_value(simple.get("province"))

    return {
        "main_entity": simple.get("destination"),
        "entity_type": "destination" if simple.get("destination") else None,
        "location": normalized_location,
        "locations": simple.get("locations", []),
        "region": simple.get("region"),
        "month": simple.get("month"),
        "intent_type": activity_type or "ask",
        "search_types": search_types,
        "keywords": [],
        "is_simple_question": True,
        "_simple": simple
    }


def build_cypher_query(entities: Dict[str, any], intent: str) -> Tuple[str, Dict[str, any]]:
    """
    Build Cypher query based on extracted entities and intent
    """
    main_entity = entities.get("main_entity")
    location = entities.get("location")
    location_variants = expand_location_variants(location)
    month = entities.get("month")
    intent_type = entities.get("intent_type", intent)

    location_with_clause = (
        "WITH CASE\n"
        "    WHEN $location_variants IS NOT NULL AND size($location_variants) > 0 THEN $location_variants\n"
        "    WHEN $location IS NOT NULL THEN [$location]\n"
        "    ELSE []\n"
        "END AS locationList"
    )

    def location_condition(alias: str) -> str:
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
    
    # Query for specific destination
    if main_entity and intent_type == "ask":
        query = """
        MATCH (d:Destination)
        WHERE toLower(d.name) CONTAINS toLower($entity)
        OPTIONAL MATCH (d)-[:IN_PROVINCE]->(p:Province)
        OPTIONAL MATCH (d)-[:IN_REGION]->(r:Region)
        RETURN d.name AS name,
               d.description AS description,
               d.address AS address,
               d.address_new AS address_new,
               d.category AS category,
               p.name AS province,
               r.name AS region
        LIMIT 5
        """
        params = {"entity": main_entity}
        return query, params
    
    # Query for festivals
    if intent_type == "festival":
        query = f"""
        {location_with_clause}
        MATCH (f:Festival)
        WHERE ($month IS NULL OR f.month CONTAINS toString($month) OR f.month CONTAINS 'Tháng ' + toString($month))
          AND {location_condition('f')}
        OPTIONAL MATCH (f)-[:IN_PROVINCE]->(p:Province)
        RETURN f.name AS name,
               f.description AS description,
               f.month AS month,
               p.name AS province
        LIMIT 10
        """
        params = {"month": month, "location": location, "location_variants": location_variants}
        return query, params
    
    # Query for activities
    if intent_type == "activity":
        query = f"""
        {location_with_clause}
        MATCH (a:Activity)
        WHERE {location_condition('a')}
        OPTIONAL MATCH (a)-[:IN_PROVINCE]->(p:Province)
        RETURN a.name AS name,
               a.description AS description,
               a.category AS category,
               p.name AS province
        LIMIT 10
        """
        params = {"location": location, "location_variants": location_variants}
        return query, params
    
    # Default: search destinations by location
    query = f"""
    {location_with_clause}
    MATCH (d:Destination)
    WHERE {location_condition('d')}
    OPTIONAL MATCH (d)-[:IN_PROVINCE]->(p:Province)
    RETURN d.name AS name,
           d.description AS description,
           d.address AS address,
           d.address_new AS address_new,
           d.category AS category,
           p.name AS province
    LIMIT 10
    """
    params = {"location": location, "location_variants": location_variants}
    return query, params


__all__ = [
    "extract_entities",
    "extract_entities_simple",
    "extract_entities_with_llm",
    "build_cypher_query"
]
