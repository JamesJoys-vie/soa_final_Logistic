"""Auth service tests: one temporary SQLite file per test."""
import pytest
from fastapi.testclient import TestClient

from app.container import Container
from app.main import create_app
from tests.support import PASSWORDS, FakeClock, make_settings


@pytest.fixture
def clock() -> FakeClock:
    return FakeClock()


@pytest.fixture
def container(tmp_path, clock) -> Container:
    return Container(make_settings(tmp_path), now=clock)


@pytest.fixture
def client(container):
    with TestClient(create_app(container)) as client:
        yield client


@pytest.fixture
def login(client):
    """login("manager") returns the token for that seeded user."""
    def _login(username: str) -> str:
        response = client.post("/auth/login", json={"username": username, "password": PASSWORDS[username]})
        assert response.status_code == 200, response.text
        return response.json()["access_token"]
    return _login


def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}
