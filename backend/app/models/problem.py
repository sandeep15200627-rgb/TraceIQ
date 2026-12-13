import uuid

from sqlalchemy import ForeignKey, String, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin


class Problem(TimestampMixin, Base):
    __tablename__ = "problems"
    __table_args__ = (
        UniqueConstraint("user_id", "platform", "external_id", name="uq_problem_external"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(String(200))
    platform: Mapped[str] = mapped_column(String(80), default="Manual")
    external_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    url: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    difficulty: Mapped[str] = mapped_column(String(20), default="Unrated")
    description: Mapped[str | None] = mapped_column(String, nullable=True)

    user = relationship("User", back_populates="problems")
    concepts = relationship(
        "ProblemConcept", back_populates="problem", cascade="all, delete-orphan"
    )
    sessions = relationship("PracticeSession", back_populates="problem", passive_deletes="all")


class Concept(Base):
    __tablename__ = "concepts"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(100), unique=True, index=True)

    problems = relationship(
        "ProblemConcept", back_populates="concept", cascade="all, delete-orphan"
    )


class ProblemConcept(Base):
    __tablename__ = "problem_concepts"

    problem_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("problems.id", ondelete="CASCADE"), primary_key=True
    )
    concept_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("concepts.id", ondelete="CASCADE"), primary_key=True
    )

    problem = relationship("Problem", back_populates="concepts")
    concept = relationship("Concept", back_populates="problems")
