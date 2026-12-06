"""Load users from seed/seed.json (shared with Inventory and Shipment). Idempotent: only when there are no users."""
import json
import logging
from pathlib import Path

from app.domain import Role
from app.repositories.user_repository import UserRepository

log = logging.getLogger("auth.seed")
REQUIRED_FIELDS = ("id", "username", "password_hash", "full_name", "role")


class SeedError(RuntimeError):
    """seed.json has a users entry that cannot be loaded."""


def load_seed_users(path: str) -> list[dict]:
    seed_file = Path(path)
    if not seed_file.exists():
        log.warning("seed file not found, starting with no users: %s", path)
        return []
    users = json.loads(seed_file.read_text(encoding="utf-8")).get("users", [])
    for user in users:
        missing = [name for name in REQUIRED_FIELDS if not user.get(name)]
        if missing:
            raise SeedError(f"users[{user.get('id')}] is missing fields: {', '.join(missing)}")
        Role(user["role"])  # raises ValueError on an unknown role
        if not user["password_hash"].startswith("$2"):
            raise SeedError(f"users[{user['id']}] must store a bcrypt hash, not the plain password")
    return users


class SeedService:
    def __init__(self, users: UserRepository, seed_path: str):
        self._users = users
        self._seed_path = seed_path

    def run(self) -> int:
        added = self._users.insert_many_if_empty(load_seed_users(self._seed_path))
        if added:
            log.info("seeded %d users", added)
        return added
