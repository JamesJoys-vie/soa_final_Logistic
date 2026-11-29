"""Gateway settings, read once from environment variables at startup."""
import os
from collections.abc import Mapping
from dataclasses import dataclass, field

MIN_SECRET_BYTES = 32


class ConfigError(RuntimeError):
    """A required variable is missing or unsafe."""


def _default_upstreams() -> dict[str, str]:
    return {
        "auth": "http://auth:8001",
        "inventory": "http://inventory:8002",
        "shipment": "http://shipment:8003",
        "request": "http://request:8004",
    }


@dataclass(frozen=True)
class Settings:
    jwt_secret: str
    upstreams: dict[str, str] = field(default_factory=_default_upstreams)
    frontend_dist: str = "/app/frontend_dist"
    timeout_sec: float = 10.0  # longer than Shipment -> Inventory (3 s + retry), so the gateway times out last
    max_body_bytes: int = 1_000_000

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> "Settings":
        env = os.environ if env is None else env
        secret = env.get("JWT_SECRET", "")
        if not secret:
            raise ConfigError("Thiếu biến môi trường bắt buộc: JWT_SECRET")
        if len(secret.encode("utf-8")) < MIN_SECRET_BYTES:
            raise ConfigError(f"JWT_SECRET phải dài ít nhất {MIN_SECRET_BYTES} byte")
        upstreams = {name: env.get(f"{name.upper()}_URL", url).rstrip("/")
                     for name, url in _default_upstreams().items()}
        return cls(
            jwt_secret=secret,
            upstreams=upstreams,
            frontend_dist=env.get("FRONTEND_DIST", cls.frontend_dist),
            timeout_sec=float(env.get("HTTP_TIMEOUT_SEC", cls.timeout_sec)),
            max_body_bytes=int(env.get("MAX_BODY_BYTES", cls.max_body_bytes)),
        )
