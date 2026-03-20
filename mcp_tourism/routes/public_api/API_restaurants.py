from __future__ import annotations

from fastapi import APIRouter, Query

from .base import run_list_query, wrap_response


router = APIRouter(prefix="/restaurants", tags=["Restaurants"])


@router.get("", summary="Danh sách nhà hàng")
def list_restaurants(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    destination_id: int | None = Query(None),
    province_id: int | None = Query(None),
    restaurant_id: str | None = Query(None, description="Filter by restaurantId/elementId"),
    cuisine: str | None = Query(None),
    category: str | None = Query(None),
    min_rating: float | None = Query(None, ge=0, le=5),
    q: str | None = Query(None),
):
    cypher = """
        MATCH (r:Restaurant)
        OPTIONAL MATCH (r)-[:IN_DESTINATION]->(d:Destination)
        OPTIONAL MATCH (r)-[:IN_PROVINCE]->(p:Province)
        WITH r, d, p

        WHERE ($destination_id IS NULL OR d.destinationId = $destination_id)
        AND ($province_id IS NULL OR p.provinceId = $province_id)
        AND ($cuisine IS NULL OR toLower(r.cuisine) CONTAINS toLower($cuisine))
        AND ($category IS NULL OR toLower(r.category) CONTAINS toLower($category))
        AND ($min_rating IS NULL OR coalesce(r.average_rating, 0) >= $min_rating)
        AND (
              $restaurant_id IS NULL
              OR toString(coalesce(r.restaurantId, elementId(r))) = toString($restaurant_id)
            )
        AND (
                $q IS NULL 
                OR toLower(r.name) CONTAINS toLower($q)
                OR toLower(r.description) CONTAINS toLower($q)
            )

        RETURN {
            id: coalesce(r.restaurantId, elementId(r)),
            elementId: elementId(r),
            name: r.name,
            description: r.description,
            cuisine: r.cuisine,
            category: r.category,
            address: r.address,
            city: r.city,
            averageRating: r.average_rating,
            averagePrice: r.average_price,
            destinationId: d.destinationId,
            destination: d.name,
            provinceId: p.provinceId,
            province: p.name,
            image_url: r.`url-image`
        } AS restaurant

        ORDER BY coalesce(r.average_rating, 0) DESC, r.name ASC
        SKIP $skip
        LIMIT $limit
        """


    params = {
        "skip": skip,
        "limit": limit,
        "destination_id": destination_id,
        "province_id": province_id,
        "restaurant_id": restaurant_id,
        "cuisine": cuisine,
        "category": category,
        "min_rating": min_rating,
        "q": q,
    }

    items = run_list_query(cypher, params, "restaurant")
    return wrap_response(items, skip, limit)
