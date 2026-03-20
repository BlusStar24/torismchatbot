from __future__ import annotations

from fastapi import APIRouter, Query

from .base import run_list_query, wrap_response


router = APIRouter(prefix="/activities", tags=["Activities"])


@router.get("", summary="Danh sách hoạt động")
def list_activities(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    destination_id: int | None = Query(None),
    province_id: int | None = Query(None),
    activity_id: str | None = Query(None, description="Filter by activityId/elementId"),
    q: str | None = Query(None),
):
    cypher = """
    MATCH (a:Activity)
    OPTIONAL MATCH (a)-[:AT_DESTINATION]->(d:Destination)
    OPTIONAL MATCH (d)-[:IN_PROVINCE]->(p:Province)
    WITH a, d, p
    WHERE ($destination_id IS NULL OR d.destinationId = $destination_id)
      AND ($province_id IS NULL OR p.provinceId = $province_id)
      AND (
            $activity_id IS NULL
            OR toString(coalesce(a.activityId, elementId(a))) = toString($activity_id)
          )
      AND (
            $q IS NULL 
            OR toLower(a.name) CONTAINS toLower($q)
            OR toLower(a.description) CONTAINS toLower($q)
          )
    RETURN {
        id: coalesce(a.activityId, elementId(a)),
        name: a.name,
        description: a.description,
        destinationId: d.destinationId,
        destination: d.name,
        provinceId: p.provinceId,
        province: p.name,
        latitude: d.latitude,
        longitude: d.longitude,
        address: d.address,
        address_new: d.address_new,
        image_url: a.image_url
    } AS activity
    ORDER BY a.name ASC
    SKIP $skip
    LIMIT $limit
    """

    params = {
        "skip": skip,
        "limit": limit,
        "destination_id": destination_id,
        "province_id": province_id,
        "activity_id": activity_id,
        "q": q,
    }

    items = run_list_query(cypher, params, "activity")
    return wrap_response(items, skip, limit)
