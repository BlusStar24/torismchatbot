from typing import Optional

from pydantic import BaseModel, root_validator


class QueryRequest(BaseModel):
    cypher: str


class AskRequest(BaseModel):
    user_id: str
    question: str
    session_id: Optional[str] = None

    @root_validator(pre=True)
    def _normalize_aliases(cls, values):
        """
        Chấp nhận cả sessionId/userId theo camelCase để tương thích Cloudflare Worker hoặc client cũ.
        """
        if "session_id" not in values:
            preferred = (
                values.get("sessionId")
                or values.get("sessionID")
                or values.get("session")
            )
            if preferred is not None:
                values["session_id"] = preferred

        if "user_id" not in values:
            preferred_user = values.get("userId") or values.get("user")
            if preferred_user is not None:
                values["user_id"] = preferred_user

        if "question" not in values:
            alt_question = values.get("query") or values.get("message")
            if alt_question is not None:
                values["question"] = alt_question

        return values
