import jwt
import pytest

from tests.support import JWT_SECRET, PASSWORDS


@pytest.mark.parametrize("username", sorted(PASSWORDS))
def test_login_returns_token_and_user(client, username):
    response = client.post("/auth/login", json={"username": username, "password": PASSWORDS[username]})

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == 3600
    assert body["user"]["username"] == username
    assert "password_hash" not in body["user"]


def test_token_has_the_claims_other_services_need(client):
    response = client.post("/auth/login", json={"username": "manager", "password": PASSWORDS["manager"]})
    claims = jwt.decode(response.json()["access_token"], JWT_SECRET, algorithms=["HS256"])

    assert claims["sub"] == "1"  # a string: Shipment uses it as the user id
    assert claims["role"] == "MANAGER"
    assert claims["username"] == "manager"
    assert claims["exp"] - claims["iat"] == 3600


@pytest.mark.parametrize("username, password", [
    ("manager", "wrong-password"),
    ("nobody", "whatever"),
    ("MANAGER", PASSWORDS["manager"]),  # usernames are case sensitive
])
def test_bad_credentials_give_the_same_401(client, username, password):
    response = client.post("/auth/login", json={"username": username, "password": password})

    assert response.status_code == 401
    assert response.json()["code"] == "INVALID_CREDENTIALS"
    assert response.headers["WWW-Authenticate"] == "Bearer"


@pytest.mark.parametrize("body", [
    {},
    {"username": "manager"},
    {"username": "", "password": "x"},
    {"username": "manager", "password": "x" * 73},
    {"username": "manager", "password": "x", "role": "MANAGER"},
])
def test_invalid_body_gives_400(client, body):
    response = client.post("/auth/login", json=body)

    assert response.status_code == 400
    assert response.json()["code"] == "VALIDATION_ERROR"


def test_validation_error_does_not_echo_the_password(client):
    response = client.post("/auth/login", json={"username": "", "password": "my-secret-password"})

    assert "my-secret-password" not in response.text


def test_login_attempts_are_counted(client):
    client.post("/auth/login", json={"username": "manager", "password": PASSWORDS["manager"]})
    client.post("/auth/login", json={"username": "manager", "password": "wrong"})
    client.post("/auth/login", json={"username": "manager", "password": "wrong"})

    metrics = client.get("/metrics").text
    assert 'login_attempts_total{result="success"} 1.0' in metrics
    assert 'login_attempts_total{result="failure"} 2.0' in metrics
