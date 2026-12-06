"""Service settings, read once from environment variables at startup."""
import os
from collections.abc import Mapping
from dataclasses import dataclass

MIN_SECRET_BYTES = 32  # an HS256 key should be at least as long as the hash output


class ConfigError(RuntimeError):
    """A required variable is missing or unsafe: stop now instead of signing tokens with a weak key."""


@dataclass(frozen=True)
class Settings:
    jwt_secret: str
    db_path: str = "/data/auth.db"
    seed_path: str = "/seed/seed.json"
    jwt_ttl_sec: int = 8 * 3600

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> "Settings":
        env = os.environ if env is None else env
        secret = env.get("JWT_SECRET", "")
        if not secret:
            raise ConfigError("Missing required environment variable: JWT_SECRET")
        if len(secret.encode("utf-8")) < MIN_SECRET_BYTES:
            raise ConfigError(f"JWT_SECRET must be at least {MIN_SECRET_BYTES} bytes")
        ttl = int(env.get("JWT_TTL_SEC", cls.jwt_ttl_sec))
        if ttl <= 0:
            raise ConfigError("JWT_TTL_SEC must be greater than 0")
        return cls(
            jwt_secret=secret,
            db_path=env.get("DB_PATH", cls.db_path),
            seed_path=env.get("SEED_PATH", cls.seed_path),
            jwt_ttl_sec=ttl,
        )
