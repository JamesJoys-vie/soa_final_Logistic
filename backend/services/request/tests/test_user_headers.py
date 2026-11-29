"""Mọi API /requests phải có X-User-Name và X-User-Role hợp lệ do Gateway gắn; thiếu hoặc sai trả 401."""
import os
import sys
import tempfile
from pathlib import Path

import pytest

service_root = Path(__file__).resolve().parents[1]
if str(service_root) not in sys.path:
    sys.path.insert(0, str(service_root))

# Không xóa module app.* đã nạp: nạp lại sẽ đăng ký trùng metric Prometheus.
# Chạy riêng file này thì dùng CSDL tạm bên dưới; chạy cùng test_request.py thì dùng CSDL tạm của file đó.
temp_dir = tempfile.TemporaryDirectory()
os.environ.setdefault("DB_PATH", str(Path(temp_dir.name) / "test_user_headers.db"))
os.environ.setdefault("INVENTORY_SERVICE_URL", "http://mock-inventory")
os.environ.setdefault("INTERNAL_API_KEY", "test_internal_key_123")

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402

STAFF = {"X-User-Name": "staff_nam", "X-User-Role": "STAFF"}
MANAGER = {"X-User-Name": "manager_lan", "X-User-Role": "MANAGER"}
NEW_REQUEST = {"item_id": 1, "type": "DAMAGED", "content": "Thùng bị móp", "boxes": 1}


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="module")
def request_id(client):
    response = client.post("/requests", json=NEW_REQUEST, headers=STAFF)
    assert response.status_code == 200
    return response.json()["id"]


BAD_HEADERS = [
    pytest.param({}, id="no-headers"),
    pytest.param({"X-User-Role": "MANAGER"}, id="role-only"),
    pytest.param({"X-User-Name": "manager_lan"}, id="name-only"),
    pytest.param({"X-User-Name": "  ", "X-User-Role": "MANAGER"}, id="blank-name"),
    pytest.param({"X-User-Name": "x", "X-User-Role": "ADMIN"}, id="unknown-role"),
    pytest.param({"X-User-Name": "x", "X-User-Role": "manager"}, id="lowercase-role"),
]


@pytest.mark.parametrize("headers", BAD_HEADERS)
def test_every_route_rejects_missing_or_invalid_user(client, request_id, headers):
    calls = [
        ("post", "/requests", NEW_REQUEST),
        ("get", "/requests", None),
        ("get", f"/requests/{request_id}", None),
        ("post", f"/requests/{request_id}/suspend", None),
        ("post", f"/requests/{request_id}/approve", {"response_note": "Tiêu hủy"}),
        ("post", f"/requests/{request_id}/reject", {"response_note": "Không hợp lệ"}),
    ]
    for method, path, body in calls:
        response = client.request(method.upper(), path, json=body, headers=headers)
        assert response.status_code == 401, (method, path, response.text)
        assert response.json()["code"] == "UNAUTHORIZED"


def test_auth_is_checked_before_body_validation(client):
    response = client.post("/requests", json={})
    assert response.status_code == 401


def test_request_is_saved_under_the_header_user(client, request_id):
    response = client.get(f"/requests/{request_id}", headers=STAFF)
    assert response.status_code == 200
    assert response.json()["created_by"] == "staff_nam"


def test_staff_cannot_suspend(client, request_id):
    response = client.post(f"/requests/{request_id}/suspend", headers=STAFF)
    assert response.status_code == 403


def test_manager_can_suspend(client, request_id):
    response = client.post(f"/requests/{request_id}/suspend", headers=MANAGER)
    assert response.status_code == 200
    assert response.json()["status"] == "SUSPENDED"


def test_health_stays_open(client):
    assert client.get("/health").status_code == 200


# --- Xem chi tiết: Nhân viên chỉ xem yêu cầu của mình, Quản lý xem tất cả ---

OTHER_STAFF = {"X-User-Name": "staff_binh", "X-User-Role": "STAFF"}
OTHER_AUTHORIZED = {"X-User-Name": "auth_staff_an", "X-User-Role": "AUTHORIZED_STAFF"}


@pytest.mark.parametrize("headers", [OTHER_STAFF, OTHER_AUTHORIZED], ids=["staff", "authorized-staff"])
def test_other_staff_cannot_read_the_request(client, request_id, headers):
    response = client.get(f"/requests/{request_id}", headers=headers)
    assert response.status_code == 404
    # Giống hệt yêu cầu không tồn tại, để không lộ là id này có thật
    missing = client.get("/requests/999999", headers=headers)
    assert response.json()["code"] == missing.json()["code"] == "REQUEST_NOT_FOUND"


def test_manager_can_read_any_request(client, request_id):
    response = client.get(f"/requests/{request_id}", headers=MANAGER)
    assert response.status_code == 200
    assert response.json()["created_by"] == "staff_nam"


def test_detail_matches_list_visibility(client, request_id):
    listed = {r["id"] for r in client.get("/requests", headers=OTHER_STAFF).json()}
    assert request_id not in listed


# --- Dạng lỗi chung { code, message, details }; dữ liệu sai trả 400 ---

@pytest.mark.parametrize("action, body", [
    ("approve", {}),
    ("approve", {"response_note": ""}),
    ("approve", {"response_note": "   "}),
    ("reject", {}),
    ("reject", {"response_note": "   "}),
], ids=["approve-missing", "approve-empty", "approve-blank", "reject-missing", "reject-blank"])
def test_decision_without_note_gives_400(client, action, body):
    created = client.post("/requests", json=NEW_REQUEST, headers=STAFF).json()
    response = client.post(f"/requests/{created['id']}/{action}", json=body, headers=MANAGER)
    assert response.status_code == 400, response.text
    error = response.json()
    assert error["code"] == "VALIDATION_ERROR"
    assert error["details"][0]["field"] == "response_note"


def test_blank_note_message_comes_from_the_validator(client):
    created = client.post("/requests", json=NEW_REQUEST, headers=STAFF).json()
    error = client.post(f"/requests/{created['id']}/approve", json={"response_note": "   "}, headers=MANAGER).json()
    assert error["details"][0]["message"] == "Chấp thuận bắt buộc phải có chỉ dẫn hoặc lý do cụ thể"


def test_errors_use_the_shared_shape(client):
    body = client.get("/requests/999999", headers=MANAGER).json()
    assert set(body) == {"code", "message", "details"}
    assert body["code"] == "REQUEST_NOT_FOUND"


def test_manager_only_actions_give_forbidden_code(client, request_id):
    for action in ["suspend", "approve", "reject"]:
        response = client.post(f"/requests/{request_id}/{action}", json={"response_note": "x"}, headers=STAFF)
        assert response.status_code == 403
        assert response.json()["code"] == "FORBIDDEN"


def test_bad_id_gives_400(client):
    response = client.get("/requests/abc", headers=MANAGER)
    assert response.status_code == 400
    assert response.json()["details"][0]["field"] == "id"
