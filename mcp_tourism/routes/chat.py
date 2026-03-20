import json
import logging
import traceback
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter

from core.agot_client import run_agot_reasoning
from core.memori_client import recall, remember, summarize_for_context
from core.tool_router import detect_tool_by_gemini
from models.request_models import AskRequest
from routes.chat_prompts import classify_intent_with_gemini, handle_small_talk
from routes.chat_support import (
    PROVINCE_KEYWORDS,
    PROVINCE_TO_REGION,
    annotate_records_with_location,
    answer_from_session_context,
    build_link_cards,
    data_under_construction,
    fetch_session_history,
    infer_context_location,
    maybe_retry_with_location,
    smart_summarize,
    summarize_session_history,
)
from routes.chat_tools import focus_semantic_subgoals, tool_map

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/chat", tags=["Chat"])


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

    memories_used = memories[:] if isinstance(memories, list) else []
    if session_summary:
        note = (
            f"Tóm tắt session {session_id[:8]}: {session_summary}"
            if session_id
            else f"Tóm tắt session hiện tại: {session_summary}"
        )
        memories_used.insert(0, note)

    context_parts: List[str] = []
    if session_summary:
        label = f"[Session {session_id[:8]}] {session_summary}" if session_id else session_summary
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
        "tool": "conversation",
        "answer": answer,
        "memories_used": memories_used,
        "records": [],
        "link_cards": [],
    }


def _execute_semantic_subgoals(
    question: str,
    semantic_subgoals: List[dict],
    context_location: Dict[str, Optional[str]],
    memory_context: str,
    reasoning_router: str,
    user_id: str,
    session_tag: str,
    memories_used: List[Any],
) -> Optional[Dict[str, Any]]:
    all_records: List[Dict[str, Any]] = []
    all_texts: List[str] = []

    for sub in semantic_subgoals:
        sub_tool = sub.get("type")
        sub_label = sub.get("label")
        fn = tool_map.get(sub_tool)
        if not fn:
            continue

        location_hint = sub.get("location_hint")
        focus_parts = []
        if sub_label:
            focus_parts.append(f"Yêu cầu phụ: {sub_label}")
        if location_hint:
            focus_parts.append(f"Địa điểm ưu tiên: {location_hint}")
        focus_question = question if not focus_parts else f"{question}\n" + "\n".join(focus_parts)

        result = fn(focus_question)
        result = maybe_retry_with_location(
            fn, focus_question, result, context_location, location_hint
        )

        records = result.get("records")
        if records:
            if location_hint:
                records = annotate_records_with_location(
                    records, location_hint, PROVINCE_TO_REGION.get(location_hint)
                )
                result["records"] = records

            for rec in records:
                rec["_from_tool"] = sub_tool
                rec["_goal_label"] = sub_label
            all_records.extend(records)

        if result.get("answer"):
            all_texts.append(f"[{sub_tool.upper()}] {result['answer']}")

    if not all_records:
        return None

    final_text = smart_summarize(
        question=question,
        records=all_records,
        memory_context=memory_context,
        router_reasoning=reasoning_router,
        semantic_subgoals=semantic_subgoals,
    )
    if not final_text.strip():
        final_text = "\n\n".join(all_texts) if all_texts else json.dumps(
            all_records[:6], ensure_ascii=False, indent=2
        )

    remember(user_id, f"User: {question}", meta={"session_id": session_tag})
    remember(
        user_id,
        f"Bot: {final_text}",
        meta={"type": "multi_subgoal", "session_id": session_tag},
    )
    for sub in semantic_subgoals:
        sub_mem = f"Subgoal: {sub.get('label','(none)')} ({sub.get('type','?')})"
        if sub.get("location_hint"):
            sub_mem += f" @ {sub['location_hint']}"
        remember(
            user_id,
            sub_mem,
            meta={"type": "subgoal_note", "session_id": session_tag},
        )

    return {
        "mode": "multi_subgoal",
        "answer": final_text,
        "records": all_records,
        "semantic_subgoals": semantic_subgoals,
        "memories_used": memories_used,
        "link_cards": build_link_cards(all_records),
    }


def _execute_primary_tool(
    question: str,
    req: AskRequest,
    detection: Dict[str, Any],
    context_location: Dict[str, Optional[str]],
) -> Tuple[str, Dict[str, Any]]:
    tool = detection.get("tools", ["ask"])[0]
    handler = tool_map.get(tool, tool_map["ask"])
    result = handler(req) if tool == "ask" else handler(question)
    result = maybe_retry_with_location(handler, question, result, context_location)
    return tool, result


