"""Business errors. Each class has an HTTP status and is returned as { code, message, details }."""
from typing import Any


class AppError(Exception):
    status_code = 400
    code = "BAD_REQUEST"

    def __init__(self, message: str, *, code: str | None = None, details: Any = None):
        super().__init__(message)
        self.message = message
        self.details = details
        self.code = code or type(self).code

    def body(self) -> dict:
        return {"code": self.code, "message": self.message, "details": self.details}


class Unauthorized(AppError):
    status_code, code = 401, "UNAUTHORIZED"


class Forbidden(AppError):
    status_code, code = 403, "FORBIDDEN"
