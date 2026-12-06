"""Every error is returned as the shared JSON shape { code, message, details }."""
import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

log = logging.getLogger("inventory.errors")


def _field_error(error: dict) -> dict:
    # loc[0] is the source (body, query, path); the rest is the field name
    message = error["msg"].removeprefix("Value error, ")
    return {"field": ".".join(str(part) for part in error["loc"][1:]), "message": message}


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def on_validation_error(_: Request, exc: RequestValidationError):
        # Invalid data returns 400 (team convention) instead of FastAPI's 422
        details = [_field_error(error) for error in exc.errors()]
        return JSONResponse({"code": "VALIDATION_ERROR", "message": "Invalid data", "details": details},
                            status_code=400)

    @app.exception_handler(HTTPException)  # includes router-generated 404 / 405
    async def on_http_error(_: Request, exc: HTTPException):
        # Unwrap HTTPException(detail={"code", "message", "details"?}) from FastAPI's "detail"
        if isinstance(exc.detail, dict) and "code" in exc.detail:
            body = {"code": exc.detail["code"], "message": exc.detail.get("message", ""),
                    "details": exc.detail.get("details")}
        else:
            body = {"code": f"HTTP_{exc.status_code}", "message": str(exc.detail), "details": None}
        return JSONResponse(body, status_code=exc.status_code, headers=getattr(exc, "headers", None))

    @app.exception_handler(Exception)
    async def on_unexpected(_: Request, exc: Exception):
        log.error("unhandled error", exc_info=exc)
        return JSONResponse({"code": "INTERNAL_ERROR", "message": "Internal error", "details": None}, status_code=500)
