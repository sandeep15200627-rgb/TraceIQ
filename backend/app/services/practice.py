import uuid
from datetime import UTC, datetime
from difflib import unified_diff

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.practice import CodeVersion, PracticeSession, Submission
from app.repositories.owned import get_owned_problem, get_owned_session
from app.repositories.practice import get_code_version_for_session, next_version_number


def require_session(db: Session, user_id: uuid.UUID, session_id: uuid.UUID) -> PracticeSession:
    session = get_owned_session(db, user_id, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Practice session not found")
    return session


def create_session(
    db: Session, user_id: uuid.UUID, problem_id: uuid.UUID, **values
) -> PracticeSession:
    problem = get_owned_problem(db, user_id, problem_id)
    if problem is None:
        raise HTTPException(status_code=404, detail="Problem not found")
    session = PracticeSession(user_id=user_id, problem_id=problem_id, **values)
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


def update_session(db: Session, session: PracticeSession, values: dict) -> PracticeSession:
    status = values.pop("status", None)
    for key, value in values.items():
        setattr(session, key, value)
    if status is not None:
        if session.status != "active" and status != session.status:
            raise HTTPException(
                status_code=409, detail="A closed session cannot be reopened or changed"
            )
        session.status = status
        session.ended_at = datetime.now(UTC) if status != "active" else None
    db.commit()
    db.refresh(session)
    return session


def create_version(db: Session, session: PracticeSession, values: dict) -> CodeVersion:
    if session.status != "active":
        raise HTTPException(
            status_code=409, detail="Code versions can only be added to an active session"
        )
    next_number = next_version_number(db, session.id)
    values = dict(values)
    values["version_metadata"] = values.pop("metadata", {})
    version = CodeVersion(session_id=session.id, version_number=next_number, **values)
    db.add(version)
    db.commit()
    db.refresh(version)
    return version


def create_submission(
    db: Session, session: PracticeSession, version_id: uuid.UUID, **values
) -> Submission:
    version = get_code_version_for_session(db, session.id, version_id)
    if version is None:
        raise HTTPException(status_code=422, detail="Code version does not belong to this session")
    submission = Submission(session_id=session.id, code_version_id=version.id, **values)
    db.add(submission)
    db.commit()
    db.refresh(submission)
    return submission


def make_diff(before: CodeVersion, after: CodeVersion) -> str:
    return "".join(
        unified_diff(
            before.code.splitlines(keepends=True),
            after.code.splitlines(keepends=True),
            fromfile=f"version-{before.version_number}",
            tofile=f"version-{after.version_number}",
        )
    )
