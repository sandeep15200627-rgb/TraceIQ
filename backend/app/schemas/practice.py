import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

SubmissionStatus = Literal[
    "pending",
    "accepted",
    "wrong_answer",
    "runtime_error",
    "compilation_error",
    "time_limit_exceeded",
    "other",
]


class SessionCreate(BaseModel):
    problem_id: uuid.UUID
    initial_approach: str | None = Field(default=None, max_length=15000)
    notes: str | None = Field(default=None, max_length=15000)


class SessionUpdate(BaseModel):
    initial_approach: str | None = Field(default=None, max_length=15000)
    notes: str | None = Field(default=None, max_length=15000)
    status: Literal["active", "completed", "abandoned"] | None = None


class SessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    problem_id: uuid.UUID
    problem_title: str
    problem_platform: str
    started_at: datetime
    ended_at: datetime | None
    status: str
    initial_approach: str | None
    notes: str | None
    version_count: int
    submission_count: int
    latest_submission_status: str | None


class VersionCreate(BaseModel):
    code: str = Field(min_length=1, max_length=100000)
    label: str | None = Field(default=None, max_length=120)
    language: str = Field(default="python", min_length=1, max_length=50)
    metadata: dict = Field(default_factory=dict)


class VersionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: uuid.UUID
    version_number: int
    code: str
    label: str | None
    language: str
    created_at: datetime
    metadata: dict = Field(validation_alias="version_metadata", serialization_alias="metadata")


class SubmissionCreate(BaseModel):
    code_version_id: uuid.UUID
    status: SubmissionStatus
    error_details: str | None = Field(default=None, max_length=10000)
    runtime_ms: int | None = Field(default=None, ge=0, le=86400000)
    memory_kb: int | None = Field(default=None, ge=0, le=1000000000)
    platform_metadata: dict = Field(default_factory=dict)


class SubmissionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    code_version_id: uuid.UUID
    status: str
    submitted_at: datetime
    error_details: str | None
    runtime_ms: int | None
    memory_kb: int | None
    platform_metadata: dict


class VersionDiffResponse(BaseModel):
    from_version: int
    to_version: int
    unified_diff: str
