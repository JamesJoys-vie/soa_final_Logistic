"""Error responses documented in OpenAPI."""
from app.schemas.common import ErrorOut

_DESCRIPTIONS = {
    400: "Invalid data", 401: "Not signed in", 403: "Wrong role", 404: "Not found",
    409: "Status conflict or insufficient stock", 502: "Inventory error", 504: "Inventory timeout",
}


def errors(*statuses: int) -> dict:
    return {status: {"model": ErrorOut, "description": _DESCRIPTIONS[status]} for status in (400, 401, 403, *statuses)}
