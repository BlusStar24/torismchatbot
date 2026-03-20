from __future__ import annotations

from fastapi import APIRouter, Query

from .base import run_list_query, wrap_response


router = APIRouter(prefix="/reviews", tags=["Reviews"])


@router.get("", summary="Danh sách đánh giá (review)")
def list_reviews(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    source: str | None = Query(None, description="Filter by source type (Review/Restaurant)"),
    destination_id: int | None = Query(None),
    q: str | None = Query(None),
):
    cypher = """
    MATCH (r:Restaurant)
    WHERE r.average_rating IS NOT NULL
      AND ($destination_id IS NULL OR coalesce(r.destinationId, r.destination_id) = $destination_id)
    OPTIONAL MATCH (d:Destination)
      WHERE coalesce(d.destinationId, d.destination_id, elementId(d)) = coalesce(r.destinationId, r.destination_id)
    WITH r, d
    WITH {
        id: coalesce(r.restaurantId, r.restaurant_id, elementId(r)),
        name: r.name,
        content: coalesce(r.description, 'Nhà hàng ' + r.name),
        rating: r.average_rating,
        source: 'Restaurant',
        destinationId: coalesce(r.destinationId, r.destination_id, d.destinationId, d.destination_id, elementId(d)),
        destination: d.name,
        targetType: 'Restaurant'
    } AS review
    WHERE ($source IS NULL OR review.source = $source)
      AND ($q IS NULL OR toLower(review.name) CONTAINS toLower($q)
           OR toLower(review.content) CONTAINS toLower($q))
    RETURN review
    ORDER BY coalesce(review.rating, 0) DESC, review.name ASC
    SKIP $skip
    LIMIT $limit
    """

    params = {
        "skip": skip,
        "limit": limit,
        "destination_id": destination_id,
        "source": source,
        "q": q,
    }

    items = run_list_query(cypher, params, "review")
    return wrap_response(items, skip, limit)
