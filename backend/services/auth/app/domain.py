"""Roles and users. Role values are shared with every other service."""
from dataclasses import dataclass
from enum import StrEnum


class Role(StrEnum):
    MANAGER = "MANAGER"
    STAFF = "STAFF"
    AUTHORIZED_STAFF = "AUTHORIZED_STAFF"


@dataclass(frozen=True)
class User:
    id: int
    username: str
    password_hash: str
    full_name: str
    role: Role
    created_at: str


@dataclass(frozen=True)
class CurrentUser:
    """The signed-in user, read from a verified token."""
    id: int
    username: str
    role: Role
