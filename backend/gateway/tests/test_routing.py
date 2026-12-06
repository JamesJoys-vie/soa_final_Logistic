"""Which public path reaches which service, at which path."""
import httpx
import pytest

from tests.conftest import bearer


@pytest.mark.parametrize("public, host, path", [
    ("/api/auth/me", "auth", "/auth/me"),
    ("/api/users", "auth", "/users"),
    ("/api/inventory/items", "inventory", "/items"),
    ("/api/inventory/stock/3", "inventory", "/stock/3"),
    ("/api/shipment/vehicles", "shipment", "/vehicles"),
    ("/api/shipment/assignments/7/confirm", "shipment", "/assignments/7/confirm"),
    ("/api/requests", "request", "/requests"),
    ("/api/requests/5", "request", "/requests/5"),
])
def test_routes_to_the_right_service(client, upstreams, public, host, path):
    response = client.get(public, headers=bearer("MANAGER"))

    assert response.status_code == 200
    assert (upstreams.last.url.host, upstreams.last.url.path) == (host, path)


def test_login_is_public_and_post_only(client, upstreams):
    assert client.post("/api/auth/login", json={"username": "u", "password": "p"}).status_code == 200
    assert upstreams.last.url.path == "/auth/login"

    assert client.get("/api/auth/login").status_code == 401  # GET falls through to /api/auth, which needs a token


def test_query_string_and_body_are_forwarded(client, upstreams):
    client.post("/api/shipment/assignments?dry=1&x=a%20b", headers=bearer("MANAGER"), json={"vehicle_id": 4})

    sent = upstreams.last
    assert sent.method == "POST"
    assert sent.url.query == b"dry=1&x=a%20b"
    assert sent.read() == b'{"vehicle_id":4}'
    assert sent.headers["content-type"] == "application/json"


@pytest.mark.parametrize("method", ["PUT", "PATCH", "DELETE"])
def test_other_methods_are_forwarded(client, upstreams, method):
    response = client.request(method, "/api/shipment/vehicles/1/status", headers=bearer("MANAGER"))

    assert response.status_code == 200
    assert upstreams.last.method == method


@pytest.mark.parametrize("path", [
    "/api/inventory/internal/reservations",
    "/api/inventory/INTERNAL/reservations",
    "/api/inventory//internal/receipts",
    "/api/inventory/stock/../internal/adjustments",
    "/api/inventory/%2E%2E/internal/departures",
    "/api/shipment/metrics",
    "/api/shipment/health",
    "/api/inventory/internal",
])
def test_internal_and_ops_paths_are_never_forwarded(client, upstreams, path):
    response = client.post(path, headers=bearer("MANAGER"))

    assert response.status_code == 404
    assert response.json()["code"] == "ROUTE_NOT_FOUND"
    assert upstreams.calls == []


@pytest.mark.parametrize("path", ["/api", "/api/", "/api/unknown/x", "/api/authx", "/api/requestsX"])
def test_unknown_api_paths_give_404_json(client, upstreams, path):
    response = client.get(path, headers=bearer("MANAGER"))

    assert response.status_code == 404
    assert set(response.json()) == {"code", "message", "details"}
    assert upstreams.calls == []


def test_upstream_status_body_and_headers_come_back(client, upstreams):
    upstreams.handler = lambda _: httpx.Response(409, json={"code": "CONFLICT", "message": "out of stock"},
                                                 headers={"X-Custom": "1", "Connection": "close"})

    response = client.post("/api/shipment/assignments", headers=bearer("MANAGER"))

    assert response.status_code == 409
    assert response.json()["message"] == "out of stock"
    assert response.headers["x-custom"] == "1"


def test_body_over_the_limit_gives_413(client, upstreams):
    response = client.post("/api/requests", headers=bearer("STAFF"), content=b"x" * 1001)

    assert response.status_code == 413
    assert upstreams.calls == []
