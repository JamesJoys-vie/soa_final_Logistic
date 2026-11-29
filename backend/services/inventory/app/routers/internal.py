import hmac
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status
from app.config import settings
from app.services.inventory_service import InventoryService
from app.schemas import (
    ReservationCreateRequest,
    ReservationResponse,
    TripReceiptRequest,
    TripDepartureRequest,
    AdjustmentRequest
)

def verify_internal_key(x_internal_key: Optional[str] = Header(None)):
    """Xác thực khóa bảo mật giữa các microservices nội bộ"""
    # compare_digest: thời gian so sánh không phụ thuộc vào số ký tự đúng
    if not x_internal_key or not hmac.compare_digest(x_internal_key.encode(), settings.INTERNAL_API_KEY.encode()):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "UNAUTHORIZED_SERVICE", "message": "Truy cập API nội bộ bị từ chối: Khóa dịch vụ không hợp lệ"}
        )

# Kiểm tra khóa ở mức router: chạy trước khi đọc body, nên thiếu khóa luôn trả 403 (không lộ cấu trúc body qua lỗi 422)
router = APIRouter(
    prefix="/internal",
    tags=["Internal APIs (Shipment & Request Calls)"],
    dependencies=[Depends(verify_internal_key)]
)

@router.post("/reservations", response_model=ReservationResponse, summary="Giữ chỗ hàng trọn gói cho lần gán")
def create_reservation(data: ReservationCreateRequest):
    return InventoryService.create_reservation(data)

@router.post("/reservations/{assignment_id}/commit", summary="Chốt giữ chỗ: reserved chuyển sang allocated")
def commit_reservation(assignment_id: str):
    return InventoryService.commit_reservation(assignment_id)

@router.post("/reservations/{assignment_id}/release", summary="Nhả giữ chỗ: hoàn lại reserved")
def release_reservation(assignment_id: str):
    return InventoryService.release_reservation(assignment_id)

@router.post("/receipts", summary="Xe lượt đến thả xong: incoming chuyển sang on_hand")
def process_receipt(data: TripReceiptRequest):
    return InventoryService.process_receipt(data)

@router.post("/departures", summary="Xe rời kho: trừ allocated và on_hand")
def process_departure(data: TripDepartureRequest):
    return InventoryService.process_departure(data)

@router.post("/adjustments", summary="Điều chỉnh tồn khi yêu cầu xử lý được Chấp thuận")
def process_adjustment(data: AdjustmentRequest):
    return InventoryService.process_adjustment(data)
