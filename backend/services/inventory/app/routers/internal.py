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
    """Verify the internal service key."""
    # compare_digest: constant-time comparison
    if not x_internal_key or not hmac.compare_digest(x_internal_key.encode(), settings.INTERNAL_API_KEY.encode()):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "UNAUTHORIZED_SERVICE", "message": "Internal API access denied: invalid service key"}
        )

# Router-level key check runs before body parsing, so a missing key is always 403 (no body shape leaked via 422)
router = APIRouter(
    prefix="/internal",
    tags=["Internal APIs (Shipment & Request Calls)"],
    dependencies=[Depends(verify_internal_key)]
)

@router.post("/reservations", response_model=ReservationResponse, summary="Reserve all lines for an assignment")
def create_reservation(data: ReservationCreateRequest):
    return InventoryService.create_reservation(data)

@router.post("/reservations/{assignment_id}/commit", summary="Commit reservation: reserved -> allocated")
def commit_reservation(assignment_id: str):
    return InventoryService.commit_reservation(assignment_id)

@router.post("/reservations/{assignment_id}/release", summary="Release reservation: return reserved")
def release_reservation(assignment_id: str):
    return InventoryService.release_reservation(assignment_id)

@router.post("/receipts", summary="Inbound trip unloaded: incoming -> on_hand")
def process_receipt(data: TripReceiptRequest):
    return InventoryService.process_receipt(data)

@router.post("/departures", summary="Vehicle departed: deduct allocated and on_hand")
def process_departure(data: TripDepartureRequest):
    return InventoryService.process_departure(data)

@router.post("/adjustments", summary="Adjust stock when a request is approved")
def process_adjustment(data: AdjustmentRequest):
    return InventoryService.process_adjustment(data)
