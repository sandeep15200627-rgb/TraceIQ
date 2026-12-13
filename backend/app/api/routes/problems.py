import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.problem import Problem
from app.models.user import User
from app.repositories.owned import list_user_problems
from app.schemas.problem import ProblemCreate, ProblemResponse, ProblemUpdate
from app.services.problems import create_problem, require_problem, update_problem

router = APIRouter(prefix="/problems", tags=["problems"])


def render_problem(problem: Problem) -> ProblemResponse:
    return ProblemResponse(
        id=problem.id,
        title=problem.title,
        platform=problem.platform,
        external_id=problem.external_id,
        url=problem.url,
        difficulty=problem.difficulty,
        description=problem.description,
        concepts=[link.concept.name for link in problem.concepts],
        created_at=problem.created_at,
        session_count=len(problem.sessions),
    )


@router.get("", response_model=list[ProblemResponse])
def list_problems(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    problems = list_user_problems(db, user.id)
    return [render_problem(problem) for problem in problems]


@router.post("", response_model=ProblemResponse, status_code=status.HTTP_201_CREATED)
def add_problem(
    payload: ProblemCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    values = payload.model_dump(exclude={"concepts"})
    if values.get("url") is not None:
        values["url"] = str(values["url"])
    try:
        problem = create_problem(db, user.id, {**values, "concepts": payload.concepts})
        return render_problem(problem)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail="This platform problem identifier already exists"
        ) from exc


@router.get("/{problem_id}", response_model=ProblemResponse)
def get_problem(
    problem_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    problem = require_problem(db, user.id, problem_id)
    return render_problem(problem)


@router.patch("/{problem_id}", response_model=ProblemResponse)
def edit_problem(
    problem_id: uuid.UUID,
    payload: ProblemUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    problem = require_problem(db, user.id, problem_id)
    values = payload.model_dump(exclude_unset=True, exclude_none=True)
    if values.get("url") is not None:
        values["url"] = str(values["url"])
    try:
        problem = update_problem(db, problem, values)
        return render_problem(problem)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail="This platform problem identifier already exists"
        ) from exc
