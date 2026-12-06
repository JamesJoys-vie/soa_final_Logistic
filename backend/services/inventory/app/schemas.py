from pydantic import BaseModel, Field
from typing import List, Optional, Any

# --- Items & Stock ---
class ItemResponse(BaseModel):
    id: int
    sku: str
    name: str
    category: str
    unit: str

class StockDetailResponse(BaseModel):
    item_id: int
    sku: str
    name: str
    category: str
    unit: str
    on_hand: int = Field(..., description="Physical stock in the warehouse")
    incoming: int = Field(..., description="On inbound vehicles, not yet unloaded")
    allocated: int = Field(..., description="Assigned to outbound vehicles that have not left")
    reserved: int = Field(..., description="Temporarily reserved (awaiting approval/confirmation)")
    projected_stock: int = Field(..., description="Projected = on_hand + incoming - allocated")
    available_stock: int = Field(..., description="Available = on_hand - allocated - reserved")

# --- Reservations ---
class ReservationLineCreate(BaseModel):
    item_id: int
    boxes: int = Field(..., gt=0, description="Boxes to reserve (> 0)")

class ReservationCreateRequest(BaseModel):
    assignment_id: str = Field(..., description="Assignment ID from the Shipment Service")
    lines: List[ReservationLineCreate] = Field(..., min_length=1, description="Lines to reserve all-or-nothing")

class MissingItemDetail(BaseModel):
    item_id: int
    requested: int
    available: int
    missing: int

class ReservationResponse(BaseModel):
    id: int
    assignment_id: str
    status: str
    created_at: str

# --- Receipts & Departures ---
class TripLineItem(BaseModel):
    item_id: int
    boxes: int = Field(..., gt=0)

class TripReceiptRequest(BaseModel):
    trip_id: str = Field(..., description="Inbound trip that finished unloading")
    lines: List[TripLineItem] = Field(..., min_length=1)

class TripDepartureRequest(BaseModel):
    trip_id: str = Field(..., description="Outbound trip that left the warehouse")
    lines: List[TripLineItem] = Field(..., min_length=1)

# --- Adjustments from approved requests (Request Service) ---
class AdjustmentRequest(BaseModel):
    request_id: int = Field(..., description="Request ID")
    item_id: int = Field(..., description="Affected item ID")
    action: str = Field(..., description="'DAMAGE_WRITE_OFF' or 'FLAG'")
    boxes: Optional[int] = Field(0, description="DAMAGE_WRITE_OFF: damaged boxes to deduct from on-hand; FLAG: flagged boxes (recorded only)")
    flag: Optional[str] = Field(None, description="Flag type: SLOW_MOVING, NO_OUTBOUND, OTHER")
    note: Optional[str] = Field(None, description="Manager's handling note")

# --- Flags & stock movements ---
class ItemFlagResponse(BaseModel):
    id: int
    item_id: int
    sku: Optional[str] = None
    item_name: Optional[str] = None
    flag: str
    boxes: int = 0
    request_id: Optional[int]
    created_at: str

class StockMovementResponse(BaseModel):
    id: int
    item_id: int
    sku: Optional[str] = None
    item_name: Optional[str] = None
    type: str
    boxes: int
    ref_type: Optional[str]
    ref_id: Optional[str]
    created_at: str

# --- Standard error response ---
class StandardError(BaseModel):
    code: str
    message: str
    details: Optional[Any] = None
