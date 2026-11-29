"""Gateway errors, returned in the shared { code, message, details } shape."""
from typing import Any

from fastapi.responses import JSONResponse


class AppError(Exception):
    status_code = 400
    code = "BAD_REQUEST"

    def __init__(self, message: str, *, code: str | None = None, details: Any = None):
        super().__init__(message)
        self.message = message
        self.details = details
        self.code = code or type(self).code

    def response(self) -> JSONResponse:
        headers = {"WWW-Authenticate": "Bearer"} if self.status_code == 401 else None
        return JSONResponse({"code": self.code, "message": self.message, "details": self.details},
                            status_code=self.status_code, headers=headers)


class Unauthorized(AppError):
    status_code, code = 401, "UNAUTHORIZED"


class Forbidden(AppError):
    status_code, code = 403, "FORBIDDEN"


class NotFound(AppError):
    status_code, code = 404, "NOT_FOUND"


class PayloadTooLarge(AppError):
    status_code, code = 413, "PAYLOAD_TOO_LARGE"


class UpstreamError(AppError):
    """The service could not be reached."""
    status_code, code = 502, "UPSTREAM_ERROR"


class UpstreamTimeout(AppError):
    """The service did not answer in time."""
    status_code, code = 504, "UPSTREAM_TIMEOUT"
