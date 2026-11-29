"""The gateway's own health. It does not call the services: each has its own Docker healthcheck."""
from fastapi import APIRouter

router = APIRouter(tags=["System"])


@router.get("/health", summary="Kiểm tra sức khỏe của gateway")
def health():
    return {"status": "ok", "service": "gateway"}
