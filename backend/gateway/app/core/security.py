"""Verify the JWT issued by Auth (HS256, same JWT_SECRET). The gateway never issues tokens."""
from dataclasses import dataclass
from enum import StrEnum

import jwt

from app.core.errors import Unauthorized


class Role(StrEnum):
    MANAGER = "MANAGER"
    STAFF = "STAFF"
    AUTHORIZED_STAFF = "AUTHORIZED_STAFF"


@dataclass(frozen=True)
class CurrentUser:
    id: str
    username: str
    role: Role


class TokenVerifier:
    def __init__(self, secret: str):
        self._secret = secret

    def verify(self, authorization: str | None) -> CurrentUser:
        scheme, _, token = (authorization or "").partition(" ")
        if scheme.lower() != "bearer" or not token.strip():
            raise Unauthorized("Thiếu token Bearer")
        try:
            claims = jwt.decode(token.strip(), self._secret, algorithms=["HS256"],
                                options={"require": ["exp", "sub", "role", "username"]})
            return CurrentUser(id=str(claims["sub"]), username=str(claims["username"]), role=Role(claims["role"]))
        except jwt.ExpiredSignatureError as exc:
            raise Unauthorized("Phiên đăng nhập đã hết hạn", code="TOKEN_EXPIRED") from exc
        except (jwt.InvalidTokenError, ValueError, TypeError) as exc:
            raise Unauthorized("Token không hợp lệ", code="INVALID_TOKEN") from exc
