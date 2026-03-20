"""
🆕 Multi-Stage RAG Chat API - Endpoint riêng cho luồng RAG mới
Tách biệt hoàn toàn với /chat/ cũ
"""
import logging
import traceback
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter
from pydantic import BaseModel, Field

from core.memori_client import recall, remember, summarize_for_context
from core.multi_stage_pipeline import get_pipeline
from routes.chat_prompts import classify_intent_with_gemini, handle_small_talk
from routes.chat_support import (
    PROVINCE_KEYWORDS,
    answer_from_session_context,
    build_link_cards,
    fetch_session_history,
    infer_context_location,
    summarize_session_history,
)
from core.tool_router import detect_tool_by_gemini

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/rag", tags=["RAG Chat"])


class RAGRequest(BaseModel):
    """Request model cho RAG endpoint"""
    user_id: str
    question: str
    session_id: Optional[str] = None
    return_debug: bool = False


class RAGResponse(BaseModel):
    """Response model cho RAG endpoint"""
    answer: str
    mode: str
    records: List[Dict[str, Any]] = Field(default_factory=list)
    link_cards: List[Dict[str, Any]] = Field(default_factory=list)
    intent: Optional[str] = None
    entities: Optional[dict] = None
    pipeline_stages: Optional[dict] = None
    error: Optional[str] = None
    memories_used: Optional[List[Any]] = None


TOURISM_KEYWORDS = [
    "du lịch",
    "đi đâu",
    "đi chơi",
    "địa điểm",
    "tham quan",
    "lễ hội",
    "tour",
    "khách sạn",
    "resort",
    "homestay",
    "nhà hàng",
    "ẩm thực",
    "cảnh đẹp",
    "bãi biển",
    "khu du lịch",
    "trải nghiệm",
]

FOLLOWUP_HINTS = [
    "còn gì nữa",
    "còn gợi ý",
    "còn địa điểm nào",
    "còn chỗ nào",
    "gợi ý thêm",
    "chi tiết hơn",
    "nữa không",
    "thêm địa điểm",
    "còn đâu nữa",
    "có gì khác",
    "thêm thông tin",
    "kể thêm",
    "nói thêm",
    "giới thiệu thêm",
    "còn không",
    "hết chưa",
]

SPECIAL_TOOLS = {"festival", "activity", "nearby", "recommend", "distance"}


def _build_memory_bundle(
    user_id: str, question: str, session_id: Optional[str]
) -> Dict[str, Any]:
    memories = recall(user_id, question, limit=10, session_id=session_id)
    memori_context = summarize_for_context(memories) if memories else ""

    session_history = fetch_session_history(user_id, session_id, limit=10)
    session_summary = (
        summarize_session_history(question, session_history, session_id)
        if session_history
        else ""
    )

    memories_used: List[Any] = memories[:] if isinstance(memories, list) else []
    if session_summary:
        note = (
            f"Tóm tắt session {session_id[:8]}: {session_summary}"
            if session_id
            else f"Tóm tắt session hiện tại: {session_summary}"
        )
        memories_used.insert(0, note)

    context_parts: List[str] = []
    if session_summary:
        label = (
            f"[Session {session_id[:8]}] {session_summary}"
            if session_id
            else session_summary
        )
        context_parts.append(label)
    if memori_context:
        context_parts.append(memori_context)

    memory_context = "\n\n".join(context_parts).strip() or "- (Không có dữ liệu)"
    memory_context = memory_context[:1000]
    context_location = infer_context_location(question, session_history, memory_context)
    followup_answer = answer_from_session_context(question, session_history)

    return {
        "memories": memories,
        "memories_used": memories_used,
        "memory_context": memory_context,
        "session_history": session_history,
        "context_location": context_location,
        "followup_answer": followup_answer,
    }


def _maybe_handle_small_talk(
    question: str,
    memory_context: str,
    user_id: str,
    session_tag: str,
    memories_used: List[Any],
) -> Optional[Dict[str, Any]]:
    classification = classify_intent_with_gemini(question, memory_context)
    if not classification.get("is_small_talk"):
        return None

    answer = handle_small_talk(question, memory_context, classification)
    remember(user_id, f"User: {question}", meta={"session_id": session_tag})
    remember(
        user_id,
        f"Bot: {answer}",
        meta={"type": "small_talk", "session_id": session_tag},
    )
    return {
        "mode": "small_talk",
        "answer": answer,
        "memories_used": memories_used,
        "records": [],
    }


