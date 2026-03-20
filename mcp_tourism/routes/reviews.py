"""Lightweight reviews backend for destinations."""

from __future__ import annotations

import json
import os
import sqlite3
import uuid
from datetime import datetime
from typing import Any, Dict, List, Literal, cast
import logging

import requests
from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field, condecimal

from routes.db_utils import ensure_column, get_db_connection

logger = logging.getLogger("reviews")

router = APIRouter(prefix="/reviews", tags=["Reviews"])
api_router = APIRouter(prefix="/api/reviews", tags=["Reviews"])

DEFAULT_TARGET_TYPE = "destination"
TARGET_TYPE_ALIASES = {
    "destination": DEFAULT_TARGET_TYPE,
    "destinations": DEFAULT_TARGET_TYPE,
    "festival": "festival",
    "festivals": "festival",
    "activity": "activity",
    "activities": "activity",
    "hotel": "hotel",
    "hotels": "hotel",
    "restaurant": "restaurant",
    "restaurants": "restaurant",
}
ReviewTargetType = Literal["destination", "festival", "activity", "hotel", "restaurant"]

REVIEWS_TABLE = """
CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    destination_id INTEGER NOT NULL,
    rating REAL NOT NULL,
    title TEXT,
    comment TEXT,
    photos TEXT,
    user_id TEXT,
    created_at TEXT NOT NULL,
    target_type TEXT NOT NULL DEFAULT 'destination',
    target_id TEXT,
    target_name TEXT
)
"""


class PhotoMeta(BaseModel):
    public_id: str
    url: str
    caption: str | None = None


class ReviewCreate(BaseModel):
    destination_id: int | None = Field(None, ge=1)
    target_type: str | None = Field(
        None,
        description="Entity type for this review (destination, festival, activity, hotel, restaurant)",
    )
    target_id: str | None = Field(None, description="Entity identifier that this review targets")
    target_name: str | None = Field(None, description="Optional human-readable name of the target entity")
    rating: condecimal(gt=-1, lt=6)
    title: str | None = None
    comment: str | None = None
    user_id: str | None = None
    photos: List[PhotoMeta] | None = None


class ReviewRecord(BaseModel):
    id: str
    destination_id: int
    target_type: ReviewTargetType
    target_id: str
    target_name: str | None = None
    rating: float
    title: str | None = None
    comment: str | None = None
    user_id: str | None = None
    photos: List[PhotoMeta]
    created_at: str


class CloudinaryUploadResponse(BaseModel):
    public_id: str
    url: str
    secure_url: str
    width: int | None
    height: int | None
    bytes: int | None


def ensure_reviews_table(conn: sqlite3.Connection) -> None:
    cursor = conn.cursor()
    cursor.execute(REVIEWS_TABLE)
    ensure_column(conn, "reviews", "photos", "TEXT")
    ensure_column(conn, "reviews", "target_type", "TEXT")
    ensure_column(conn, "reviews", "target_id", "TEXT")
    ensure_column(conn, "reviews", "target_name", "TEXT")
    cursor.execute(
        """
        UPDATE reviews
        SET target_type = ?
        WHERE target_type IS NULL OR TRIM(target_type) = ''
        """,
        (DEFAULT_TARGET_TYPE,),
    )
    cursor.execute(
        """
        UPDATE reviews
        SET target_id = CAST(destination_id AS TEXT)
        WHERE (target_id IS NULL OR TRIM(target_id) = '')
          AND destination_id IS NOT NULL
        """
    )
    conn.commit()


def normalize_target_type(raw_value: str | None, *, fallback_destination: bool = False) -> ReviewTargetType:
    if raw_value:
        resolved = TARGET_TYPE_ALIASES.get(raw_value.strip().lower())
        if resolved:
            return resolved  # type: ignore[return-value]
    if fallback_destination:
        return DEFAULT_TARGET_TYPE
    raise HTTPException(status_code=400, detail="Unsupported target_type provided")


def resolve_target_details(payload: ReviewCreate) -> tuple[ReviewTargetType, str, int, str | None]:
    fallback_destination = payload.destination_id is not None or not payload.target_type
    target_type = normalize_target_type(payload.target_type, fallback_destination=fallback_destination)
    raw_target_id = payload.target_id
    target_id = str(raw_target_id).strip() if raw_target_id is not None else None
    if not target_id and payload.destination_id is not None:
        target_id = str(payload.destination_id)
    if not target_id:
        raise HTTPException(status_code=400, detail="target_id is required for reviews")

    destination_id_value: int
    if target_type == "destination":
        resolved_destination_id = payload.destination_id
        if resolved_destination_id is None:
            try:
                resolved_destination_id = int(target_id)
            except (ValueError, TypeError) as exc:
                raise HTTPException(status_code=400, detail="destination_id must be numeric") from exc
        destination_id_value = resolved_destination_id
    else:
        destination_id_value = payload.destination_id or 0

    return target_type, target_id, destination_id_value, payload.target_name


