"""Shared helpers for the public tourism API modules."""

from __future__ import annotations

from typing import Any, Dict, List

from fastapi import HTTPException

from core.neo4j_client import run_cypher


def run_list_query(query: str, params: Dict[str, Any], alias: str) -> List[Dict[str, Any]]:
    """Execute a Cypher query via the MCP Neo4j bridge and unwrap the alias."""
    records = run_cypher(query, params or {})
    if records is None:
        raise HTTPException(status_code=502, detail="Failed to fetch data from Neo4j")

    items: List[Dict[str, Any]] = []
    for row in records:
        value: Any | None = None
        if isinstance(row, dict):
            value = (
                row.get(alias)
                or row.get(alias.capitalize())
                or row.get(alias.upper())
            )
            if value is None and len(row) == 1:
                value = next(iter(row.values()))
        else:
            value = row

        if isinstance(value, dict):
            items.append(value)
    return items


def wrap_response(items: List[Dict[str, Any]], skip: int, limit: int) -> Dict[str, Any]:
    """Standard response envelope used by every API_* module."""
    return {
        "items": items,
        "meta": {
            "count": len(items),
            "skip": skip,
            "limit": limit,
        },
    }
