import json

import pytest

from app.container import Container
from app.core.passwords import hash_password, verify_password
from app.services.seed_service import SeedError, load_seed_users
from tests.support import REAL_SEED_PATH, make_settings, write_seed


def test_seed_runs_once(tmp_path):
    seed = write_seed(tmp_path)
    first = Container(make_settings(tmp_path, seed))
    first.start()
    Container(make_settings(tmp_path, seed)).start()  # second start, same database

    assert len(first.users.list_all()) == 3


def test_missing_seed_file_starts_empty(tmp_path):
    container = Container(make_settings(tmp_path, tmp_path / "missing.json"))
    container.start()

    assert container.users.list_all() == []


@pytest.mark.parametrize("user, message", [
    ({"id": 1, "username": "a", "full_name": "A", "role": "MANAGER"}, "password_hash"),
    ({"id": 1, "username": "a", "full_name": "A", "role": "MANAGER", "password_hash": "plain"}, "bcrypt"),
])
def test_bad_seed_users_are_rejected(tmp_path, user, message):
    path = tmp_path / "seed.json"
    path.write_text(json.dumps({"users": [user]}), encoding="utf-8")

    with pytest.raises(SeedError, match=message):
        load_seed_users(str(path))


def test_unknown_role_is_rejected(tmp_path):
    path = tmp_path / "seed.json"
    path.write_text(json.dumps({"users": [{"id": 1, "username": "a", "full_name": "A", "role": "ADMIN",
                                           "password_hash": "$2b$04$x"}]}), encoding="utf-8")

    with pytest.raises(ValueError):
        load_seed_users(str(path))


def test_real_seed_matches_the_spec():
    """Spec section 2: one manager and one authorized staff member. The team added one plain staff account so the
    demo can show the STAFF menu. Ids 1 and 2 match the users Shipment's tests use."""
    users = {user["id"]: user for user in load_seed_users(str(REAL_SEED_PATH))}

    assert {user_id: user["role"] for user_id, user in users.items()} == {
        1: "MANAGER", 2: "AUTHORIZED_STAFF", 3: "STAFF"}
    assert len({user["username"] for user in users.values()}) == 3


def test_password_helpers():
    hashed = hash_password("secret")

    assert verify_password("secret", hashed)
    assert not verify_password("Secret", hashed)
    assert not verify_password("secret", "not-a-hash")
    assert not verify_password("x" * 73, hashed)
    with pytest.raises(ValueError):
        hash_password("x" * 73)
