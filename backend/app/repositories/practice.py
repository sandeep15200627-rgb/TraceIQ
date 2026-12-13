import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.practice import CodeVersion, PracticeSession


def next_version_number(db: Session, session_id: uuid.UUID) -> int:
    db.scalar(select(PracticeSession.id).where(PracticeSession.id == session_id).with_for_update())
    latest = db.scalar(
        select(func.max(CodeVersion.version_number)).where(CodeVersion.session_id == session_id)
    )
    return (latest or 0) + 1


def get_code_version_for_session(
    db: Session, session_id: uuid.UUID, version_id: uuid.UUID
) -> CodeVersion | None:
    return db.scalar(
        select(CodeVersion).where(
            CodeVersion.id == version_id,
            CodeVersion.session_id == session_id,
        )
    )
