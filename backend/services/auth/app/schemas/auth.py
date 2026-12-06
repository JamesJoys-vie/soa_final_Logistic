"""Request and response bodies. Password hashes never appear in any response."""
from pydantic import BaseModel, ConfigDict, Field

from app.domain import Role, User


class LoginIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=72)


class UserOut(BaseModel):
    id: int
    username: str
    full_name: str
    role: Role
    created_at: str

    @classmethod
    def of(cls, user: User) -> "UserOut":
        return cls(id=user.id, username=user.username, full_name=user.full_name, role=user.role,
                   created_at=user.created_at)


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int = Field(description="Seconds until the token expires")
    user: UserOut


class ErrorOut(BaseModel):
    code: str
    message: str
    details: object | None = None
