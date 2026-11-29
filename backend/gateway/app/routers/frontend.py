"""Serve the frontend build (frontend/dist). Unknown paths get index.html so React routes work on reload."""
from pathlib import Path

from fastapi import APIRouter, Request
from fastapi.responses import FileResponse

from app.core.errors import NotFound

router = APIRouter()


@router.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
def frontend(path: str, request: Request):
    dist = Path(request.app.state.settings.frontend_dist).resolve()
    index = dist / "index.html"
    if not index.is_file():
        raise NotFound("Frontend chưa được build (thiếu frontend/dist)", code="FRONTEND_NOT_BUILT")

    candidate = (dist / path).resolve()
    if candidate.is_relative_to(dist) and candidate.is_file():
        cache = "public, max-age=31536000, immutable" if candidate.parent.name == "assets" else "no-cache"
        return FileResponse(candidate, headers={"Cache-Control": cache})
    if Path(path).suffix:  # a missing .js / .css / image: say so instead of returning HTML
        raise NotFound("Không tìm thấy file", code="FILE_NOT_FOUND")
    return FileResponse(index, headers={"Cache-Control": "no-cache"})
