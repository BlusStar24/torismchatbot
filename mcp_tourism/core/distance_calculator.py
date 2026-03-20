# ================================================================
# distance_calculator.py
# 🗺️ Tính khoảng cách đường bộ giữa 2 địa điểm bằng OSRM API (OpenStreetMap)
# ================================================================
import requests
import logging
import math
from typing import Dict, Any, Optional, Tuple, List

logger = logging.getLogger(__name__)

# OSRM Public API (free, no API key required)
OSRM_BASE_URL = "https://router.project-osrm.org"


def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """
    Tính khoảng cách đường chim bay (km) giữa 2 tọa độ
    Dùng làm fallback khi OSRM không khả dụng
    """
    R = 6371  # Bán kính Trái Đất (km)
    
    lat1_rad = math.radians(lat1)
    lat2_rad = math.radians(lat2)
    delta_lat = math.radians(lat2 - lat1)
    delta_lon = math.radians(lon2 - lon1)
    
    a = math.sin(delta_lat/2)**2 + math.cos(lat1_rad) * math.cos(lat2_rad) * math.sin(delta_lon/2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    
    return R * c


def get_route_distance(
    origin_lat: float, 
    origin_lon: float, 
    dest_lat: float, 
    dest_lon: float,
    profile: str = "driving"
) -> Dict[str, Any]:
    """
    Lấy khoảng cách và thời gian đi đường bộ từ OSRM API
    
    Args:
        origin_lat, origin_lon: Tọa độ điểm xuất phát
        dest_lat, dest_lon: Tọa độ điểm đến
        profile: Loại phương tiện ("driving", "walking", "cycling")
    
    Returns:
        Dict với distance_km, duration_minutes, route_summary
    """
    try:
        # OSRM API format: /route/v1/{profile}/{lon1},{lat1};{lon2},{lat2}
        url = f"{OSRM_BASE_URL}/route/v1/{profile}/{origin_lon},{origin_lat};{dest_lon},{dest_lat}"
        params = {
            "overview": "simplified",
            "geometries": "geojson",
            "steps": "false"
        }
        
        logger.info(f"🗺️ Calling OSRM API: {url}")
        response = requests.get(url, params=params, timeout=10)
        response.raise_for_status()
        
        data = response.json()
        
        if data.get("code") != "Ok":
            logger.warning(f"⚠️ OSRM returned non-OK: {data.get('code')}")
            # Fallback to haversine
            straight_distance = haversine_distance(origin_lat, origin_lon, dest_lat, dest_lon)
            return {
                "success": True,
                "distance_km": round(straight_distance * 1.3, 2),  # Estimate road distance
                "duration_minutes": round(straight_distance * 1.3 / 50 * 60, 0),  # ~50km/h average
                "route_type": "estimated",
                "note": "Ước tính dựa trên đường chim bay"
            }
        
        route = data["routes"][0]
        distance_m = route["distance"]
        duration_s = route["duration"]
        
        return {
            "success": True,
            "distance_km": round(distance_m / 1000, 2),
            "duration_minutes": round(duration_s / 60, 0),
            "route_type": profile,
            "straight_line_km": round(haversine_distance(origin_lat, origin_lon, dest_lat, dest_lon), 2)
        }
        
    except requests.exceptions.Timeout:
        logger.error("⏱️ OSRM API timeout")
        straight_distance = haversine_distance(origin_lat, origin_lon, dest_lat, dest_lon)
        return {
            "success": True,
            "distance_km": round(straight_distance * 1.3, 2),
            "duration_minutes": round(straight_distance * 1.3 / 50 * 60, 0),
            "route_type": "estimated",
            "note": "API timeout - ước tính dựa trên đường chim bay"
        }
        
    except Exception as e:
        logger.error(f"❌ OSRM API error: {e}")
        straight_distance = haversine_distance(origin_lat, origin_lon, dest_lat, dest_lon)
        return {
            "success": False,
            "distance_km": round(straight_distance * 1.3, 2),
            "duration_minutes": round(straight_distance * 1.3 / 50 * 60, 0),
            "route_type": "fallback",
            "error": str(e)
        }


def get_nearby_places(
    center_lat: float,
    center_lon: float,
    places: List[Dict[str, Any]],
    max_distance_km: float = 50
) -> List[Dict[str, Any]]:
    """
    Tìm các địa điểm gần một tọa độ trung tâm
    
    Args:
        center_lat, center_lon: Tọa độ trung tâm
        places: Danh sách địa điểm với latitude, longitude
        max_distance_km: Khoảng cách tối đa (km)
    
    Returns:
        Danh sách địa điểm đã sắp xếp theo khoảng cách
    """
    results = []
    
    for place in places:
        lat = place.get("latitude") or place.get("lat")
        lon = place.get("longitude") or place.get("lon")
        
        if lat is None or lon is None:
            continue
            
        distance = haversine_distance(center_lat, center_lon, lat, lon)
        
        if distance <= max_distance_km:
            results.append({
                **place,
                "distance_km": round(distance, 2)
            })
    
    # Sort by distance
    results.sort(key=lambda x: x["distance_km"])
    return results


def format_duration(minutes: float) -> str:
    """Format thời gian đi đường"""
    if minutes < 60:
        return f"{int(minutes)} phút"
    hours = int(minutes // 60)
    mins = int(minutes % 60)
    if mins == 0:
        return f"{hours} giờ"
    return f"{hours} giờ {mins} phút"


def format_distance_response(
    origin_name: str,
    dest_name: str,
    route_info: Dict[str, Any]
) -> str:
    """
    Format kết quả khoảng cách thành câu trả lời tự nhiên
    """
    distance = route_info.get("distance_km", 0)
    duration = route_info.get("duration_minutes", 0)
    route_type = route_info.get("route_type", "driving")
    
    duration_str = format_duration(duration)
    
    if route_type == "estimated" or route_type == "fallback":
        return (
            f"📍 Khoảng cách từ **{origin_name}** đến **{dest_name}**:\n"
            f"🚗 Ước tính: ~{distance} km\n"
            f"⏱️ Thời gian di chuyển: ~{duration_str}\n"
            f"ℹ️ _Lưu ý: Đây là ước tính, khoảng cách thực tế có thể khác._"
        )
    
    straight_line = route_info.get("straight_line_km")
    extra = f"\n📐 Đường chim bay: {straight_line} km" if straight_line else ""
    
    return (
        f"📍 Khoảng cách từ **{origin_name}** đến **{dest_name}**:\n"
        f"🚗 Đường bộ: {distance} km\n"
        f"⏱️ Thời gian di chuyển: ~{duration_str}"
        f"{extra}"
    )
