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
    # On the Compose network a running service connects in milliseconds. A stopped one fails slowly: Docker's DNS
    # takes about 8 s to give up on its name. This bound keeps that failure short.
    connect_timeout_sec: float = 2.0
    # After a failed connect, answer 502 at once for this long instead of calling again. Longer than Docker's
    # ~8 s failed name lookup, so dead lookups never pile up (see UnreachableUpstreams).
    upstream_cooldown_sec: float = 10.0
    max_body_bytes: int = 1_000_000

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> "Settings":
        env = os.environ if env is None else env
        secret = env.get("JWT_SECRET", "")
        if not secret:
            raise ConfigError("Missing required environment variable: JWT_SECRET")
        if len(secret.encode("utf-8")) < MIN_SECRET_BYTES:
            raise ConfigError(f"JWT_SECRET must be at least {MIN_SECRET_BYTES} bytes")
        upstreams = {name: env.get(f"{name.upper()}_URL", url).rstrip("/")
                     for name, url in _default_upstreams().items()}
        return cls(
            jwt_secret=secret,
            upstreams=upstreams,
            frontend_dist=env.get("FRONTEND_DIST", cls.frontend_dist),
            timeout_sec=float(env.get("HTTP_TIMEOUT_SEC", cls.timeout_sec)),
            connect_timeout_sec=float(env.get("CONNECT_TIMEOUT_SEC", cls.connect_timeout_sec)),
            upstream_cooldown_sec=float(env.get("UPSTREAM_COOLDOWN_SEC", cls.upstream_cooldown_sec)),
            max_body_bytes=int(env.get("MAX_BODY_BYTES", cls.max_body_bytes)),
        )
