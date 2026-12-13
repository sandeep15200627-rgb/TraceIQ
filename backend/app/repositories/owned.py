import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.practice import CodeVersion, PracticeSession, Submission
from app.models.problem import Problem, ProblemConcept


def list_user_problems(db: Session, user_id: uuid.UUID) -> list[Problem]:
    return list(
        db.scalars(
            select(Problem)
            .where(Problem.user_id == user_id)
            .options(
                selectinload(Problem.concepts).selectinload(ProblemConcept.concept),
                selectinload(Problem.sessions),
            )
            .order_by(Problem.created_at.desc())
        ).all()
    )


def get_owned_problem(db: Session, user_id: uuid.UUID, problem_id: uuid.UUID) -> Problem | None:
    return db.scalar(
        select(Problem)
        .where(Problem.id == problem_id, Problem.user_id == user_id)
        .options(
            selectinload(Problem.concepts).selectinload(ProblemConcept.concept),
            selectinload(Problem.sessions),
        )
    )


def get_owned_session(
    db: Session, user_id: uuid.UUID, session_id: uuid.UUID
) -> PracticeSession | None:
    return db.scalar(
        select(PracticeSession)
        .where(PracticeSession.id == session_id, PracticeSession.user_id == user_id)
        .options(
            selectinload(PracticeSession.problem)
            .selectinload(Problem.concepts)
            .selectinload(ProblemConcept.concept),
            selectinload(PracticeSession.versions),
            selectinload(PracticeSession.submissions).selectinload(Submission.code_version),
        )
    )


def list_user_sessions(db: Session, user_id: uuid.UUID) -> list[PracticeSession]:
    return list(
        db.scalars(
            select(PracticeSession)
            .where(PracticeSession.user_id == user_id)
            .options(
                selectinload(PracticeSession.problem),
                selectinload(PracticeSession.versions),
                selectinload(PracticeSession.submissions).selectinload(Submission.code_version),
            )
            .order_by(PracticeSession.started_at.desc())
        ).all()
    )


def list_session_versions(db: Session, session_id: uuid.UUID) -> list[CodeVersion]:
    return list(
        db.scalars(
            select(CodeVersion)
            .where(CodeVersion.session_id == session_id)
            .order_by(CodeVersion.version_number)
        ).all()
    )


def get_session_versions(
    db: Session, session_id: uuid.UUID, before_id: uuid.UUID, after_id: uuid.UUID
) -> dict[uuid.UUID, CodeVersion]:
    versions = db.scalars(
        select(CodeVersion).where(
            CodeVersion.session_id == session_id,
            CodeVersion.id.in_([before_id, after_id]),
        )
    ).all()
    return {item.id: item for item in versions}


def list_session_submissions(db: Session, session_id: uuid.UUID) -> list[Submission]:
    return list(
        db.scalars(
            select(Submission)
            .where(Submission.session_id == session_id)
            .order_by(Submission.submitted_at.desc())
        ).all()
    )
