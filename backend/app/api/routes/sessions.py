import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.practice import PracticeSession
from app.models.user import User
from app.repositories.owned import (
    get_owned_session,
    get_session_versions,
    list_session_submissions,
    list_session_versions,
    list_user_sessions,
)
from app.schemas.practice import (
    SessionCreate,
    SessionResponse,
    SessionUpdate,
    SubmissionCreate,
    SubmissionResponse,
    VersionCreate,
    VersionDiffResponse,
    VersionResponse,
)
from app.services.practice import (
    create_session,
    create_submission,
    create_version,
    make_diff,
    require_session,
    update_session,
)

router = APIRouter(tags=["practice"])


def render_session(session: PracticeSession) -> SessionResponse:
    submissions = sorted(session.submissions, key=lambda item: item.submitted_at, reverse=True)
    return SessionResponse(
        id=session.id,
        problem_id=session.problem_id,
        problem_title=session.problem.title,
        problem_platform=session.problem.platform,
        started_at=session.started_at,
        ended_at=session.ended_at,
        status=session.status,
        initial_approach=session.initial_approach,
        notes=session.notes,
        version_count=len(session.versions),
        submission_count=len(session.submissions),
        latest_submission_status=submissions[0].status if submissions else None,
    )


def load_session(db: Session, user_id: uuid.UUID, session_id: uuid.UUID) -> PracticeSession:
    session = get_owned_session(db, user_id, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Practice session not found")
    return session


@router.get("/sessions", response_model=list[SessionResponse])
def list_sessions(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sessions = list_user_sessions(db, user.id)
    return [render_session(session) for session in sessions]


@router.post("/sessions", response_model=SessionResponse, status_code=status.HTTP_201_CREATED)
def start_session(
    payload: SessionCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    session = create_session(
        db,
        user.id,
        payload.problem_id,
        initial_approach=payload.initial_approach,
        notes=payload.notes,
    )
    return render_session(load_session(db, user.id, session.id))


@router.get("/sessions/{session_id}", response_model=SessionResponse)
def get_session(
    session_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    return render_session(load_session(db, user.id, session_id))


@router.patch("/sessions/{session_id}", response_model=SessionResponse)
def edit_session(
    session_id: uuid.UUID,
    payload: SessionUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = require_session(db, user.id, session_id)
    update_session(db, session, payload.model_dump(exclude_unset=True))
    return render_session(load_session(db, user.id, session_id))


@router.get("/sessions/{session_id}/versions", response_model=list[VersionResponse])
def list_versions(
    session_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    session = require_session(db, user.id, session_id)
    return list_session_versions(db, session.id)


@router.post("/sessions/{session_id}/versions", response_model=VersionResponse, status_code=201)
def save_version(
    session_id: uuid.UUID,
    payload: VersionCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = require_session(db, user.id, session_id)
    version = create_version(db, session, payload.model_dump())
    return version


@router.get("/sessions/{session_id}/versions/diff", response_model=VersionDiffResponse)
def compare_versions(
    session_id: uuid.UUID,
    before: uuid.UUID = Query(),
    after: uuid.UUID = Query(),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = require_session(db, user.id, session_id)
    by_id = get_session_versions(db, session.id, before, after)
    if before not in by_id or after not in by_id:
        raise HTTPException(status_code=404, detail="One or both code versions were not found")
    first, second = by_id[before], by_id[after]
    return VersionDiffResponse(
        from_version=first.version_number,
        to_version=second.version_number,
        unified_diff=make_diff(first, second),
    )


@router.get("/sessions/{session_id}/submissions", response_model=list[SubmissionResponse])
def list_submissions(
    session_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    session = require_session(db, user.id, session_id)
    return list_session_submissions(db, session.id)


@router.post(
    "/sessions/{session_id}/submissions", response_model=SubmissionResponse, status_code=201
)
def record_submission(
    session_id: uuid.UUID,
    payload: SubmissionCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = require_session(db, user.id, session_id)
    submission = create_submission(
        db, session, payload.code_version_id, **payload.model_dump(exclude={"code_version_id"})
    )
    return submission
