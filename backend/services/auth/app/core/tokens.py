"""Issue and verify JWT (HS256). Claims include what Shipment requires: sub, role, exp."""
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

import jwt

from app.core.errors import Unauthorized
from app.domain import CurrentUser, Role, User


def utc_now() -> datetime:
    return datetime.now(UTC)


class TokenService:
    def __init__(self, secret: str, ttl_sec: int, now: Callable[[], datetime] = utc_now):
        self._secret = secret
        self._ttl = timedelta(seconds=ttl_sec)
        self._now = now

    @property
    def ttl_sec(self) -> int:
        return int(self._ttl.total_seconds())

    def issue(self, user: User) -> str:
        issued_at = self._now()
        claims = {
            "sub": str(user.id),
            "username": user.username,
            "full_name": user.full_name,
            "role": str(user.role),
            "iat": issued_at,
            "exp": issued_at + self._ttl,
        }
        return jwt.encode(claims, self._secret, algorithm="HS256")

    def verify(self, token: str) -> CurrentUser:
        try:
            claims = jwt.decode(token, self._secret, algorithms=["HS256"],
                                options={"require": ["exp", "sub", "role", "username"]})
            return CurrentUser(id=int(claims["sub"]), username=claims["username"], role=Role(claims["role"]))
        except jwt.ExpiredSignatureError as exc:
            raise Unauthorized("Phiên đăng nhập đã hết hạn", code="TOKEN_EXPIRED") from exc
        except (jwt.InvalidTokenError, ValueError, TypeError) as exc:
            raise Unauthorized("Token không hợp lệ", code="INVALID_TOKEN") from exc