@router.post("", response_model=ReviewRecord, status_code=201)
def create_review(payload: ReviewCreate):
    target_type, target_id, destination_id_value, target_name = resolve_target_details(payload)
    logger.info(
        "[reviews] create payload: target_type=%s target_id=%s rating=%s title=%s",
        target_type,
        target_id,
        payload.rating,
        payload.title,
    )
    conn = get_db_connection()
    ensure_reviews_table(conn)
    cursor = conn.cursor()
    review_id = str(uuid.uuid4())
    created_at = datetime.utcnow().isoformat()
    photos_payload = json.dumps([photo.dict() for photo in payload.photos]) if payload.photos else "[]"
    cursor.execute(
        """
        INSERT INTO reviews (
            id,
            destination_id,
            rating,
            title,
            comment,
            photos,
            user_id,
            created_at,
            target_type,
            target_id,
            target_name
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            review_id,
            destination_id_value,
            float(payload.rating),
            payload.title,
            payload.comment,
            photos_payload,
            payload.user_id,
            created_at,
            target_type,
            target_id,
            target_name,
        ),
    )
    conn.commit()
    conn.close()

    record = ReviewRecord(
        id=review_id,
        destination_id=destination_id_value,
        target_type=target_type,
        target_id=target_id,
        target_name=target_name,
        rating=float(payload.rating),
        title=payload.title,
        comment=payload.comment,
        user_id=payload.user_id,
        photos=json.loads(photos_payload),
        created_at=created_at,
    )
    logger.info("[reviews] created id=%s", review_id)
    return record


@router.get("", response_model=List[ReviewRecord])
def list_reviews(
    destination_id: int | None = Query(None, description="Filter by destination_id (legacy helper)"),
    target_type: str | None = Query(None, description="Filter by entity type"),
    target_id: str | None = Query(None, description="Filter by entity identifier"),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=200),
):
    conn = get_db_connection(row_factory=sqlite3.Row)
    ensure_reviews_table(conn)
    cursor = conn.cursor()
    base_query = "SELECT * FROM reviews"
    params: List[Any] = []
    clauses: List[str] = []
    normalized_target_type = normalize_target_type(target_type, fallback_destination=False) if target_type else None
    if destination_id is not None:
        clauses.append("target_type = ? AND target_id = ?")
        params.extend([DEFAULT_TARGET_TYPE, str(destination_id)])
    if normalized_target_type:
        clauses.append("target_type = ?")
        params.append(normalized_target_type)
    if target_id:
        clauses.append("target_id = ?")
        params.append(str(target_id))
    if clauses:
        base_query += " WHERE " + " AND ".join(clauses)
    base_query += " ORDER BY created_at DESC LIMIT ? OFFSET ?"
    params.extend([limit, skip])
    cursor.execute(base_query, params)
    records = cursor.fetchall()
    conn.close()

    result: List[ReviewRecord] = []
    for row in records:
        photos: List[Dict[str, Any]] = []
        if row["photos"]:
            try:
                photos = json.loads(row["photos"])
            except Exception:  # pragma: no cover
                photos = []
        row_target_type = cast(
            ReviewTargetType,
            TARGET_TYPE_ALIASES.get((row["target_type"] or DEFAULT_TARGET_TYPE).strip().lower(), DEFAULT_TARGET_TYPE),
        )
        result.append(
            ReviewRecord(
                id=row["id"],
                destination_id=row["destination_id"],
                target_type=row_target_type,
                target_id=str(row["target_id"] or row["destination_id"]),
                target_name=row["target_name"],
                rating=row["rating"],
                title=row["title"],
                comment=row["comment"],
                user_id=row["user_id"],
                photos=photos,
                created_at=row["created_at"],
            )
        )
    logger.info(
        "[reviews] list filters destination_id=%s target_type=%s target_id=%s count=%s",
        destination_id,
        normalized_target_type,
        target_id,
        len(result),
    )
    return result


@router.post("/upload", response_model=CloudinaryUploadResponse)
async def upload_photo(
    file: UploadFile = File(...),
    folder: str | None = Form(None),
    upload_preset: str | None = Form(None),
    upload_preset_override: str | None = Form(None),
):
    logger.info("[reviews] upload_photo filename=%s folder=%s", file.filename, folder)
    cloud = os.getenv("CLOUDINARY_CLOUD_NAME")
    resolved_upload_preset = upload_preset_override or upload_preset or os.getenv("CLOUDINARY_UPLOAD_PRESET", "ml_default")
    if not cloud:
        raise HTTPException(status_code=400, detail="CLOUDINARY_CLOUD_NAME is not configured")
    if not resolved_upload_preset:
        raise HTTPException(status_code=400, detail="CLOUDINARY_UPLOAD_PRESET is not configured")

    url = f"https://api.cloudinary.com/v1_1/{cloud}/image/upload"

    # Align payload with unsigned upload via preset (matches the provided curl)
    payload: Dict[str, str] = {"upload_preset": resolved_upload_preset}
    if folder:
        payload["folder"] = folder

    files = {"file": (file.filename, await file.read(), file.content_type or "application/octet-stream")}
    try:
        response = requests.post(
            url,
            data=payload,
            files=files,
            timeout=30,
            allow_redirects=True,
            verify=True,
            headers={"User-Agent": "Mozilla/5.0"},
        )
    except requests.RequestException as exc:  # pragma: no cover
        raise HTTPException(status_code=502, detail={"message": "Cloudinary upload failed", "reason": str(exc)})

    if not response.ok:
        try:
            error_detail = response.json()
        except Exception:  # pragma: no cover
            error_detail = response.text
        raise HTTPException(status_code=502, detail={"message": "Cloudinary upload failed", "reason": error_detail})

    data = response.json()
    logger.info("[reviews] upload success public_id=%s", data.get("public_id"))
    return CloudinaryUploadResponse(
        public_id=data.get("public_id", ""),
        url=data.get("url", ""),
        secure_url=data.get("secure_url", ""),
        width=data.get("width"),
        height=data.get("height"),
        bytes=data.get("bytes"),
    )


api_router.add_api_route(
    "",
    create_review,
    methods=["POST"],
    response_model=ReviewRecord,
    status_code=201,
)

api_router.add_api_route(
    "/upload",
    upload_photo,
    methods=["POST"],
    response_model=CloudinaryUploadResponse,
)

api_router.add_api_route(
    "",
    list_reviews,
    methods=["GET"],
    response_model=List[ReviewRecord],
)

__all__ = ["router", "api_router"]