def _default_scope_message(question: str) -> str:
    return (
        "Mình là trợ lý du lịch Việt Nam nên chỉ hỗ trợ câu hỏi về địa điểm, lễ hội,"
        " hoạt động, khách sạn hoặc nhà hàng. Bạn muốn khám phá vùng nào ạ?"
    )


def _looks_like_followup(question: str) -> bool:
    q_lower = question.lower()
    return any(hint in q_lower for hint in FOLLOWUP_HINTS)


def _is_tourism_scope(question: str, detection: Dict[str, Any], bundle: Dict[str, Any]) -> bool:
    q_lower = question.lower()
    tools = detection.get("tools") or []

    if any(tool in SPECIAL_TOOLS for tool in tools):
        return True

    if any(keyword in q_lower for keyword in TOURISM_KEYWORDS):
        return True

    if any(province.lower() in q_lower for province in PROVINCE_KEYWORDS):
        return True

    context_location = bundle.get("context_location") or {}
    if _looks_like_followup(question) and (
        context_location.get("province") or context_location.get("region")
    ):
        return True

    if _looks_like_followup(question) and bundle.get("session_history"):
        return True

    # 🔧 NEW: Check for tourism-related patterns even without explicit keywords
    tourism_patterns = [
        "có gì", "ở đâu", "làm gì", "đi đâu", "gần", "xung quanh",
        "ăn uống", "nghỉ ngơi", "tham quan", "chơi", "quanh"
    ]
    if any(pattern in q_lower for pattern in tourism_patterns):
        return True

    return False


def _detect_scope(question: str, bundle: Dict[str, Any]) -> Tuple[Dict[str, Any], Optional[str]]:
    detection = detect_tool_by_gemini(question)
    in_scope = _is_tourism_scope(question, detection, bundle)

    if detection.get("mode") == "clarify":
        if in_scope:
            # 🔧 IMPROVED: Try to infer tool from question patterns
            q_lower = question.lower()
            inferred_tool = "ask"
            
            if any(kw in q_lower for kw in ["gần", "xung quanh", "quanh"]):
                inferred_tool = "nearby"
            elif any(kw in q_lower for kw in ["ăn uống", "nghỉ ngơi", "khách sạn", "nhà hàng"]):
                inferred_tool = "recommend"
            elif any(kw in q_lower for kw in ["lễ hội", "festival"]):
                inferred_tool = "festival"
            elif any(kw in q_lower for kw in ["hoạt động", "làm gì", "chơi"]):
                inferred_tool = "activity"
            
            detection["mode"] = "single"
            detection["tools"] = [inferred_tool]
            detection["reasoning"] = f"Heuristic fallback: câu hỏi du lịch → {inferred_tool}"
            logger.info(f"🔧 [SCOPE] Clarify → Single ({inferred_tool}) via heuristic")
            return detection, None

        clarify_msg = detection.get("clarify_question") or _default_scope_message(question)
        return detection, clarify_msg

    if not in_scope:
        return detection, _default_scope_message(question)

    return detection, None


