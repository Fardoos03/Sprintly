from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import create_access_token, get_password_hash, verify_password
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.user import UserCreate

settings = get_settings()


class AuthService:
    def __init__(self, db: Session) -> None:
        self.users = UserRepository(db)

    def register_user(self, payload: UserCreate) -> User:
        existing = self.users.get_by_email(payload.email)
        if existing:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

        new_user = User(
            full_name=payload.full_name,
            email=payload.email,
            hashed_password=get_password_hash(payload.password),
            role=payload.role,
        )
        return self.users.create(new_user)

    def login(self, email: str, password: str) -> str:
        user = self.users.get_by_email(email)
        if not user or not verify_password(password, user.hashed_password):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

        return create_access_token(
            subject=user.email,
            role=user.role.value,
            expires_delta=timedelta(minutes=settings.access_token_expire_minutes),
        )
