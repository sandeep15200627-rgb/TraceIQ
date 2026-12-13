"""Create the TraceIQ user and learning-history schema.

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-13
"""

from typing import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001_initial"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("email", sa.String(320), nullable=False),
        sa.Column("display_name", sa.String(80), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_users"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "concepts",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(100), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_concepts"),
    )
    op.create_index("ix_concepts_name", "concepts", ["name"], unique=True)

    op.create_table(
        "mistake_categories",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("slug", sa.String(80), nullable=False),
        sa.Column("label", sa.String(120), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_mistake_categories"),
    )
    op.create_index("ix_mistake_categories_slug", "mistake_categories", ["slug"], unique=True)

    op.create_table(
        "problems",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("platform", sa.String(80), nullable=False),
        sa.Column("external_id", sa.String(120)),
        sa.Column("url", sa.String(1000)),
        sa.Column("difficulty", sa.String(20), nullable=False),
        sa.Column("description", sa.String()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_problems"),
        sa.UniqueConstraint("user_id", "platform", "external_id", name="uq_problem_external"),
    )
    op.create_index("ix_problems_user_id", "problems", ["user_id"])

    op.create_table(
        "problem_concepts",
        sa.Column("problem_id", sa.Uuid(as_uuid=True), sa.ForeignKey("problems.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("concept_id", sa.Uuid(as_uuid=True), sa.ForeignKey("concepts.id", ondelete="CASCADE"), primary_key=True),
        sa.PrimaryKeyConstraint("problem_id", "concept_id", name="pk_problem_concepts"),
    )

    op.create_table(
        "practice_sessions",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("problem_id", sa.Uuid(as_uuid=True), sa.ForeignKey("problems.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ended_at", sa.DateTime(timezone=True)),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("initial_approach", sa.Text()),
        sa.Column("notes", sa.Text()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_practice_sessions"),
        sa.CheckConstraint("status IN ('active', 'completed', 'abandoned')", name="session_status"),
    )
    op.create_index("ix_practice_sessions_user_id", "practice_sessions", ["user_id"])
    op.create_index("ix_practice_sessions_problem_id", "practice_sessions", ["problem_id"])

    op.create_table(
        "code_versions",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("session_id", sa.Uuid(as_uuid=True), sa.ForeignKey("practice_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column("code", sa.Text(), nullable=False),
        sa.Column("label", sa.String(120)),
        sa.Column("language", sa.String(50), nullable=False),
        sa.Column("metadata", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_code_versions"),
        sa.UniqueConstraint("session_id", "version_number", name="uq_code_version_number"),
    )
    op.create_index("ix_code_versions_session_id", "code_versions", ["session_id"])

    op.create_table(
        "submissions",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("session_id", sa.Uuid(as_uuid=True), sa.ForeignKey("practice_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("code_version_id", sa.Uuid(as_uuid=True), sa.ForeignKey("code_versions.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("status", sa.String(32), nullable=False),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("error_details", sa.Text()),
        sa.Column("runtime_ms", sa.Integer()),
        sa.Column("memory_kb", sa.Integer()),
        sa.Column("platform_metadata", sa.JSON(), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_submissions"),
        sa.CheckConstraint("status IN ('pending', 'accepted', 'wrong_answer', 'runtime_error', 'compilation_error', 'time_limit_exceeded', 'other')", name="submission_status"),
        sa.CheckConstraint("runtime_ms IS NULL OR runtime_ms >= 0", name="runtime_nonnegative"),
        sa.CheckConstraint("memory_kb IS NULL OR memory_kb >= 0", name="memory_nonnegative"),
    )
    op.create_index("ix_submissions_session_id", "submissions", ["session_id"])
    op.create_index("ix_submissions_status", "submissions", ["status"])

    op.create_table(
        "mistake_analyses",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("session_id", sa.Uuid(as_uuid=True), sa.ForeignKey("practice_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("submission_id", sa.Uuid(as_uuid=True), sa.ForeignKey("submissions.id", ondelete="SET NULL")),
        sa.Column("provider", sa.String(30), nullable=False),
        sa.Column("model", sa.String(120)),
        sa.Column("schema_version", sa.String(30), nullable=False),
        sa.Column("prompt_version", sa.String(30), nullable=False),
        sa.Column("result", sa.JSON(), nullable=False),
        sa.Column("provider_error", sa.String(60)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_mistake_analyses"),
    )
    op.create_index("ix_mistake_analyses_user_id", "mistake_analyses", ["user_id"])
    op.create_index("ix_mistake_analyses_session_id", "mistake_analyses", ["session_id"])

    op.create_table(
        "mistake_occurrences",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("session_id", sa.Uuid(as_uuid=True), sa.ForeignKey("practice_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("submission_id", sa.Uuid(as_uuid=True), sa.ForeignKey("submissions.id", ondelete="SET NULL")),
        sa.Column("analysis_id", sa.Uuid(as_uuid=True), sa.ForeignKey("mistake_analyses.id", ondelete="CASCADE"), nullable=False),
        sa.Column("category_id", sa.Uuid(as_uuid=True), sa.ForeignKey("mistake_categories.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("concept_id", sa.Uuid(as_uuid=True), sa.ForeignKey("concepts.id", ondelete="SET NULL")),
        sa.Column("evidence", sa.Text(), nullable=False),
        sa.Column("reasoning_gap", sa.Text(), nullable=False),
        sa.Column("confidence", sa.Numeric(4, 3), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_mistake_occurrences"),
    )
    op.create_index("ix_mistake_occurrences_user_id", "mistake_occurrences", ["user_id"])
    op.create_index("ix_mistake_occurrences_session_id", "mistake_occurrences", ["session_id"])
    op.create_index("ix_mistake_occurrences_submission_id", "mistake_occurrences", ["submission_id"])
    op.create_index("ix_mistake_occurrences_analysis_id", "mistake_occurrences", ["analysis_id"])

    op.create_table(
        "recommendations",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("problem_id", sa.Uuid(as_uuid=True), sa.ForeignKey("problems.id", ondelete="SET NULL")),
        sa.Column("title", sa.String(180), nullable=False),
        sa.Column("rationale", sa.Text(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_recommendations"),
    )
    op.create_index("ix_recommendations_user_id", "recommendations", ["user_id"])

    op.create_table(
        "recommendation_evidence",
        sa.Column("recommendation_id", sa.Uuid(as_uuid=True), sa.ForeignKey("recommendations.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("occurrence_id", sa.Uuid(as_uuid=True), sa.ForeignKey("mistake_occurrences.id", ondelete="CASCADE"), primary_key=True),
        sa.PrimaryKeyConstraint("recommendation_id", "occurrence_id", name="pk_recommendation_evidence"),
    )

    categories = sa.table(
        "mistake_categories",
        sa.column("id", sa.Uuid(as_uuid=True)),
        sa.column("slug", sa.String(80)),
        sa.column("label", sa.String(120)),
    )
    labels = {
        "off_by_one": "Off-by-one error",
        "boundary_condition": "Boundary-condition error",
        "incorrect_loop_condition": "Incorrect loop condition",
        "pointer_update": "Pointer update error",
        "initialization": "Initialization error",
        "state_update": "State update error",
        "integer_overflow": "Integer overflow",
        "edge_case": "Edge-case failure",
        "wrong_algorithm": "Wrong algorithm",
        "time_complexity": "Time complexity",
        "incorrect_dp_state": "Incorrect DP state",
        "incorrect_dp_transition": "Incorrect DP transition",
        "graph_traversal": "Graph traversal mistake",
        "visited_state": "Visited-state handling",
        "greedy_reasoning": "Greedy reasoning error",
        "unclassified": "Unclassified outcome",
    }
    import uuid

    op.bulk_insert(categories, [{"id": uuid.uuid4(), "slug": slug, "label": label} for slug, label in labels.items()])


def downgrade() -> None:
    op.drop_table("recommendation_evidence")
    op.drop_index("ix_recommendations_user_id", table_name="recommendations")
    op.drop_table("recommendations")
    op.drop_index("ix_mistake_occurrences_analysis_id", table_name="mistake_occurrences")
    op.drop_index("ix_mistake_occurrences_submission_id", table_name="mistake_occurrences")
    op.drop_index("ix_mistake_occurrences_session_id", table_name="mistake_occurrences")
    op.drop_index("ix_mistake_occurrences_user_id", table_name="mistake_occurrences")
    op.drop_table("mistake_occurrences")
    op.drop_index("ix_mistake_analyses_session_id", table_name="mistake_analyses")
    op.drop_index("ix_mistake_analyses_user_id", table_name="mistake_analyses")
    op.drop_table("mistake_analyses")
    op.drop_index("ix_submissions_status", table_name="submissions")
    op.drop_index("ix_submissions_session_id", table_name="submissions")
    op.drop_table("submissions")
    op.drop_index("ix_code_versions_session_id", table_name="code_versions")
    op.drop_table("code_versions")
    op.drop_index("ix_practice_sessions_problem_id", table_name="practice_sessions")
    op.drop_index("ix_practice_sessions_user_id", table_name="practice_sessions")
    op.drop_table("practice_sessions")
    op.drop_table("problem_concepts")
    op.drop_index("ix_problems_user_id", table_name="problems")
    op.drop_table("problems")
    op.drop_index("ix_mistake_categories_slug", table_name="mistake_categories")
    op.drop_table("mistake_categories")
    op.drop_index("ix_concepts_name", table_name="concepts")
    op.drop_table("concepts")
    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")