@router.post("/", response_model=RAGResponse)
@router.post("/chat", response_model=RAGResponse)
def rag_chat(req: RAGRequest):
    """
    🚀 Multi-Stage RAG Chat Endpoint
    
    Luồng xử lý:
    1. Intent Analysis & Entity Extraction
    2. FAISS Vector Search (LLaMA4 Embedding)
    3. Dynamic Cypher Generation
    4. Neo4j Execution (via MCP Cypher)
    5. Answer Synthesis (LLaMA4)
    
    Example:
        POST /rag/chat
        {
            "user_id": "test",
            "question": "Nhà Thờ Đức Bà ở đâu?",
            "session_id": "session123",
            "return_debug": false
        }
    """
    if not req.user_id:
        return RAGResponse(answer="Missing user_id", mode="error", error="Missing user_id")
    
    if not req.question or not req.question.strip():
        return RAGResponse(answer="Missing question", mode="error", error="Missing question")
    
    user_id = req.user_id
    question = req.question.strip()
    session_id = (req.session_id or "").strip() or None
    session_tag = session_id or "default"

    logger.info(
        "🚀 [RAG] Request: user=%s, session=%s, question=%s",
        user_id,
        session_tag,
        question[:80],
    )

    try:
        pipeline = get_pipeline()
        bundle = _build_memory_bundle(user_id, question, session_id)
        memories_used = bundle.get("memories_used", [])
        memory_context = bundle.get("memory_context", "")
        followup_answer = bundle.get("followup_answer")

        if followup_answer and _looks_like_followup(question):
            remember(user_id, f"User: {question}", meta={"session_id": session_tag})
            remember(
                user_id,
                f"Bot: {followup_answer}",
                meta={"type": "followup_memory", "session_id": session_tag},
            )
            return RAGResponse(
                answer=followup_answer,
                mode="memory_followup",
                records=[],
                link_cards=[],
                memories_used=memories_used,
            )

        small_talk = _maybe_handle_small_talk(
            question, memory_context, user_id, session_tag, memories_used
        )
        if small_talk:
            return RAGResponse(
                answer=small_talk["answer"],
                mode=small_talk["mode"],
                records=small_talk.get("records", []),
                link_cards=build_link_cards(small_talk.get("records", [])),
                memories_used=memories_used,
            )

        detection, scope_message = _detect_scope(question, bundle)
        if scope_message:
            remember(user_id, f"User: {question}", meta={"session_id": session_tag})
            remember(
                user_id,
                f"Bot: {scope_message}",
                meta={"type": "clarify_scope", "session_id": session_tag},
            )
            return RAGResponse(
                answer=scope_message,
                mode="clarify",
                records=[],
                link_cards=[],
                memories_used=memories_used,
            )

        context = {
            "context_location": bundle.get("context_location") or {},
            "memory_context": memory_context,
            "session_history": bundle.get("session_history", []),
            "memories": bundle.get("memories", []),
            "user_id": user_id,
            "session_id": session_tag,
            "detection": detection,
        }

        result = pipeline.execute(
            question=question,
            context=context,
            return_debug=req.return_debug,
        )

        try:
            remember(user_id, f"User: {question}", meta={"session_id": session_tag})
            remember(
                user_id,
                f"Bot: {result.get('answer', '')}",
                meta={"type": "rag_reply", "session_id": session_tag},
            )
        except Exception as mem_err:
            logger.warning(f"⚠️ Memory save failed: {mem_err}")

        logger.info(
            "✅ [RAG] Response: mode=%s, records=%s",
            result.get("mode"),
            len(result.get("records", [])),
        )

        records = result.get("records", [])
        return RAGResponse(
            answer=result.get("answer", ""),
            mode=result.get("mode", "multi_stage_rag"),
            records=records,
            link_cards=build_link_cards(records),
            intent=result.get("intent"),
            entities=result.get("entities"),
            pipeline_stages=result.get("pipeline_stages") if req.return_debug else None,
            memories_used=memories_used,
        )

    except Exception as e:
        err = traceback.format_exc()
        logger.error(f"❌ [RAG] Error: {e}\n{err}")
        return RAGResponse(
            answer=f"Xin lỗi, đã xảy ra lỗi: {str(e)}",
            mode="error",
            error=str(e)
        )


@router.get("/health")
def health_check():
    """Health check endpoint"""
    return {"status": "ok", "service": "multi_stage_rag"}


@router.get("/info")
def pipeline_info():
    """Thông tin về pipeline"""
    return {
        "name": "Multi-Stage RAG Pipeline",
        "version": "1.0",
        "stages": [
            "1. Intent Analysis & Entity Extraction",
            "2. FAISS Vector Search (LLaMA4 Embedding)",
            "3. Dynamic Cypher Generation", 
            "4. Neo4j Execution (via MCP Cypher)",
            "5. Answer Synthesis (LLaMA4)"
        ],
        "endpoints": {
            "chat": "POST /rag/ or POST /rag/chat",
            "health": "GET /rag/health",
            "info": "GET /rag/info"
        }
    }
