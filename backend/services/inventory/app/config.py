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
    SERVICE_NAME: str = "inventory-service"
    PORT: int = 8002

    # SQLite DB path (overridden by DB_PATH)
    DB_PATH: str = Field(default_factory=lambda: _default_path("data/inventory/inventory.db", "/data/inventory.db"))

    # Shared secret for internal service-to-service calls (required, no default)
    INTERNAL_API_KEY: str = ""

    # Shared seed file path (overridden by SEED_PATH)
    SEED_PATH: str = Field(default_factory=lambda: _default_path("seed/seed.json", "/seed/seed.json"))

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


class ConfigError(RuntimeError):
    """Required variable missing: fail fast instead of running with an unsafe default key."""


settings = Settings()

if not settings.INTERNAL_API_KEY.strip():
    raise ConfigError("Missing required environment variable: INTERNAL_API_KEY")
