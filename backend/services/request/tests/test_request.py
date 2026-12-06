import pytest
import os
import sys
import tempfile
import time
from pathlib import Path
from fastapi import HTTPException
from pydantic import ValidationError

service_root = Path(__file__).resolve().parents[1]
for mod in list(sys.modules.keys()):
    if mod == "app" or mod.startswith("app."):
        del sys.modules[mod]

if str(service_root) not in sys.path:
    sys.path.insert(0, str(service_root))
else:
    sys.path.remove(str(service_root))
    sys.path.insert(0, str(service_root))

temp_dir = tempfile.TemporaryDirectory()
temp_db_path = str(Path(temp_dir.name) / "test_request.db")
os.environ["DB_PATH"] = temp_db_path
os.environ["REQUEST_SUSPEND_TTL_SEC"] = "2" # 2 seconds to test auto-reject
os.environ["INVENTORY_SERVICE_URL"] = "http://mock-inventory"
os.environ["INTERNAL_API_KEY"] = "test_internal_key_123"

from app.database import init_db, get_connection
from app.services.request_service import RequestService
from app.schemas import (
    RequestCreate,
    RequestType,
    RequestApprove,
    RequestReject,
    RequestSuspend
)

init_db()

def test_create_request_default_pending():
    """New request starts PENDING and records creation history."""
    data = RequestCreate(
        item_id=1,
        type=RequestType.DAMAGED,
        content="Found 2 TV boxes with broken corners during stocktake",
        boxes=2
    )
    req = RequestService.create_request(data, username="staff_nam")
    assert req["id"] is not None
    assert req["status"] == "PENDING"
    assert req["created_by"] == "staff_nam"
    assert req["boxes"] == 2
    assert len(req["history"]) == 1
    assert req["history"][0]["to_status"] == "PENDING"

def test_approve_missing_note_raises_validation_error():
    """Approval without instruction/reason must fail (400 / ValidationError)."""
    with pytest.raises(ValidationError):
        RequestApprove(response_note="")

    with pytest.raises(ValidationError):
        RequestApprove(response_note="   ")

def test_reject_missing_reason_raises_validation_error():
    """Rejection without reason must fail (400 / ValidationError)."""
    with pytest.raises(ValidationError):
        RequestReject(response_note="")

    with pytest.raises(ValidationError):
        RequestReject(response_note="   ")

def test_suspend_request_and_deadline():
    """Manager suspend sets suspend_deadline."""
    data = RequestCreate(
        item_id=2,
        type=RequestType.SLOW_MOVING,
        content="Screen batch has been stored for over 60 days",
        boxes=0
    )
    req = RequestService.create_request(data, username="staff_hoa")
    
    # Suspend
    suspended = RequestService.suspend_request(req["id"], username="manager_dung", data=RequestSuspend(note="Waiting for supplier feedback"))
    assert suspended["status"] == "SUSPENDED"
    assert suspended["suspend_deadline"] is not None
    assert len(suspended["history"]) == 2
    assert suspended["history"][1]["to_status"] == "SUSPENDED"

def test_auto_reject_expired_suspended_request():
    """Core rule: an expired suspended request is auto-rejected with the default note, auto_decided = 1."""
    data = RequestCreate(
        item_id=3,
        type=RequestType.OTHER,
        content="Request an ad-hoc inspection of the board batch",
        boxes=0
    )
    req = RequestService.create_request(data, username="staff_hai")
    # Suspend with TTL = 2s
    RequestService.suspend_request(req["id"], username="manager_dung")
    
    # Wait 2.5s for the deadline to pass
    time.sleep(2.5)

    # Run the scheduler scan
    auto_count = RequestService.check_and_auto_reject_suspended()
    assert auto_count >= 1

    # Check the request after the scan
    updated = RequestService.get_request_by_id(req["id"])
    assert updated["status"] == "REJECTED"
    assert updated["auto_decided"] == 1
    assert updated["decided_by"] == "SYSTEM"
    assert "No handling direction from management" in updated["response_note"]

def test_reject_request_success():
    """Manager rejects a request with a reason."""
    data = RequestCreate(
        item_id=4,
        type=RequestType.NO_OUTBOUND,
        content="Microwaves have no outbound schedule",
        boxes=0
    )
    req = RequestService.create_request(data, username="staff_hoa")
    
    rejected = RequestService.reject_request(
        req["id"],
        username="manager_dung",
        data=RequestReject(response_note="Outbound plan moved to next week")
    )
    assert rejected["status"] == "REJECTED"
    assert rejected["response_note"] == "Outbound plan moved to next week"
    assert rejected["decided_by"] == "manager_dung"

def test_conflict_on_finalized_request():
    """No transitions from a final state (APPROVED, REJECTED) -> 409 Conflict."""
    data = RequestCreate(
        item_id=5,
        type=RequestType.DAMAGED,
        content="Packaging torn at the corner",
        boxes=1
    )
    req = RequestService.create_request(data, username="staff_nam")
    RequestService.reject_request(req["id"], username="manager_dung", data=RequestReject(response_note="Not significant"))

    # Try to suspend a REJECTED request
    with pytest.raises(HTTPException) as exc_info:
        RequestService.suspend_request(req["id"], username="manager_dung")
    assert exc_info.value.status_code == 409

    # Try to reject again
    with pytest.raises(HTTPException) as exc_info2:
        RequestService.reject_request(req["id"], username="manager_dung", data=RequestReject(response_note="Reject again"))
    assert exc_info2.value.status_code == 409

def test_permission_filtering():
    """List access: staff see their own, manager sees all."""
    # staff_nam lists
    staff_view = RequestService.get_requests(username="staff_nam", role="STAFF")
    for r in staff_view:
        assert r["created_by"] == "staff_nam"

    # Manager lists all
    manager_view = RequestService.get_requests(username="manager_dung", role="MANAGER")
    assert len(manager_view) >= len(staff_view)
