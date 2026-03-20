"""Utilities to resolve user-referenced graph nodes using Neo4j indexes
and fallback vector search over the offline dump (RAG JSON).

The resolver follows three stages:
1. Direct lookup through MCP_CYPHER (exact/contains search with label hint).
2. Lexical narrowing over the exported JSON dump.
3. Vector similarity (LLaMA4 embedding) against the narrowed candidates.

The module also exposes helpers to fetch rich RAG context for the resolved
node so the final LLM answer can blend graph facts with textual metadata.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from difflib import SequenceMatcher
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

from core.embedding_client import get_embedding, cosine_sim
from core.neo4j_client import run_cypher


BASE_DIR = Path(__file__).resolve().parents[1]
ROOT_DIR = BASE_DIR.parent
RAG_PATH = ROOT_DIR / "neo4j_query_table_data_2025-12-5.json"
VECTOR_CACHE_PATH = BASE_DIR / "data" / "rag_vector_cache.json"


@dataclass
class ResolvedNode:
    name: str
    labels: List[str]
    properties: Dict[str, Any]
    source: str
    score: float
    rag_record: Optional[Dict[str, Any]] = None
    raw_dump: Optional[Dict[str, Any]] = None


def _safe_name(props: Dict[str, Any]) -> str:
    return (
        props.get("name")
        or props.get("title")
        or props.get("displayName")
        or props.get("address_new")
        or props.get("address")
        or ""
    )


def _vector_text(node: Dict[str, Any]) -> str:
    props = node.get("props", {})
    label_str = " ".join(node.get("labels", []))
    parts = [
        label_str,
        props.get("name", ""),
        props.get("description", ""),
        props.get("address", ""),
        props.get("address_new", ""),
        props.get("category", ""),
        props.get("cuisine", ""),
        props.get("stars", ""),
    ]
    return " | ".join(str(p) for p in parts if p)


@lru_cache(maxsize=1)
def _load_rag_dump() -> List[Dict[str, Any]]:
    if not RAG_PATH.exists():
        print(f"⚠️ RAG dump not found at {RAG_PATH}")
        return []
    with open(RAG_PATH, "r", encoding="utf-8") as f:
        try:
            data = json.load(f)
            return data if isinstance(data, list) else []
        except json.JSONDecodeError as exc:
            print(f"⚠️ Cannot parse RAG dump: {exc}")
            return []


@lru_cache(maxsize=1)
def _rag_by_name() -> Dict[str, Dict[str, Any]]:
    mapping: Dict[str, Dict[str, Any]] = {}
    for entry in _load_rag_dump():
        name = entry.get("props", {}).get("name")
        if name:
            mapping[name.lower()] = entry
    return mapping


_VECTOR_CACHE: Optional[Dict[str, List[float]]] = None


def _ensure_vector_cache() -> Dict[str, List[float]]:
    global _VECTOR_CACHE
    if _VECTOR_CACHE is not None:
        return _VECTOR_CACHE

    if VECTOR_CACHE_PATH.exists():
        try:
            with open(VECTOR_CACHE_PATH, "r", encoding="utf-8") as f:
                _VECTOR_CACHE = json.load(f)
        except Exception:
            _VECTOR_CACHE = {}
    else:
        _VECTOR_CACHE = {}
    return _VECTOR_CACHE


def _persist_vector_cache() -> None:
    cache = _ensure_vector_cache()
    VECTOR_CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(VECTOR_CACHE_PATH, "w", encoding="utf-8") as f:
        json.dump(cache, f)


def _vector_for_node(node: Dict[str, Any]) -> np.ndarray:
    cache = _ensure_vector_cache()
    key = str(node.get("internal_id"))
    if key not in cache:
        text = _vector_text(node)
        if not text:
            cache[key] = []
        else:
            vec = get_embedding(text)
            cache[key] = vec.tolist()
        _persist_vector_cache()

    arr = cache.get(key, [])
    return np.array(arr, dtype=np.float32) if arr else np.zeros(1, dtype=np.float32)


def _rag_context_for(name: str) -> Optional[Dict[str, Any]]:
    if not name:
        return None
    return _rag_by_name().get(name.lower())


def _resolve_with_neo4j(text: str, label_hint: Optional[str]) -> Optional[ResolvedNode]:
    if not text:
        return None

    query = """
    MATCH (n)
    WHERE any(prop IN ['name','title','code','slug','address','address_new']
              WHERE n[prop] IS NOT NULL AND toLower(n[prop]) CONTAINS toLower($text))
      AND ($labelHint IS NULL OR $labelHint IN labels(n))
    WITH n,
         labels(n) AS labels,
         CASE WHEN toLower(coalesce(n.name, n.title, '')) = toLower($text) THEN 1 ELSE 0 END AS exact
    RETURN labels, properties(n) AS props
    ORDER BY exact DESC, coalesce(n.name, n.title) ASC
    LIMIT 3
    """

    records = run_cypher(query, {"text": text, "labelHint": label_hint})
    if not records:
        return None

    props = records[0].get("props", {})
    labels = records[0].get("labels", [])
    name = _safe_name(props)
    return ResolvedNode(
        name=name,
        labels=labels,
        properties=props,
        source="neo4j-index",
        score=1.0,
        rag_record=_rag_context_for(name),
    )


def _lexical_candidates(text: str, label_hint: Optional[str], limit: int = 40) -> List[Dict[str, Any]]:
    q = text.lower()
    candidates: List[Tuple[float, Dict[str, Any]]] = []
    for node in _load_rag_dump():
        labels = node.get("labels", [])
        if label_hint and label_hint not in labels:
            continue
        props = node.get("props", {})
        candidate_name = (props.get("name") or "").lower()
        if not candidate_name:
            continue

        seq_score = SequenceMatcher(None, q, candidate_name).ratio()
        contains = 0.5 if q in candidate_name else 0.0
        token_overlap = len(set(q.split()) & set(candidate_name.split())) * 0.1
        score = seq_score + contains + token_overlap
        candidates.append((score, node))

    candidates.sort(key=lambda x: x[0], reverse=True)
    return [node for _, node in candidates[:limit]]


def _resolve_with_vector(text: str, label_hint: Optional[str]) -> Optional[ResolvedNode]:
    candidates = _lexical_candidates(text, label_hint)
    if not candidates:
        return None

    query_vec = get_embedding(text)
    best_score = 0.0
    best_node: Optional[Dict[str, Any]] = None

    for node in candidates:
        node_vec = _vector_for_node(node)
        if not node_vec.any():
            continue
        score = cosine_sim(query_vec, node_vec)
        if score > best_score:
            best_score = score
            best_node = node

    if best_node is None:
        return None

    props = best_node.get("props", {})
    return ResolvedNode(
        name=props.get("name", ""),
        labels=best_node.get("labels", []),
        properties=props,
        source="vector-search",
        score=best_score,
        rag_record=best_node,
        raw_dump=best_node,
    )


def resolve_node(text: str, label_hint: Optional[str] = None, min_vector_score: float = 0.55) -> Optional[ResolvedNode]:
    """Resolve a human mention into a concrete graph node."""

    direct = _resolve_with_neo4j(text, label_hint)
    if direct:
        return direct

    fallback = _resolve_with_vector(text, label_hint)
    if fallback and fallback.score >= min_vector_score:
        return fallback
    return None


def rag_text_for(name_or_props: str | Dict[str, Any]) -> str:
    """Return a normalized textual context from the offline dump for RAG."""

    if isinstance(name_or_props, str):
        entry = _rag_context_for(name_or_props)
    else:
        entry = name_or_props

    if not entry:
        return ""

    props = entry.get("props", {})
    summary_parts = [
        props.get("name"),
        props.get("description"),
        props.get("address"),
        props.get("address_new"),
        props.get("category"),
        props.get("cuisine"),
    ]
    return " | ".join(part for part in summary_parts if part)


__all__ = [
    "ResolvedNode",
    "resolve_node",
    "rag_text_for",
]
