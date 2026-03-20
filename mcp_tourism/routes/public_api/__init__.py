"""Public read-only APIs for website/app consumption."""

from fastapi import APIRouter

from .API_activity import router as activity_router
from .API_contributions import router as contributions_router
from .API_destinations import router as destinations_router
from .API_festival import router as festival_router
from .API_hotels import router as hotels_router
from .API_map import router as map_router
from .API_restaurants import router as restaurants_router
from .API_review import router as review_router


router = APIRouter(prefix="/api", tags=["Tourism API"])

# Each module already sets its own prefix/tag but we keep a shared namespace for clarity.
router.include_router(destinations_router)
router.include_router(festival_router)
router.include_router(activity_router)
router.include_router(hotels_router)
router.include_router(restaurants_router)
router.include_router(map_router)
router.include_router(review_router)
router.include_router(contributions_router)

__all__ = ["router"]
