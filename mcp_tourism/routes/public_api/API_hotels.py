from __future__ import annotations

from fastapi import APIRouter, Query

from .base import run_list_query, wrap_response


router = APIRouter(prefix="/hotels", tags=["Hotels"])


@router.get("", summary="Danh sách khách sạn")
def list_hotels(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    destination_id: int | None = Query(None),
    province_id: int | None = Query(None),
    hotel_id: str | None = Query(None, description="Filter by hotelId/elementId"),
    min_rating: float | None = Query(None, ge=0, le=5),
    max_price: float | None = Query(None, description="Filter by averagePrice"),
    q: str | None = Query(None),
):
    cypher = """
    MATCH (h:Hotel)
    OPTIONAL MATCH (h)-[:IN_DESTINATION]->(d:Destination)
    OPTIONAL MATCH (h)-[:IN_PROVINCE]->(p:Province)
    WITH h, d, p
    WHERE ($destination_id IS NULL OR d.destinationId = $destination_id)
      AND ($province_id IS NULL OR p.provinceId = $province_id)
      AND (
            $hotel_id IS NULL
            OR toString(coalesce(h.hotelId, elementId(h))) = toString($hotel_id)
          )
      AND ($min_rating IS NULL OR coalesce(h.average_rating, 0) >= $min_rating)
      AND ($max_price IS NULL OR coalesce(h.averagePrice, 0) <= $max_price)
      AND ($q IS NULL OR toLower(h.name) CONTAINS toLower($q)
          OR toLower(h.address) CONTAINS toLower($q))
    RETURN {
        id: coalesce(h.hotelId, elementId(h)),
        elementId: elementId(h),
        name: h.name,
        address: h.address,
        latitude: h.latitude,
        longitude: h.longitude,
        averageRating: h.average_rating,
        averagePrice: h.averagePrice,
        destinationId: d.destinationId,
        destination: d.name,
        provinceId: p.provinceId,
        province: p.name
    } AS hotel
    ORDER BY coalesce(h.average_rating, 0) DESC, h.name ASC
    SKIP $skip
    LIMIT $limit
    """


    params = {
        "skip": skip,
        "limit": limit,
        "destination_id": destination_id,
        "province_id": province_id,
        "hotel_id": hotel_id,
        "min_rating": min_rating,
        "max_price": max_price,
        "q": q,
    }

    items = run_list_query(cypher, params, "hotel")
    return wrap_response(items, skip, limit)
