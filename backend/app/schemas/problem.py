import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, HttpUrl


class ProblemCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    platform: str = Field(default="Manual", min_length=1, max_length=80)
    external_id: str | None = Field(default=None, max_length=120)
    url: HttpUrl | None = None
    difficulty: str = Field(default="Unrated", pattern="^(Easy|Medium|Hard|Unrated)$")
    description: str | None = Field(default=None, max_length=30000)
    concepts: list[str] = Field(default_factory=list, max_length=20)


class ProblemUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    platform: str | None = Field(default=None, min_length=1, max_length=80)
    external_id: str | None = Field(default=None, max_length=120)
    url: HttpUrl | None = None
    difficulty: str | None = Field(default=None, pattern="^(Easy|Medium|Hard|Unrated)$")
    description: str | None = Field(default=None, max_length=30000)
    concepts: list[str] | None = Field(default=None, max_length=20)


class ProblemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    platform: str
    external_id: str | None
    url: str | None
    difficulty: str
    description: str | None
    concepts: list[str]
    created_at: datetime
    session_count: int = 0
