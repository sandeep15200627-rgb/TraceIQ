import uuid

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.problem import Concept, Problem, ProblemConcept
from app.repositories.owned import get_owned_problem
from app.repositories.problems import add_concept, find_concept_by_name


def normalize_concepts(db: Session, concepts: list[str]) -> list[Concept]:
    normalized = list(dict.fromkeys(name.strip() for name in concepts if name.strip()))
    if any(len(name) > 100 for name in normalized):
        raise HTTPException(status_code=422, detail="Concept names must be 100 characters or fewer")
    result = []
    for name in normalized:
        concept = find_concept_by_name(db, name)
        if concept is None:
            concept = add_concept(db, name)
        result.append(concept)
    return result


def create_problem(db: Session, user_id: uuid.UUID, values: dict) -> Problem:
    concepts = normalize_concepts(db, values.pop("concepts", []))
    problem = Problem(user_id=user_id, **values)
    problem.concepts = [ProblemConcept(concept=concept) for concept in concepts]
    db.add(problem)
    db.commit()
    db.refresh(problem)
    return problem


def update_problem(db: Session, problem: Problem, values: dict) -> Problem:
    concepts = values.pop("concepts", None)
    for key, value in values.items():
        setattr(problem, key, value)
    if concepts is not None:
        problem.concepts = [
            ProblemConcept(concept=concept) for concept in normalize_concepts(db, concepts)
        ]
    db.commit()
    db.refresh(problem)
    return problem


def require_problem(db: Session, user_id: uuid.UUID, problem_id: uuid.UUID) -> Problem:
    problem = get_owned_problem(db, user_id, problem_id)
    if problem is None:
        raise HTTPException(status_code=404, detail="Problem not found")
    return problem
