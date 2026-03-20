from __future__ import annotations

from fastapi import APIRouter, Query

from .base import run_list_query, wrap_response


router = APIRouter(prefix="/festivals", tags=["Festivals"])


@router.get("", summary="Danh sách lễ hội")
def list_festivals(
    skip: int = Query(0, ge=0),
    limit: int = Query(400, ge=1, le=200),
    province_id: int | None = Query(None),
    destination_id: int | None = Query(None),
    month: str | None = Query(None, description="Filter by month text"),
    festival_id: str | None = Query(None, description="Filter by festivalId/elementId"),
    q: str | None = Query(None, description="Search by name/description"),
):
    cypher = """
    MATCH (f:Festival)
    OPTIONAL MATCH (f)-[:AT_DESTINATION]->(d:Destination)
    OPTIONAL MATCH (d)-[:IN_PROVINCE]->(p:Province)
    WITH f, d, p
    WHERE ($province_id IS NULL OR p.provinceId = $province_id)
      AND ($destination_id IS NULL OR d.destinationId = $destination_id)
      AND ($month IS NULL OR toLower(f.month) CONTAINS toLower($month))
      AND (
            $festival_id IS NULL
            OR toString(coalesce(f.festivalId, elementId(f))) = toString($festival_id)
          )
      AND ($q IS NULL
          OR toLower(f.name) CONTAINS toLower($q)
          OR toLower(f.description) CONTAINS toLower($q))
    RETURN {
        id: coalesce(f.festivalId, elementId(f)),
        name: f.name,
        description: f.description,
        month: f.month,
        destinationId: d.destinationId,
        destination: d.name,
        provinceId: p.provinceId,
        province: p.name,
        latitude: d.latitude,
        longitude: d.longitude,
        address: d.address,
        address_new: d.address_new,
        image_url: f.`url-image`
    } AS festival
    ORDER BY f.month ASC, f.name ASC
    SKIP $skip
    LIMIT $limit
    """

    params = {
        "skip": skip,
        "limit": limit,
        "province_id": province_id,
        "destination_id": destination_id,
        "month": month,
        "festival_id": festival_id,
        "q": q,
    }

    items = run_list_query(cypher, params, "festival")
    return wrap_response(items, skip, limit)
