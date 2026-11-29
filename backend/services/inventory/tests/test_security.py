"""Khóa nội bộ: bắt buộc khi khởi động, và được kiểm tra trước khi đọc body của /internal/*."""
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))

# Chạy cùng test_inventory.py thì dùng lại cấu hình của file đó; chạy riêng thì dùng CSDL tạm bên dưới
temp_dir = tempfile.TemporaryDirectory()
os.environ.setdefault("DB_PATH", str(Path(temp_dir.name) / "test_security.db"))
os.environ.setdefault("INTERNAL_API_KEY", "test_internal_key_123")

from fastapi.testclient import TestClient  # noqa: E402
from app.config import settings  # noqa: E402
from app.main import app  # noqa: E402

INTERNAL_POSTS = [
    "/internal/reservations",
    "/internal/reservations/A-1/commit",
    "/internal/reservations/A-1/release",
    "/internal/receipts",
    "/internal/departures",
    "/internal/adjustments",
]


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.mark.parametrize("path", INTERNAL_POSTS)
@pytest.mark.parametrize("headers", [{}, {"X-Internal-Key": "wrong_key"}], ids=["no-key", "wrong-key"])
def test_bad_key_gets_403_before_body_validation(client, path, headers):
    response = client.post(path, json={}, headers=headers)
    assert response.status_code == 403, response.text
    assert response.json()["code"] == "UNAUTHORIZED_SERVICE"


def test_valid_key_reaches_body_validation(client):
    response = client.post("/internal/reservations", json={}, headers={"X-Internal-Key": settings.INTERNAL_API_KEY})
    assert response.status_code == 400
    assert response.json()["code"] == "VALIDATION_ERROR"


# --- API công khai (/items, /stock): bắt buộc X-User-Name và X-User-Role hợp lệ do Gateway gắn ---

PUBLIC_GETS = ["/items", "/stock", "/stock/1", "/stock/movements", "/stock/flags"]

BAD_USER_HEADERS = [
    pytest.param({}, id="no-headers"),
    pytest.param({"X-User-Role": "MANAGER"}, id="role-only"),
    pytest.param({"X-User-Name": "manager_lan"}, id="name-only"),
    pytest.param({"X-User-Name": "  ", "X-User-Role": "MANAGER"}, id="blank-name"),
    pytest.param({"X-User-Name": "x", "X-User-Role": "ADMIN"}, id="unknown-role"),
    pytest.param({"X-User-Name": "x", "X-User-Role": "manager"}, id="lowercase-role"),
    pytest.param({"X-Internal-Key": "test_internal_key_123"}, id="service-key-only"),
]


@pytest.mark.parametrize("path", PUBLIC_GETS)
@pytest.mark.parametrize("headers", BAD_USER_HEADERS)
def test_public_routes_reject_missing_or_invalid_user(client, path, headers):
    response = client.get(path, headers=headers)
    assert response.status_code == 401, response.text
    assert response.json()["code"] == "UNAUTHORIZED"


@pytest.mark.parametrize("role", ["MANAGER", "AUTHORIZED_STAFF", "STAFF"])
def test_every_signed_in_role_can_read(client, role):
    for path in PUBLIC_GETS:
        response = client.get(path, headers={"X-User-Name": "user_" + role.lower(), "X-User-Role": role})
        assert response.status_code == 200, (path, response.text)


def test_health_and_metrics_stay_open(client):
    assert client.get("/health").status_code == 200
    assert client.get("/metrics/").status_code == 200


def import_config(internal_key):
    env = {k: v for k, v in os.environ.items() if k != "INTERNAL_API_KEY"}
    env["PYTHONUTF8"] = "1"
    if internal_key is not None:
        env["INTERNAL_API_KEY"] = internal_key
    # Tiến trình mới để không đụng tới module app đã nạp ở trên
    return subprocess.run([sys.executable, "-c", "from app.config import settings; print(settings.INTERNAL_API_KEY)"],
                          cwd=SERVICE_ROOT, env=env, capture_output=True, text=True, encoding="utf-8")


@pytest.mark.parametrize("internal_key", [None, "", "   "], ids=["unset", "empty", "blank"])
def test_missing_internal_key_stops_startup(internal_key):
    result = import_config(internal_key)
    assert result.returncode != 0
    assert "ConfigError" in result.stderr and "INTERNAL_API_KEY" in result.stderr


def test_internal_key_is_read_from_env():
    result = import_config("key-from-env")
    assert result.returncode == 0, result.stderr
    assert result.stdout.strip() == "key-from-env"


# --- Dạng lỗi chung { code, message, details }; dữ liệu sai trả 400 ---

USER = {"X-User-Name": "manager_lan", "X-User-Role": "MANAGER"}


def test_errors_use_the_shared_shape(client):
    body = client.get("/items").json()
    assert set(body) == {"code", "message", "details"}
    assert "detail" not in body


def test_bad_path_parameter_gives_400(client):
    response = client.get("/stock/abc", headers=USER)
    assert response.status_code == 400
    body = response.json()
    assert body["code"] == "VALIDATION_ERROR"
    assert body["details"][0]["field"] == "item_id"


def test_unknown_route_gives_shared_404(client):
    response = client.get("/khong-ton-tai", headers=USER)
    assert response.status_code == 404
    assert response.json() == {"code": "HTTP_404", "message": "Not Found", "details": None}


def test_stock_shortage_keeps_the_short_lines(client):
    # Shipment đọc code và details của lỗi 409 này để báo dòng hàng thiếu
    response = client.post("/internal/reservations",
                           json={"assignment_id": "shape-test", "lines": [{"item_id": 1, "boxes": 10**9}]},
                           headers={"X-Internal-Key": settings.INTERNAL_API_KEY})
    assert response.status_code == 409
    body = response.json()
    assert body["code"] == "STOCK_INSUFFICIENT"
    assert isinstance(body["details"], list) and body["details"][0]["item_id"] == 1
