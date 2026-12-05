"""Health, metrics, request ids and the frontend build."""
from pathlib import Path

import pytest

from app.core.config import ConfigError, Settings
from tests.conftest import bearer


def test_health_does_not_need_a_token(client, upstreams):
    assert client.get("/health").json() == {"status": "ok", "service": "gateway"}
    assert upstreams.calls == []


def test_metrics_are_exposed(client):
    assert "inter_service_errors_total" in client.get("/metrics").text


def test_request_id_is_created_and_passed_on(client, upstreams):
    response = client.get("/api/inventory/items", headers=bearer("STAFF"))

    request_id = response.headers["x-request-id"]
    assert len(request_id) == 32
    assert upstreams.last.headers["x-request-id"] == request_id


def test_sane_client_request_id_is_kept(client, upstreams):
    response = client.get("/api/inventory/items", headers={**bearer("STAFF"), "X-Request-Id": "demo-42"})

    assert response.headers["x-request-id"] == "demo-42"
    assert upstreams.last.headers["x-request-id"] == "demo-42"


def test_odd_client_request_id_is_replaced(client, upstreams):
    response = client.get("/api/inventory/items", headers={**bearer("STAFF"), "X-Request-Id": "a b\"<script>"})

    assert response.headers["x-request-id"] != "a b\"<script>"
    assert upstreams.last.headers["x-request-id"] == response.headers["x-request-id"]


def test_no_build_gives_a_clear_404(client):
    response = client.get("/")

    assert response.status_code == 404
    assert response.json()["code"] == "FRONTEND_NOT_BUILT"


@pytest.fixture
def dist(settings):
    path = Path(settings.frontend_dist)
    (path / "assets").mkdir(parents=True)
    (path / "index.html").write_text("<html>app</html>", encoding="utf-8")
    (path / "assets" / "app-123.js").write_text("console.log(1)", encoding="utf-8")
    (path.parent / "secret.txt").write_text("do not serve", encoding="utf-8")
    return path


@pytest.mark.parametrize("path", ["/", "/vehicles", "/assign/4", "/requests?status=PENDING"])
def test_app_routes_get_index_html(client, dist, path):
    response = client.get(path)

    assert response.status_code == 200
    assert response.text == "<html>app</html>"
    assert response.headers["cache-control"] == "no-cache"


def test_assets_are_served_with_long_cache(client, dist):
    response = client.get("/assets/app-123.js")

    assert response.text == "console.log(1)"
    assert "immutable" in response.headers["cache-control"]


def test_missing_asset_is_404_not_html(client, dist):
    assert client.get("/assets/missing.js").status_code == 404


@pytest.mark.parametrize("path", ["/../secret.txt", "/%2e%2e/secret.txt", "/assets/../../secret.txt"])
def test_files_outside_the_build_are_never_served(client, dist, path):
    response = client.get(path)

    assert "do not serve" not in response.text


def test_post_to_a_page_is_405(client, dist):
    assert client.post("/vehicles").status_code == 405


def test_config_from_env():
    settings = Settings.from_env({"JWT_SECRET": "x" * 32, "SHIPMENT_URL": "http://localhost:8003/",
                                  "HTTP_TIMEOUT_SEC": "4", "CONNECT_TIMEOUT_SEC": "1.5",
                                  "UPSTREAM_COOLDOWN_SEC": "20"})

    assert settings.upstreams["shipment"] == "http://localhost:8003"
    assert settings.upstreams["auth"] == "http://auth:8001"
    assert settings.timeout_sec == 4.0
    assert settings.connect_timeout_sec == 1.5
    assert settings.upstream_cooldown_sec == 20.0
    assert Settings.from_env({"JWT_SECRET": "x" * 32}).connect_timeout_sec == 2.0


@pytest.mark.parametrize("env", [{}, {"JWT_SECRET": "short"}])
def test_config_refuses_unsafe_secret(env):
    with pytest.raises(ConfigError):
        Settings.from_env(env)
