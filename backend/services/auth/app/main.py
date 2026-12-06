"""create_app(): assemble the FastAPI app. Run with: uvicorn app.main:create_app --factory --port 8001"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from prometheus_fastapi_instrumentator import Instrumentator

from app.container import Container
from app.core.config import Settings
from app.core.error_handlers import install_error_handlers
from app.routers import auth, system, users


def create_app(container: Container | None = None) -> FastAPI:
    container = container or Container(Settings.from_env())

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        container.start()
        yield

    app = FastAPI(title="Auth Service", version="1.0.0", lifespan=lifespan,
                  description="Users, sign-in and JWT issuing for the three roles MANAGER, STAFF, AUTHORIZED_STAFF.")
    app.state.container = container
    install_error_handlers(app)
    for module in (auth, users, system):
        app.include_router(module.router)

    instrumentator = Instrumentator(excluded_handlers=["/metrics", "/health"], registry=container.metrics.registry)
    instrumentator.instrument(app).expose(app, include_in_schema=False)

    for operations in app.openapi()["paths"].values():  # invalid input returns 400, not FastAPI's default 422
        for operation in operations.values():
            operation["responses"].pop("422", None)
    return app
