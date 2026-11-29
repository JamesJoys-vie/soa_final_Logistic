"""Gateway tests: the services are replaced by httpx.MockTransport, which records every call."""
import time

import httpx
import jwt
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

JWT_SECRET = "test-secret-key-at-least-32-bytes-long"
USERS = {
    "MANAGER": {"sub": "1", "username": "manager"},
    "AUTHORIZED_STAFF": {"sub": "2", "username": "authorized_staff"},
    "STAFF": {"sub": "3", "username": "staff"},
}


def token(as_role: str, secret: str = JWT_SECRET, ttl: int = 3600, **overrides) -> str:
    now = int(time.time())
    claims = {**USERS[as_role], "role": as_role, "iat": now, "exp": now + ttl, **overrides}
    return jwt.encode(claims, secret, algorithm="HS256")


def bearer(as_role: str, **kwargs) -> dict:
    return {"Authorization": f"Bearer {token(as_role, **kwargs)}"}


class Upstreams:
    """Fake services. By default every call returns 200 echoing what arrived; tests can set a handler."""

    def __init__(self):
        self.calls: list[httpx.Request] = []
        self.handler = None

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.calls.append(request)
        if self.handler is not None:
            return self.handler(request)
        return httpx.Response(200, json={"host": request.url.host, "path": request.url.path,
                                         "query": request.url.query.decode()})

    @property
    def last(self) -> httpx.Request:
        return self.calls[-1]


@pytest.fixture
def upstreams() -> Upstreams:
    return Upstreams()


@pytest.fixture
def settings(tmp_path) -> Settings:
    return Settings(jwt_secret=JWT_SECRET, frontend_dist=str(tmp_path / "dist"), max_body_bytes=1000)


@pytest.fixture
def client(settings, upstreams):
    with TestClient(create_app(settings, transport=httpx.MockTransport(upstreams))) as client:
        yield client
