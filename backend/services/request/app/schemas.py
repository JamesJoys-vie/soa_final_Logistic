from pydantic import BaseModel, Field, field_validator
from typing import List, Optional
from enum import Enum

class RequestType(str, Enum):
    DAMAGED = "DAMAGED"             # Damaged
    SLOW_MOVING = "SLOW_MOVING"     # Slow moving
    NO_OUTBOUND = "NO_OUTBOUND"     # No outbound
    OTHER = "OTHER"                 # Other

class RequestStatus(str, Enum):
    PENDING = "PENDING"             # Pending (initial)
    SUSPENDED = "SUSPENDED"         # Suspended (4-hour deadline)
    APPROVED = "APPROVED"           # Approved
    REJECTED = "REJECTED"           # Rejected

class RequestCreate(BaseModel):
    item_id: int = Field(..., gt=0, description="Affected item ID")
    type: RequestType = Field(..., description="Request type: DAMAGED, SLOW_MOVING, NO_OUTBOUND, OTHER")
    content: str = Field(..., min_length=3, description="Short description of the issue")
    boxes: Optional[int] = Field(0, ge=0, description="Boxes involved (e.g. damaged boxes)")

class RequestSuspend(BaseModel):
    note: Optional[str] = Field(None, description="Note when suspending")

class RequestApprove(BaseModel):
    response_note: str = Field(..., min_length=1, description="Approval instruction or reason (required)")
    
    @field_validator("response_note")
    @classmethod
    def validate_not_blank(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Approval requires a specific instruction or reason")
        return v.strip()

class RequestReject(BaseModel):
    response_note: str = Field(..., min_length=1, description="Rejection reason (required)")

    @field_validator("response_note")
    @classmethod
    def validate_not_blank(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Rejection requires a specific reason")
        return v.strip()

class RequestHistoryResponse(BaseModel):
    id: int
    from_status: Optional[str]
    to_status: str
    changed_by: str
    note: Optional[str]
    changed_at: str

class RequestResponse(BaseModel):
    id: int
    item_id: int
    type: str
    content: str
    boxes: int
    status: str
    created_by: str
    response_note: Optional[str] = None
    decided_by: Optional[str] = None
    decided_at: Optional[str] = None
    suspend_deadline: Optional[str] = None
    auto_decided: int = 0
    effect_status: str
    created_at: str
    history: Optional[List[RequestHistoryResponse]] = []
