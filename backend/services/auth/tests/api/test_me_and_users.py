import jwt
import pytest

from tests.conftest import bearer
from tests.support import JWT_SECRET


def test_me_returns_the_signed_in_user(client, login):
    response = client.get("/auth/me", headers=bearer(login("authorized_staff")))

    assert response.status_code == 200
    assert response.json()["role"] == "AUTHORIZED_STAFF"
    assert "password_hash" not in response.json()


@pytest.mark.parametrize("headers, code", [
    ({}, "UNAUTHORIZED"),
    ({"Authorization": "Bearer not-a-jwt"}, "INVALID_TOKEN"),
    ({"Authorization": "Basic bWFuYWdlcjp4"}, "UNAUTHORIZED"),
])
def test_me_without_a_valid_token_gives_401(client, headers, code):
    response = client.get("/auth/me", headers=headers)

    assert response.status_code == 401
    assert response.json()["code"] == code


def test_expired_token_gives_401(client, login, clock):
    clock.advance(-3601)  # issue the token just over its 1 h lifetime ago; PyJWT checks exp against real time
    response = client.get("/auth/me", headers=bearer(login("manager")))

    assert response.status_code == 401
    assert response.json()["code"] == "TOKEN_EXPIRED"


def test_token_signed_with_another_key_gives_401(client, login):
    claims = jwt.decode(login("staff"), JWT_SECRET, algorithms=["HS256"])
    forged = jwt.encode({**claims, "role": "MANAGER"}, "another-secret-key-at-least-32-bytes!!", algorithm="HS256")

    response = client.get("/users", headers=bearer(forged))

    assert response.status_code == 401
    assert response.json()["code"] == "INVALID_TOKEN"


def test_token_with_unknown_role_gives_401(client, login):
    claims = jwt.decode(login("staff"), JWT_SECRET, algorithms=["HS256"])
    token = jwt.encode({**claims, "role": "ADMIN"}, JWT_SECRET, algorithm="HS256")

    assert client.get("/auth/me", headers=bearer(token)).status_code == 401


def test_token_for_a_deleted_user_gives_401(client, login, container):
    token = login("staff")
    with container.db.transaction() as conn:
        conn.execute("DELETE FROM users WHERE username = 'staff'")

    response = client.get("/auth/me", headers=bearer(token))

    assert response.status_code == 401
    assert response.json()["code"] == "USER_NOT_FOUND"


def test_manager_lists_users_without_hashes(client, login):
    response = client.get("/users", headers=bearer(login("manager")))

    assert response.status_code == 200
    assert [user["username"] for user in response.json()] == ["manager", "authorized_staff", "staff"]
    assert all("password_hash" not in user for user in response.json())


@pytest.mark.parametrize("username", ["staff", "authorized_staff"])
def test_non_manager_cannot_list_users(client, login, username):
    response = client.get("/users", headers=bearer(login(username)))

    assert response.status_code == 403
    assert response.json()["code"] == "FORBIDDEN"


def test_users_without_token_gives_401(client):
    assert client.get("/users").status_code == 401
