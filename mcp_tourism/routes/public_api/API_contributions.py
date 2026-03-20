from __future__ import annotations

import json
import sqlite3
import uuid
from datetime import datetime
from typing import List, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, EmailStr, Field

from routes.db_utils import get_db_connection


router = APIRouter(prefix="/contributions", tags=["Contributions"])

ContributionType = Literal["destination", "festival", "activity", "hotel", "restaurant"]
ContributionStatus = Literal["pending", "reviewed", "approved", "rejected"]

DEFAULT_STATUS: ContributionStatus = "pending"
TYPE_ALIASES = {
    "destination": "destination",
    "destinations": "destination",
    "festival": "festival",
    "festivals": "festival",
    "activity": "activity",
    "activities": "activity",
    "hotel": "hotel",
    "hotels": "hotel",
    "restaurant": "restaurant",
    "restaurants": "restaurant",
}

CONTRIBUTIONS_TABLE = """
CREATE TABLE IF NOT EXISTS contributions (
    id TEXT PRIMARY KEY,
    item_type TEXT NOT NULL,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    address TEXT NOT NULL,
    description TEXT,
    image_urls TEXT,
    contact_name TEXT,
    contact_email TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL
)
"""


class ContributionCreate(BaseModel):
    item_type: ContributionType = Field(..., description="Entity type being suggested")
    name: str = Field(..., min_length=1, max_length=255)
    city: str = Field(..., min_length=1, max_length=255)
    address: str = Field(..., min_length=1, max_length=500)
    description: str | None = Field(None, max_length=2000)
    image_urls: List[str] = Field(default_factory=list, description="Optional list of image URLs")
    contact_name: str | None = Field(None, max_length=255)
    contact_email: EmailStr | None = Field(None, description="Optional contact email for follow up")


class ContributionRecord(ContributionCreate):
    id: str
    status: ContributionStatus
    created_at: str


def ensure_contributions_table(conn: sqlite3.Connection) -> None:
    conn.execute(CONTRIBUTIONS_TABLE)
    conn.commit()


def normalize_type(raw_value: str) -> ContributionType:
    resolved = TYPE_ALIASES.get(raw_value.strip().lower()) if raw_value else None
    if not resolved:
        raise HTTPException(status_code=400, detail="Unsupported contribution type provided")
    return resolved  # type: ignore[return-value]


def clean_image_urls(values: List[str]) -> List[str]:
    urls: List[str] = []
    for value in values:
        trimmed = value.strip()
        if trimmed:
            urls.append(trimmed)
        if len(urls) >= 10:
            break
    return urls


@router.post("", response_model=ContributionRecord, status_code=201, summary="Create a contribution proposal")
def create_contribution(payload: ContributionCreate):
    normalized_type = normalize_type(payload.item_type)
    image_urls = clean_image_urls(payload.image_urls)

    conn = get_db_connection()
    ensure_contributions_table(conn)
    cursor = conn.cursor()
    record_id = str(uuid.uuid4())
    created_at = datetime.utcnow().isoformat()
    cursor.execute(
        """
        INSERT INTO contributions (
            id,
            item_type,
            name,
            city,
            address,
            description,
            image_urls,
            contact_name,
            contact_email,
            status,
            created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            record_id,
            normalized_type,
            payload.name.strip(),
            payload.city.strip(),
            payload.address.strip(),
            (payload.description or "").strip() or None,
            json.dumps(image_urls),
            (payload.contact_name or "").strip() or None,
            payload.contact_email,
            DEFAULT_STATUS,
            created_at,
        ),
    )
    conn.commit()
    conn.close()

    return ContributionRecord(
        id=record_id,
        item_type=normalized_type,
        name=payload.name.strip(),
        city=payload.city.strip(),
        address=payload.address.strip(),
        description=(payload.description or "").strip() or None,
        image_urls=image_urls,
        contact_name=(payload.contact_name or "").strip() or None,
        contact_email=payload.contact_email,
        status=DEFAULT_STATUS,
        created_at=created_at,
    )


@router.get("", response_model=List[ContributionRecord], summary="List contribution proposals")
def list_contributions(
    item_type: str | None = Query(None, description="Optional type filter"),
    status: str | None = Query(None, description="Optional status filter"),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
):
    conn = get_db_connection(row_factory=sqlite3.Row)
    ensure_contributions_table(conn)
    cursor = conn.cursor()
    clauses: List[str] = []
    params: List[str | int] = []
    normalized_type: ContributionType | None = None
    normalized_status: ContributionStatus | None = None

    if item_type:
        normalized_type = normalize_type(item_type)
        clauses.append("item_type = ?")
        params.append(normalized_type)
    if status:
        status_value = status.strip().lower()
        valid_statuses = {"pending", "reviewed", "approved", "rejected"}
        if status_value not in valid_statuses:
            raise HTTPException(status_code=400, detail="Unsupported status filter provided")
        normalized_status = status_value  # type: ignore[assignment]
        clauses.append("status = ?")
        params.append(normalized_status)

    query = "SELECT * FROM contributions"
    if clauses:
        query += " WHERE " + " AND ".join(clauses)
    query += " ORDER BY datetime(created_at) DESC LIMIT ? OFFSET ?"
    params.extend([limit, skip])

    cursor.execute(query, params)
    rows = cursor.fetchall()
    conn.close()

    records: List[ContributionRecord] = []
    for row in rows:
        images: List[str] = []
        if row["image_urls"]:
            try:
                decoded = json.loads(row["image_urls"])
                if isinstance(decoded, list):
                    images = [str(url) for url in decoded if isinstance(url, str)]
            except json.JSONDecodeError:
                images = []
        records.append(
            ContributionRecord(
                id=row["id"],
                item_type=row["item_type"],
                name=row["name"],
                city=row["city"],
                address=row["address"],
                description=row["description"],
                image_urls=images,
                contact_name=row["contact_name"],
                contact_email=row["contact_email"],
                status=row["status"],
                created_at=row["created_at"],
            )
        )

    return records


__all__ = ["router"]
