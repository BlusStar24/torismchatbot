"""Llama 4 helper utilities replacing legacy Gemini client."""

import json
import logging
import re
from typing import Any, Dict, Optional

import requests

from core.config import settings

logger = logging.getLogger(__name__)

ASK_URL = settings.LLAMA4_ASK_URL or "https://llama4.xuancuong.workers.dev/ask"
DEFAULT_TIMEOUT = 60


def _extract_config_value(config: Any, key: str, default: Optional[float]) -> Optional[float]:
    if config is None:
        return default
    if isinstance(config, dict):
        return config.get(key, default)
    return getattr(config, key, default)


def _looks_like_json(value: str) -> bool:
    value = value.strip()
    if not value:
        return False
    return (value[0] == "{" and value[-1] == "}") or (value[0] == "[" and value[-1] == "]")


def _extract_text_from_payload(payload: Any) -> Optional[str]:
    if payload is None:
        return None

    if isinstance(payload, str):
        candidate = payload.strip()
        if not candidate:
            return None
        if _looks_like_json(candidate):
            try:
                nested = json.loads(candidate)
            except json.JSONDecodeError:
                nested = None
            if nested is not None:
                text = _extract_text_from_payload(nested)
                if text:
                    return text
        return candidate

    if isinstance(payload, (list, tuple)):
        for item in payload:
            text = _extract_text_from_payload(item)
            if text:
                return text
        return None

    if not isinstance(payload, dict):
        return None

    # Handle OpenAI-style response: {"choices": [{"message": {"content": "..."}}]}
    if "choices" in payload and isinstance(payload["choices"], list):
        for choice in payload["choices"]:
            if isinstance(choice, dict):
                msg = choice.get("message") or choice.get("delta")
                if isinstance(msg, dict):
                    content = msg.get("content")
                    # 🔧 FIX: Handle content as dict (LLaMA4 returns JSON object directly)
                    if isinstance(content, dict):
                        return json.dumps(content, ensure_ascii=False)
                    if isinstance(content, str) and content.strip():
                        return content.strip()
                    # Also check for 'text' field in message
                    text_in_msg = msg.get("text")
                    if isinstance(text_in_msg, str) and text_in_msg.strip():
                        return text_in_msg.strip()
                # Also check direct text in choice
                text = choice.get("text")
                if isinstance(text, str) and text.strip():
                    return text.strip()
                # Check for content directly in choice
                content_direct = choice.get("content")
                if isinstance(content_direct, dict):
                    return json.dumps(content_direct, ensure_ascii=False)
                if isinstance(content_direct, str) and content_direct.strip():
                    return content_direct.strip()

    preferred = (
        "answer",
        "content",
        "output_text",
        "outputText",
        "text",
        "result",
        "response",
        "message",
        "data",
        "output",
        "candidates",
        "delta",
        "generated_text",  # 🔧 NEW: Common field name
        "completion",      # 🔧 NEW: Common field name
    )

    for key in preferred:
        if key in payload:
            text = _extract_text_from_payload(payload[key])
            if text:
                return text

    if isinstance(payload.get("messages"), list):
        for item in payload["messages"]:
            if isinstance(item, dict):
                role = str(item.get("role", "")).lower()
                # Only skip if role is NOT assistant (we want assistant responses)
                if role and role not in ("assistant", ""):
                    continue
                content = item.get("content")
                if isinstance(content, str) and content.strip():
                    return content.strip()
            text = _extract_text_from_payload(item)
            if text:
                return text

    return None


def _clean_response_text(value: str) -> str:
    cleaned = value.strip()
    cleaned = re.sub(r"^assistant\s*(?:[:\-]\s*)?", "", cleaned, flags=re.IGNORECASE)
    return cleaned.strip()


def _post_llama(payload: Dict[str, Any]) -> tuple[str, Dict[str, Any]]:
    """Call the LLaMA4 worker and normalize the response text."""
    try:
        resp = requests.post(ASK_URL, json=payload, timeout=DEFAULT_TIMEOUT)
        resp.raise_for_status()
    except Exception as exc:
        logger.error("[llama4] Request failed: %s", exc)
        raise

    raw: Dict[str, Any]
    text = resp.text.strip()
    try:
        raw = resp.json()
    except ValueError:
        raw = {"text": text}
    else:
        extracted = _extract_text_from_payload(raw)
        if isinstance(extracted, str) and extracted.strip():
            text = extracted.strip()
        else:
            # If no content extracted, return empty string instead of raw JSON
            # This indicates the API returned an empty response
            logger.warning("[llama4] No content in response: %s", raw)
            text = ""
    return _clean_response_text(text), raw


def generate_text(prompt: str, temperature: float = 0.2, max_output_tokens: int = 512) -> str:
    payload = {
        "prompt": prompt,
        "temperature": temperature,
        "max_tokens": max_output_tokens,
    }
    text, _ = _post_llama(payload)
    return text


def generate_content_from_config(prompt: str, config: Any = None) -> str:
    temp = _extract_config_value(config, "temperature", 0.2) or 0.2
    max_tokens = int(_extract_config_value(config, "max_output_tokens", 512) or 512)
    return generate_text(prompt, temperature=temp, max_output_tokens=max_tokens)


def generate_reasoning(prompt: str) -> str:
    try:
        return generate_text(prompt, temperature=0.2, max_output_tokens=512)
    except Exception as exc:
        logger.error("⚠️ Lỗi reasoning: %s", exc)
        return ""


def generate_summary(prompt: str) -> str:
    try:
        return generate_text(prompt, temperature=0.3, max_output_tokens=512)
    except Exception as exc:
        logger.error("⚠️ Lỗi summary: %s", exc)
        return ""


__all__ = [
    "generate_text",
    "generate_content_from_config",
    "generate_reasoning",
    "generate_summary",
]
