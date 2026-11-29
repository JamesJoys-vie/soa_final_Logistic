"""Token, role and trusted-header checks."""
import time

import jwt
import pytest

from tests.conftest import JWT_SECRET, bearer, token

SIGNED_IN_PATHS = ["/api/auth/me", "/api/inventory/items", "/api/shipment/vehicles", "/api/requests", "/api/users"]


@pytest.mark.parametrize("path", SIGNED_IN_PATHS)
@pytest.mark.parametrize("headers, code", [
    ({}, "UNAUTHORIZED"),
    ({"Authorization": "Bearer"}, "UNAUTHORIZED"),
    ({"Authorization": "Basic bWFuYWdlcjp4"}, "UNAUTHORIZED"),
    ({"Authorization": "Bearer not-a-jwt"}, "INVALID_TOKEN"),
])
def test_missing_or_bad_token_gives_401(client, upstreams, path, headers, code):
    response = client.get(path, headers=headers)

    assert response.status_code == 401
    assert response.json()["code"] == code
    assert response.headers["www-authenticate"] == "Bearer"
    assert upstreams.calls == []


@pytest.mark.parametrize("bad_token, code", [
    (token("MANAGER", ttl=-10), "TOKEN_EXPIRED"),
    (token("MANAGER", secret="another-secret-key-at-least-32-bytes!!"), "INVALID_TOKEN"),
    (token("MANAGER", role="ADMIN"), "INVALID_TOKEN"),
])
def test_expired_forged_or_odd_tokens_give_401(client, upstreams, bad_token, code):
    response = client.get("/api/inventory/items", headers={"Authorization": f"Bearer {bad_token}"})

    assert response.status_code == 401
    assert response.json()["code"] == code
    assert upstreams.calls == []


def test_token_without_username_gives_401(client):
    claims = {"sub": "1", "role": "MANAGER", "exp": int(time.time()) + 60}
    no_username = jwt.encode(claims, JWT_SECRET, algorithm="HS256")

    assert client.get("/api/requests", headers={"Authorization": f"Bearer {no_username}"}).status_code == 401


@pytest.mark.parametrize("role, path, status", [
    ("STAFF", "/api/shipment/vehicles", 403),
    ("AUTHORIZED_STAFF", "/api/shipment/vehicles", 200),
    ("MANAGER", "/api/shipment/vehicles", 200),
    ("STAFF", "/api/users", 403),
    ("AUTHORIZED_STAFF", "/api/users", 403),
    ("MANAGER", "/api/users", 200),
    ("STAFF", "/api/inventory/stock", 200),
    ("STAFF", "/api/requests", 200),
])
def test_role_rules(client, role, path, status):
    response = client.get(path, headers=bearer(role))

    assert response.status_code == status
    if status == 403:
        assert response.json()["code"] == "FORBIDDEN"


def test_user_headers_come_from_the_token_not_the_client(client, upstreams):
    spoofed = {**bearer("STAFF"), "X-User-Role": "MANAGER", "X-User-Name": "manager", "X-User-Id": "1",
               "X-User-Extra": "x", "X-Internal-Key": "guess", "X-Forwarded-For": "10.0.0.1"}

    client.post("/api/requests/9/approve", headers=spoofed, json={})

    sent = upstreams.last.headers
    assert (sent["x-user-id"], sent["x-user-name"], sent["x-user-role"]) == ("3", "staff", "STAFF")
    assert "x-user-extra" not in sent
    assert "x-internal-key" not in sent
    assert sent["x-forwarded-for"] != "10.0.0.1"


def test_authorization_is_passed_on_so_services_can_check_again(client, upstreams):
    headers = bearer("MANAGER")

    client.get("/api/shipment/trips", headers=headers)

    assert upstreams.last.headers["authorization"] == headers["Authorization"]


def test_login_gets_no_user_headers_even_if_sent(client, upstreams):
    client.post("/api/auth/login", headers={"X-User-Role": "MANAGER"}, json={})

    assert "x-user-role" not in upstreams.last.headers


def test_rejections_are_counted(client):
    client.get("/api/inventory/items")
    client.get("/api/shipment/vehicles", headers=bearer("STAFF"))

    metrics = client.get("/metrics").text
    assert 'gateway_rejected_total{reason="unauthorized"} 1.0' in metrics
    assert 'gateway_rejected_total{reason="forbidden"} 1.0' in metrics
