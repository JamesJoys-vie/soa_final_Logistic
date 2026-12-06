from fastapi import APIRouter, Depends
from typing import List
from app.security import require_user
from app.services.inventory_service import InventoryService
from app.schemas import StockDetailResponse, StockMovementResponse, ItemFlagResponse

# Any signed-in role may read; no user -> 401
router = APIRouter(prefix="/stock", tags=["Stock"], dependencies=[Depends(require_user)])

@router.get("", response_model=List[StockDetailResponse], summary="List on-hand, projected and available stock")
def get_all_stock():
    return InventoryService.get_all_stock()

@router.get("/movements", response_model=List[StockMovementResponse], summary="Stock movement history (in/out/adjustments)")
def get_movements(limit: int = 50):
    return InventoryService.get_movements(limit)

@router.get("/flags", response_model=List[ItemFlagResponse], summary="Flagged items")
def get_flags():
    return InventoryService.get_flags()

@router.get("/{item_id}", response_model=StockDetailResponse, summary="Stock details for one item")
def get_stock_by_item(item_id: int):
    return InventoryService.get_stock_by_item(item_id)
