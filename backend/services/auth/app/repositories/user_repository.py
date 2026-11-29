"""SQL for the users table."""
import sqlite3

from app.core.database import Database
from app.domain import Role, User

_COLUMNS = "id, username, password_hash, full_name, role, created_at"


def _to_user(row: sqlite3.Row) -> User:
    return User(id=row["id"], username=row["username"], password_hash=row["password_hash"],
                full_name=row["full_name"], role=Role(row["role"]), created_at=row["created_at"])


class UserRepository:
    def __init__(self, db: Database):
        self._db = db

    def find_by_username(self, username: str) -> User | None:
        with self._db.read() as conn:
            row = conn.execute(f"SELECT {_COLUMNS} FROM users WHERE username = ?", (username,)).fetchone()
        return _to_user(row) if row else None

    def find_by_id(self, user_id: int) -> User | None:
        with self._db.read() as conn:
            row = conn.execute(f"SELECT {_COLUMNS} FROM users WHERE id = ?", (user_id,)).fetchone()
        return _to_user(row) if row else None

    def list_all(self) -> list[User]:
        with self._db.read() as conn:
            rows = conn.execute(f"SELECT {_COLUMNS} FROM users ORDER BY id").fetchall()
        return [_to_user(row) for row in rows]

    def insert_many_if_empty(self, users: list[dict]) -> int:
        """Insert the seed users in one transaction, only when the table is still empty. Returns rows added."""
        with self._db.transaction() as conn:
            if conn.execute("SELECT 1 FROM users LIMIT 1").fetchone():
                return 0
            conn.executemany(
                "INSERT INTO users (id, username, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)",
                [(u["id"], u["username"], u["password_hash"], u["full_name"], u["role"]) for u in users],
            )
        return len(users)
