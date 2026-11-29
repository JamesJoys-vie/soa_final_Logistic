"""Health check for Docker and the gateway."""
from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.routers.deps import ContainerDep

router = APIRouter(tags=["System"])


@router.get("/health", summary="Kiểm tra sức khỏe (Docker healthcheck)")
def health(container: ContainerDep):
    if container.db.is_up():
        return {"status": "ok", "service": "auth"}
    return JSONResponse({"status": "down", "service": "auth"}, status_code=503)
