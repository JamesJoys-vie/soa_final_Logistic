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

# Ba vai trò hợp lệ, trùng với Role của Gateway và Auth Service
VALID_ROLES = {"MANAGER", "AUTHORIZED_STAFF", "STAFF"}

def get_current_user_context(
    x_user_name: Optional[str] = Header(None),
    x_user_role: Optional[str] = Header(None)
) -> Tuple[str, str]:
    """Lấy người dùng từ Header do Gateway gắn sau khi kiểm tra JWT.

    Thiếu Header, Header rỗng hoặc vai trò lạ đều trả 401: không có giá trị mặc định,
    để ai gọi thẳng vào cổng 8004 mà không qua Gateway cũng không có quyền gì.
    """
    username = (x_user_name or "").strip()
    role = (x_user_role or "").strip()
    if not username or role not in VALID_ROLES:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHORIZED", "message": "Thiếu hoặc sai thông tin người dùng (X-User-Name, X-User-Role)"}
        )
    return username, role

CurrentUser = Annotated[Tuple[str, str], Depends(get_current_user_context)]

@router.post("", response_model=RequestResponse, summary="Nhân viên tạo yêu cầu xử lý mới (mặc định Chờ xử lý)")
def create_request(data: RequestCreate, user: CurrentUser):
    username, _ = user
    return RequestService.create_request(data, username)

@router.get("", response_model=List[RequestResponse], summary="Xem danh sách yêu cầu (Nhân viên: của mình, Quản lý: tất cả)")
def get_requests(
    user: CurrentUser,
    status: Optional[str] = Query(None, description="Lọc theo trạng thái: PENDING, SUSPENDED, APPROVED, REJECTED"),
    type: Optional[str] = Query(None, description="Lọc theo loại: DAMAGED, SLOW_MOVING, NO_OUTBOUND, OTHER")
):
    username, role = user
    return RequestService.get_requests(username, role, status_filter=status, type_filter=type)

@router.get("/{id}", response_model=RequestResponse, summary="Chi tiết yêu cầu và lịch sử (Nhân viên: của mình, Quản lý: tất cả)")
def get_request_by_id(id: int, user: CurrentUser):
    username, role = user
    return RequestService.get_request_by_id(id, username, role)

@router.post("/{id}/suspend", response_model=RequestResponse, summary="Quản lý chuyển yêu cầu sang Treo (hạn 4 giờ)")
def suspend_request(id: int, user: CurrentUser, data: Optional[RequestSuspend] = None):
    username, role = user
    if role != "MANAGER":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail={"code": "FORBIDDEN", "message": "Chỉ Quản lý mới có quyền chuyển trạng thái Treo"})
    return RequestService.suspend_request(id, username, data)

@router.post("/{id}/approve", response_model=RequestResponse, summary="Quản lý Chấp thuận yêu cầu (Bắt buộc kèm chỉ dẫn/lý do)")
def approve_request(id: int, data: RequestApprove, user: CurrentUser):
    username, role = user
    if role != "MANAGER":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail={"code": "FORBIDDEN", "message": "Chỉ Quản lý mới có quyền Chấp thuận yêu cầu"})
    return RequestService.approve_request(id, username, data)

@router.post("/{id}/reject", response_model=RequestResponse, summary="Quản lý Từ chối yêu cầu (Bắt buộc kèm lý do)")
def reject_request(id: int, data: RequestReject, user: CurrentUser):
    username, role = user
    if role != "MANAGER":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail={"code": "FORBIDDEN", "message": "Chỉ Quản lý mới có quyền Từ chối yêu cầu"})
    return RequestService.reject_request(id, username, data)
