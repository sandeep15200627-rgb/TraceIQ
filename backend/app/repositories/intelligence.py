import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.intelligence import (
    MistakeAnalysis,
    MistakeCategory,
    MistakeOccurrence,
    Recommendation,
    RecommendationEvidence,
)
from app.models.practice import CodeVersion, PracticeSession, Submission
from app.models.problem import Concept, Problem, ProblemConcept


def list_session_analyses(db: Session, user_id: uuid.UUID, session_id: uuid.UUID):
    return list(
        db.scalars(
            select(MistakeAnalysis)
            .where(
                MistakeAnalysis.session_id == session_id,
                MistakeAnalysis.user_id == user_id,
            )
            .order_by(MistakeAnalysis.created_at.desc())
        ).all()
    )


def list_mistake_rows(db: Session, user_id: uuid.UUID):
    return db.execute(
        select(MistakeOccurrence, MistakeCategory, Concept, PracticeSession, Problem)
        .join(MistakeCategory, MistakeCategory.id == MistakeOccurrence.category_id)
        .outerjoin(Concept, Concept.id == MistakeOccurrence.concept_id)
        .join(PracticeSession, PracticeSession.id == MistakeOccurrence.session_id)
        .join(Problem, Problem.id == PracticeSession.problem_id)
        .where(MistakeOccurrence.user_id == user_id)
        .order_by(MistakeOccurrence.id.desc())
    ).all()


def list_recommendations(db: Session, user_id: uuid.UUID):
    return list(
        db.scalars(
            select(Recommendation)
            .where(Recommendation.user_id == user_id)
            .order_by(Recommendation.created_at.desc())
        ).all()
    )


def get_recommendation_sources(db: Session, user_id: uuid.UUID):
    return db.execute(
        select(MistakeOccurrence, MistakeCategory, Concept, PracticeSession, Problem)
        .join(MistakeCategory, MistakeCategory.id == MistakeOccurrence.category_id)
        .outerjoin(Concept, Concept.id == MistakeOccurrence.concept_id)
        .join(PracticeSession, PracticeSession.id == MistakeOccurrence.session_id)
        .join(Problem, Problem.id == PracticeSession.problem_id)
        .where(MistakeOccurrence.user_id == user_id)
    ).all()


def get_or_create_categories(db: Session, labels: dict[str, str]) -> dict[str, MistakeCategory]:
    categories = db.scalars(
        select(MistakeCategory).where(MistakeCategory.slug.in_(list(labels)))
    ).all()
    by_slug = {item.slug: item for item in categories}
    for slug, label in labels.items():
        if slug not in by_slug:
            category = MistakeCategory(slug=slug, label=label)
            db.add(category)
            db.flush()
            by_slug[slug] = category
    return by_slug


def get_prior_mistake_rows(
    db: Session,
    user_id: uuid.UUID,
    category_id: uuid.UUID,
    concept_id: uuid.UUID | None,
):
    return db.execute(
        select(MistakeOccurrence, PracticeSession, Problem)
        .join(PracticeSession, PracticeSession.id == MistakeOccurrence.session_id)
        .join(Problem, Problem.id == PracticeSession.problem_id)
        .where(
            MistakeOccurrence.user_id == user_id,
            MistakeOccurrence.category_id == category_id,
            MistakeOccurrence.concept_id == concept_id,
        )
        .order_by(MistakeOccurrence.id)
    ).all()


def get_open_recommendation(db: Session, user_id: uuid.UUID, title: str):
    return db.scalar(
        select(Recommendation).where(
            Recommendation.user_id == user_id,
            Recommendation.title == title,
            Recommendation.status == "open",
        )
    )


def find_unattempted_problem_for_concept(
    db: Session,
    user_id: uuid.UUID,
    concept_name: str,
    excluded_problem_ids: set[uuid.UUID],
):
    return db.scalar(
        select(Problem.id)
        .join(ProblemConcept, ProblemConcept.problem_id == Problem.id)
        .join(Concept, Concept.id == ProblemConcept.concept_id)
        .where(
            Problem.user_id == user_id,
            Concept.name == concept_name,
            Problem.id.not_in(excluded_problem_ids),
        )
        .order_by(Problem.created_at)
    )


def has_recommendation_evidence(
    db: Session, recommendation_id: uuid.UUID, occurrence_id: uuid.UUID
) -> bool:
    return db.get(RecommendationEvidence, (recommendation_id, occurrence_id)) is not None


def get_owned_recommendation(db: Session, user_id: uuid.UUID, recommendation_id: uuid.UUID):
    return db.scalar(
        select(Recommendation).where(
            Recommendation.id == recommendation_id,
            Recommendation.user_id == user_id,
        )
    )


def get_dashboard_sources(db: Session, user_id: uuid.UUID):
    problems = db.scalars(
        select(Problem)
        .where(Problem.user_id == user_id)
        .options(
            selectinload(Problem.concepts).selectinload(ProblemConcept.concept),
            selectinload(Problem.sessions).selectinload(PracticeSession.submissions),
        )
    ).all()
    occurrences = db.execute(
        select(MistakeCategory.label, MistakeCategory.slug, MistakeOccurrence.session_id)
        .join(MistakeCategory, MistakeCategory.id == MistakeOccurrence.category_id)
        .where(MistakeOccurrence.user_id == user_id)
    ).all()
    return list(problems), occurrences


def get_graph_sources(db: Session, user_id: uuid.UUID):
    problems = db.scalars(
        select(Problem)
        .where(Problem.user_id == user_id)
        .options(selectinload(Problem.concepts).selectinload(ProblemConcept.concept))
        .order_by(Problem.created_at.desc())
    ).all()
    sessions = db.scalars(
        select(PracticeSession)
        .where(PracticeSession.user_id == user_id)
        .options(selectinload(PracticeSession.problem))
        .order_by(PracticeSession.started_at.desc())
        .limit(100)
    ).all()
    versions = db.scalars(
        select(CodeVersion)
        .join(PracticeSession, PracticeSession.id == CodeVersion.session_id)
        .where(PracticeSession.user_id == user_id)
        .order_by(CodeVersion.created_at.desc())
        .limit(150)
    ).all()
    submissions = db.scalars(
        select(Submission)
        .join(PracticeSession, PracticeSession.id == Submission.session_id)
        .where(PracticeSession.user_id == user_id)
        .order_by(Submission.submitted_at.desc())
        .limit(150)
    ).all()
    occurrences = db.scalars(
        select(MistakeOccurrence)
        .where(MistakeOccurrence.user_id == user_id)
        .order_by(MistakeOccurrence.id.desc())
        .limit(100)
    ).all()
    recommendations = db.scalars(
        select(Recommendation)
        .where(Recommendation.user_id == user_id)
        .order_by(Recommendation.created_at.desc())
        .limit(50)
    ).all()
    categories = db.scalars(select(MistakeCategory)).all()
    return problems, sessions, versions, submissions, occurrences, recommendations, categories
