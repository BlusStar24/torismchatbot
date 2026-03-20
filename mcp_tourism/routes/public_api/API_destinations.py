from __future__ import annotations

from fastapi import APIRouter, Query

from .base import run_list_query, wrap_response


router = APIRouter(prefix="/destinations", tags=["Destinations"])


@router.get("", summary="Danh sách điểm đến")
def list_destinations(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    province_id: int | None = Query(None, description="Filter by provinceId/province_id"),
    region_id: int | None = Query(None, description="Filter by regionId/region_id"),
    destination_id: int | None = Query(None, description="Filter by cụ thể DestinationId"),
    category: str | None = Query(None, description="Filter by category text"),
    q: str | None = Query(None, description="Free-text search by name/description"),
):
    cypher = """
        MATCH (d:Destination)
        OPTIONAL MATCH (d)-[:IN_PROVINCE]->(p:Province)
        OPTIONAL MATCH (p)-[:IN_REGION]->(r:Region)
        WITH d, p, r

        WHERE ($province_id IS NULL OR p.provinceId = $province_id)
        AND ($region_id IS NULL OR r.regionId = $region_id)
        AND ($destination_id IS NULL OR d.destinationId = $destination_id)
        AND ($category IS NULL OR toLower(d.category) CONTAINS toLower($category))
        AND (
                $q IS NULL 
                OR toLower(d.name) CONTAINS toLower($q)
                OR toLower(d.description) CONTAINS toLower($q)
            )

        RETURN {
            id: coalesce(d.destinationId, d.destination_id),
            elementId: elementId(d),
            name: d.name,
            category: d.category,
            description: d.description,
            address: d.address,
            address_new: d.address_new,
            latitude: d.latitude,
            longitude: d.longitude,
            provinceId: p.provinceId,
            province: p.name,
            regionId: r.regionId,
            region: r.name,
            image_url: d.image_url
        } AS destination

        ORDER BY d.name ASC
        SKIP $skip
        LIMIT $limit
        """

    params = {
        "skip": skip,
        "limit": limit,
        "province_id": province_id,
        "region_id": region_id,
        "category": category,
        "destination_id": destination_id,
        "q": q,
    }

    items = run_list_query(cypher, params, "destination")
    return wrap_response(items, skip, limit)
