from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, Field

# Positive integer that fits SQLite's 64-bit INTEGER.
PositiveInt = Annotated[int, Field(gt=0, le=2**63 - 1)]


class LineSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    item_id: PositiveInt = Field(description="Item ID in Inventory")
    boxes: PositiveInt = Field(description="Number of boxes")


class ErrorOut(BaseModel):
    code: str
    message: str
    details: Any = None
