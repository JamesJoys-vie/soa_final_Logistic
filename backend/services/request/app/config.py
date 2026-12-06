import os
from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_path(repo_relative: str, container_path: str) -> str:
    """Default path when the env var is unset: under backend/ from source, the Docker mount path in a container."""
    parents = Path(__file__).resolve().parents
    if len(parents) > 3:
        return str(parents[3] / repo_relative)
    return container_path


class Settings(BaseSettings):
    SERVICE_NAME: str = "request-service"
    PORT: int = 8004

    # SQLite DB path (overridden by DB_PATH)
    DB_PATH: str = Field(default_factory=lambda: _default_path("data/request/request.db", "/data/request.db"))
    
    # Suspended deadline: 4 hours by default, can be shortened for demos
    REQUEST_SUSPEND_TTL_SEC: int = int(os.getenv("REQUEST_SUSPEND_TTL_SEC", "14400"))
    
    # Scheduler scan interval (seconds)
    SCHEDULER_INTERVAL_SEC: int = int(os.getenv("SCHEDULER_INTERVAL_SEC", "5"))
    
    # Internal Inventory Service URL
    INVENTORY_SERVICE_URL: str = os.getenv("INVENTORY_SERVICE_URL", "http://localhost:8002")
    
    # Service key for Inventory's /internal/* (required, no default)
    INTERNAL_API_KEY: str = ""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


class ConfigError(RuntimeError):
    """Required variable missing: fail fast instead of running with an unsafe default key."""


settings = Settings()

if not settings.INTERNAL_API_KEY.strip():
    raise ConfigError("Missing required environment variable: INTERNAL_API_KEY")
