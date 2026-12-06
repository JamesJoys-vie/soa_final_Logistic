"""create_app(): assemble the gateway. Run with: uvicorn app.main:create_app --factory --port 8000"""
import logging
import time
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from prometheus_fastapi_instrumentator import Instrumentator
from starlette.exceptions import HTTPException

from app.core.config import Settings
from app.core.errors import AppError
from app.core.logging import setup_logging
from app.core.metrics import Metrics
from app.core.request_context import new_request_id, reset_request_id, set_request_id
from app.core.security import TokenVerifier
from app.proxy.forwarder import Forwarder
from app.routers import api, frontend, system

log = logging.getLogger("gateway.access")


def create_app(settings: Settings | None = None, transport: httpx.AsyncBaseTransport | None = None) -> FastAPI:
    """`transport` lets tests replace the network with httpx.MockTransport."""
    settings = settings or Settings.from_env()
    metrics = Metrics()
    # Each attempt: connecting (name lookup included) gets connect_timeout_sec, the rest timeout_sec.
    # The Forwarder also caps the whole call, retry included, at timeout_sec.
    timeout = httpx.Timeout(settings.timeout_sec, connect=settings.connect_timeout_sec)
    client = httpx.AsyncClient(timeout=timeout, transport=transport, follow_redirects=False)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        setup_logging()
        yield
        await client.aclose()

    app = FastAPI(title="API Gateway", version="1.0.0", lifespan=lifespan, docs_url=None, redoc_url=None,
                  openapi_url=None)  # each service publishes its own contract
    app.state.settings = settings
    app.state.metrics = metrics
    app.state.verifier = TokenVerifier(settings.jwt_secret)
    app.state.forwarder = Forwarder(client, settings.upstreams, metrics, total_timeout_sec=settings.timeout_sec,
                                    cooldown_sec=settings.upstream_cooldown_sec)
    _install_error_handlers(app)

    @app.middleware("http")
    async def request_id_and_access_log(request: Request, call_next):
        request_id = new_request_id(request.headers.get("x-request-id"))
        token = set_request_id(request_id)
        started = time.perf_counter()
        try:
            response = await call_next(request)
            response.headers["X-Request-Id"] = request_id
            user = getattr(request.state, "user", None)
            if request.url.path.startswith("/api/"):
                duration_ms = round((time.perf_counter() - started) * 1000)
                log.info("request", extra={"fields": {
                    "method": request.method, "path": request.url.path, "status": response.status_code,
                    "user_id": user.id if user else None, "duration_ms": duration_ms}})
            return response
        finally:
            reset_request_id(token)

    app.include_router(system.router)
    Instrumentator(excluded_handlers=["/metrics", "/health"], registry=metrics.registry) \
        .instrument(app).expose(app, include_in_schema=False)
    app.include_router(api.router)
    app.include_router(frontend.router)  # last: catches every other GET
    return app


def _install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def on_app_error(_: Request, exc: AppError):
        return exc.response()

    @app.exception_handler(HTTPException)  # 404 / 405 raised by the router
    async def on_http_error(_: Request, exc: HTTPException):
        return JSONResponse({"code": f"HTTP_{exc.status_code}", "message": str(exc.detail), "details": None},
                            status_code=exc.status_code, headers=exc.headers)

    @app.exception_handler(Exception)
    async def on_unexpected(_: Request, exc: Exception):
        logging.getLogger("gateway.errors").error("unhandled error", exc_info=exc)
        return JSONResponse({"code": "INTERNAL_ERROR", "message": "Internal error", "details": None}, status_code=500)
