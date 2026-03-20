from pydantic import BaseModel
from typing import Any, List, Dict

class QueryResponse(BaseModel):
    status: str
    records: List[Dict[str, Any]]

class AskResponse(BaseModel):
    question: str
    cypher: str
    records: List[Dict[str, Any]]
