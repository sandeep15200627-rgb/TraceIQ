import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

MistakeCategorySlug = Literal[
    "off_by_one",
    "boundary_condition",
    "incorrect_loop_condition",
    "pointer_update",
    "initialization",
    "state_update",
    "integer_overflow",
    "edge_case",
    "wrong_algorithm",
    "time_complexity",
    "incorrect_dp_state",
    "incorrect_dp_transition",
    "graph_traversal",
    "visited_state",
    "greedy_reasoning",
    "unclassified",
]


class MistakeFinding(BaseModel):
    category: MistakeCategorySlug
    concept: str | None = Field(default=None, max_length=100)
    explanation: str = Field(min_length=1, max_length=3000)
    reasoning_gap: str = Field(min_length=1, max_length=2000)
    evidence: str = Field(min_length=1, max_length=2000)
    confidence: float = Field(ge=0, le=1)


class AnalysisResult(BaseModel):
    summary: str = Field(min_length=1, max_length=3000)
    findings: list[MistakeFinding] = Field(default_factory=list, max_length=12)


class AnalyzeRequest(BaseModel):
    submission_id: uuid.UUID | None = None
    use_ai: bool = False


class AnalysisResponse(BaseModel):
    id: uuid.UUID
    provider: str
    model: str | None
    result: AnalysisResult
    provider_error: str | None
    created_at: datetime
    historical_matches: list[dict]


class RecommendationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    problem_id: uuid.UUID | None
    title: str
    rationale: str
    status: str
    created_at: datetime


class RecommendationUpdate(BaseModel):
    status: Literal["open", "completed", "dismissed"]


class DashboardResponse(BaseModel):
    problems_count: int
    sessions_count: int
    accepted_count: int
    submission_count: int
    first_attempt_success_rate: float | None
    mistake_frequency: list[dict]
    concept_performance: list[dict]
    weekly_activity: list[dict]


class GraphResponse(BaseModel):
    nodes: list[dict]
    edges: list[dict]
