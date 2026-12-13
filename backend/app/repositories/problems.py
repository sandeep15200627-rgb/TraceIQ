from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.problem import Concept


def find_concept_by_name(db: Session, name: str) -> Concept | None:
    return db.scalar(select(Concept).where(Concept.name.ilike(name)))


def add_concept(db: Session, name: str) -> Concept:
    concept = Concept(name=name)
    db.add(concept)
    db.flush()
    return concept
