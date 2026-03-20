from __future__ import annotations

from fastapi import APIRouter, Query

from .base import run_list_query, wrap_response


router = APIRouter(prefix="/map", tags=["Map"])


@router.get("", summary="Điểm bản đồ (destinations + thống kê)")
def map_points(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=300),
    province_id: int | None = Query(None),
    region_id: int | None = Query(None),
    q: str | None = Query(None, description="Search destination by name"),
):
    cypher = """
    MATCH (d:Destination)
    OPTIONAL MATCH (d)-[:IN_PROVINCE]->(p:Province)
    OPTIONAL MATCH (d)-[:IN_REGION]->(r:Region)
    WHERE d.latitude IS NOT NULL AND d.longitude IS NOT NULL
    OPTIONAL MATCH (d)<-[:IN_DESTINATION]-(h:Hotel)
    OPTIONAL MATCH (d)<-[:IN_DESTINATION]-(rst:Restaurant)
    OPTIONAL MATCH (d)<-[:IN_DESTINATION]-(act:Activity)
    OPTIONAL MATCH (d)<-[:AT_DESTINATION]-(fes:Festival)
    WITH d, p, r,
         count(DISTINCT h) AS hotelCount,
         count(DISTINCT rst) AS restaurantCount,
         count(DISTINCT act) AS activityCount,
         count(DISTINCT fes) AS festivalCount
    WHERE ($province_id IS NULL OR coalesce(d.province_id, p.provinceId) = $province_id)
      AND ($region_id IS NULL OR coalesce(r.regionId, r.region_id) = $region_id)
      AND ($q IS NULL OR toLower(d.name) CONTAINS toLower($q))
    RETURN {
        id: coalesce(d.destinationId, d.destination_id, elementId(d)),
        name: d.name,
        latitude: d.latitude,
        longitude: d.longitude,
        address: d.address,
        address_new: d.address_new,
        provinceId: coalesce(d.province_id, p.provinceId),
        province: p.name,
        regionId: coalesce(r.regionId, r.region_id),
        region: r.name,
        stats: {
            hotels: hotelCount,
            restaurants: restaurantCount,
            activities: activityCount,
            festivals: festivalCount
        }
    } AS location
    ORDER BY d.name ASC
    SKIP $skip
    LIMIT $limit
    """

    params = {
        "skip": skip,
        "limit": limit,
        "province_id": province_id,
        "region_id": region_id,
        "q": q,
    }

    items = run_list_query(cypher, params, "location")
    return wrap_response(items, skip, limit)