def _respond_with_no_data(
    question: str,
    user_id: str,
    session_tag: str,
    memories_used: List[Any],
) -> Dict[str, Any]:
    province = ""
    for candidate in PROVINCE_KEYWORDS:
        if candidate.lower() in question.lower():
            province = candidate
            break

    fallback_msg = data_under_construction(province or "tỉnh này")
    remember(
        user_id,
        f"Bot: {fallback_msg}",
        meta={"type": "no_data", "session_id": session_tag},
    )
    return {
        "mode": "single",
        "tool": "data_gap",
        "answer": fallback_msg,
        "memories_used": memories_used,
        "records": [],
        "link_cards": [],
    }


@router.post("/")
def chat_tourism(req: AskRequest):
    if not req.user_id:
        return {"error": "Missing user_id"}

    user_id = req.user_id
    question = (req.question or "").strip()
    session_id = (getattr(req, "session_id", None) or "").strip() or None
    session_tag = session_id or "default"
    logger.info("Chat request user=%s session=%s", user_id, session_id or "(blank)")

    try:
        bundle = _build_memory_bundle(user_id, question, session_id)
        memories_used = bundle["memories_used"]
        memory_context = bundle["memory_context"]
        session_history = bundle["session_history"]
        context_location = bundle["context_location"]
        followup_answer = bundle["followup_answer"]

        if followup_answer:
            remember(user_id, f"User: {question}", meta={"session_id": session_tag})
            remember(
                user_id,
                f"Bot: {followup_answer}",
                meta={"type": "followup_memory", "session_id": session_tag},
            )
            return {
                "mode": "memory_followup",
                "tool": "memory",
                "answer": followup_answer,
                "memories_used": memories_used,
                "records": [],
                "link_cards": [],
            }

        small_talk_response = _maybe_handle_small_talk(
            question, memory_context, user_id, session_tag, memories_used
        )
        if small_talk_response:
            return small_talk_response

        detection = detect_tool_by_gemini(question)
        raw_subgoals = detection.get("semantic_subgoals", [])
        semantic_subgoals = focus_semantic_subgoals(question, raw_subgoals)
        reasoning_router = detection.get("reasoning", "")

        if semantic_subgoals and context_location.get("province"):
            for sub in semantic_subgoals:
                sub.setdefault("location_hint", context_location["province"])

        if semantic_subgoals:
            multi_resp = _execute_semantic_subgoals(
                question,
                semantic_subgoals,
                context_location,
                memory_context,
                reasoning_router,
                user_id,
                session_tag,
                memories_used,
            )
            if multi_resp:
                return multi_resp

        tool, result = _execute_primary_tool(question, req, detection, context_location)
        mode = detection.get("mode", "single")

        if result.get("mode") == "clarify":
            msg = result["answer"]
            remember(
                user_id,
                f"Bot: {msg}",
                meta={"type": "clarify", "session_id": session_tag},
            )
            return {
                "mode": "clarify",
                "answer": msg,
                "memories_used": memories_used,
                "records": [],
                "link_cards": [],
            }

        agot_output = run_agot_reasoning(
            question,
            records=result.get("records"),
            parsed=None,
            mode="narrative",
        )
        answer = (agot_output or {}).get("reasoning", "") or ""

        if not answer.strip() and result.get("records"):
            answer = smart_summarize(
                question=question,
                records=result["records"],
                memory_context=memory_context,
                router_reasoning=reasoning_router,
                external="fallback narrative",
            )

        if not answer.strip():
            answer = result.get("answer", "")

        remember(user_id, f"User: {question}", meta={"session_id": session_tag})
        remember(
            user_id,
            f"Bot: {answer}",
            meta={"type": "reply", "session_id": session_tag},
        )
        remember(
            user_id,
            f"Detected tool: {tool}",
            meta={"router_mode": mode, "session_id": session_tag},
        )

        if not result.get("records") and not result.get("answer"):
            return _respond_with_no_data(
                question, user_id, session_tag, memories_used
            )

        records = result.get("records", [])
        return {
            "mode": mode,
            "tool": tool,
            "answer": answer,
            "memories_used": memories_used,
            "records": records,
            "link_cards": build_link_cards(records),
        }

    except Exception as exc:  # pragma: no cover - defensive
        err = traceback.format_exc()
        logger.error("Chat error: %s\n%s", exc, err)
        return {"error": str(exc), "trace": err}
