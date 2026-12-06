from fastapi import APIRouter, Depends
from typing import List
from app.security import require_user
from app.services.inventory_service import InventoryService
from app.schemas import ItemResponse

# Any signed-in role may read; no user -> 401
router = APIRouter(prefix="/items", tags=["Items"], dependencies=[Depends(require_user)])

@router.get("", response_model=List[ItemResponse], summary="List warehouse items")
def get_items():
    return InventoryService.get_all_items()
