"""Shared test helpers: settings, a small seed file, a movable clock."""
import json
from datetime import UTC, datetime, timedelta
from pathlib import Path

import bcrypt

from app.core.config import Settings

BACKEND_ROOT = Path(__file__).resolve().parents[3]
REAL_SEED_PATH = BACKEND_ROOT / "seed" / "seed.json"
JWT_SECRET = "test-secret-key-at-least-32-bytes-long"

PASSWORDS = {"manager": "manager-pass", "authorized_staff": "authorized-pass", "staff": "staff-pass"}
ROLES = {"manager": "MANAGER", "authorized_staff": "AUTHORIZED_STAFF", "staff": "STAFF"}


def write_seed(tmp_path: Path) -> Path:
    """A seed with one user per role. Low bcrypt cost keeps the tests fast."""
    users = [
        {"id": index, "username": name, "full_name": name.title(), "role": ROLES[name],
         "password_hash": bcrypt.hashpw(PASSWORDS[name].encode(), bcrypt.gensalt(rounds=4)).decode()}
        for index, name in enumerate(PASSWORDS, start=1)
    ]
    path = tmp_path / "seed.json"
    path.write_text(json.dumps({"items": [], "users": users}), encoding="utf-8")
    return path


def make_settings(tmp_path: Path, seed_path: Path | None = None, ttl_sec: int = 3600) -> Settings:
    return Settings(jwt_secret=JWT_SECRET, db_path=str(tmp_path / "auth.db"),
                    seed_path=str(seed_path or write_seed(tmp_path)), jwt_ttl_sec=ttl_sec)


class FakeClock:
    def __init__(self):
        self.now = datetime.now(UTC).replace(microsecond=0)

    def __call__(self) -> datetime:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now += timedelta(seconds=seconds)
