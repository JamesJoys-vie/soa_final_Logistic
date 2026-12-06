from fastapi import APIRouter, Depends, Header, Query, HTTPException, status
from typing import Annotated, List, Optional, Tuple
from app.services.request_service import RequestService
from app.schemas import (
    RequestCreate,
    RequestApprove,
    RequestReject,
    RequestSuspend,
    RequestResponse
)

router = APIRouter(prefix="/requests", tags=["Requests"])

# Valid roles, same as the Gateway and Auth Service
VALID_ROLES = {"MANAGER", "AUTHORIZED_STAFF", "STAFF"}

def get_current_user_context(
    x_user_name: Optional[str] = Header(None),
    x_user_role: Optional[str] = Header(None)
) -> Tuple[str, str]:
    """Read the user from the X-User-* headers the Gateway sets from the JWT.

    Missing/empty headers or an unknown role -> 401, so direct calls to port 8004 get no access.
    """
    username = (x_user_name or "").strip()
    role = (x_user_role or "").strip()
    if not username or role not in VALID_ROLES:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHORIZED", "message": "Missing or invalid user headers (X-User-Name, X-User-Role)"}
        )
    return username, role

CurrentUser = Annotated[Tuple[str, str], Depends(get_current_user_context)]

@router.post("", response_model=RequestResponse, summary="Staff creates a request (starts as Pending)")
def create_request(data: RequestCreate, user: CurrentUser):
    username, _ = user
    return RequestService.create_request(data, username)

@router.get("", response_model=List[RequestResponse], summary="List requests (staff: own, manager: all)")
def get_requests(
    user: CurrentUser,
    status: Optional[str] = Query(None, description="Filter by status: PENDING, SUSPENDED, APPROVED, REJECTED"),
    type: Optional[str] = Query(None, description="Filter by type: DAMAGED, SLOW_MOVING, NO_OUTBOUND, OTHER")
):
    username, role = user
    return RequestService.get_requests(username, role, status_filter=status, type_filter=type)

@router.get("/{id}", response_model=RequestResponse, summary="Request details and history (staff: own, manager: all)")
def get_request_by_id(id: int, user: CurrentUser):
    username, role = user
    return RequestService.get_request_by_id(id, username, role)

@router.post("/{id}/suspend", response_model=RequestResponse, summary="Manager suspends a request (4-hour deadline)")
def suspend_request(id: int, user: CurrentUser, data: Optional[RequestSuspend] = None):
    username, role = user
    if role != "MANAGER":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail={"code": "FORBIDDEN", "message": "Only a Manager can suspend requests"})
    return RequestService.suspend_request(id, username, data)

@router.post("/{id}/approve", response_model=RequestResponse, summary="Manager approves a request (instruction/reason required)")
def approve_request(id: int, data: RequestApprove, user: CurrentUser):
    username, role = user
    if role != "MANAGER":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail={"code": "FORBIDDEN", "message": "Only a Manager can approve requests"})
    return RequestService.approve_request(id, username, data)

@router.post("/{id}/reject", response_model=RequestResponse, summary="Manager rejects a request (reason required)")
def reject_request(id: int, data: RequestReject, user: CurrentUser):
    username, role = user
    if role != "MANAGER":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail={"code": "FORBIDDEN", "message": "Only a Manager can reject requests"})
    return RequestService.reject_request(id, username, data)
