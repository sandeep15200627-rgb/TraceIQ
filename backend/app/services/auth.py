from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.repositories.users import get_user_by_email


def register_user(db: Session, *, email: str, display_name: str, password: str) -> tuple[str, User]:
    normalized_email = email.lower()
    if get_user_by_email(db, normalized_email):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists"
        )
    user = User(
        email=normalized_email,
        display_name=display_name.strip(),
        password_hash=hash_password(password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail="An account with this email already exists"
        ) from exc
    db.refresh(user)
    return create_access_token(str(user.id)), user


def login_user(db: Session, *, email: str, password: str) -> tuple[str, User]:
    user = get_user_by_email(db, email.lower())
    if user is None or not verify_password(password, user.password_hash):
        raise HTTPException(status_code=401, detail="Email or password is incorrect")
    return create_access_token(str(user.id)), user
