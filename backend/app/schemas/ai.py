from typing import Literal

from pydantic import BaseModel, Field


class AIInsightRequest(BaseModel):
    prompt_type: Literal["summary", "insights"] = "summary"
    question: str = Field(min_length=3, max_length=500)


class AIInsightResponse(BaseModel):
    prompt_type: Literal["summary", "insights"]
    answer: str
    orders_considered: int
