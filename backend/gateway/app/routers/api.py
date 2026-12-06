"""/api/*: resolve the route, check the token and role, then forward."""
from fastapi import APIRouter, Request
from starlette.responses import Response

from app.core.errors import AppError, Forbidden, PayloadTooLarge
from app.core.security import CurrentUser
from app.proxy.routes import PUBLIC, SIGNED_IN, resolve

router = APIRouter()
METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"]


@router.api_route("/api/{path:path}", methods=METHODS, include_in_schema=False)
async def proxy(request: Request) -> Response:
    state = request.app.state
    try:
        route, target = resolve(request.url.path, request.method)
        user = _authorize(state.verifier, route.access, request.headers.get("authorization"))
        body = await _read_body(request, state.settings.max_body_bytes)
    except AppError as error:
        state.metrics.rejected(error.code.lower())
        raise
    request.state.user = user
    return await state.forwarder.forward(request, body, route.upstream, target, user)


def _authorize(verifier, access, authorization: str | None) -> CurrentUser | None:
    if access == PUBLIC:
        return None
    user = verifier.verify(authorization)
    if access != SIGNED_IN and user.role not in access:
        raise Forbidden("Role is not allowed to call this API",
                        details={"role": user.role, "allowed": sorted(access)})
    return user


async def _read_body(request: Request, limit: int) -> bytes:
    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > limit:
        raise PayloadTooLarge(f"Body exceeds {limit} bytes")
    body = b""
    async for chunk in request.stream():
        body += chunk
        if len(body) > limit:
            raise PayloadTooLarge(f"Body exceeds {limit} bytes")
    return body
