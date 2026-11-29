import pytest

from app.core.config import ConfigError, Settings

SECRET = "x" * 32


def test_defaults():
    settings = Settings.from_env({"JWT_SECRET": SECRET})

    assert settings.db_path == "/data/auth.db"
    assert settings.seed_path == "/seed/seed.json"
    assert settings.jwt_ttl_sec == 8 * 3600


def test_reads_overrides():
    settings = Settings.from_env({"JWT_SECRET": SECRET, "DB_PATH": "a.db", "SEED_PATH": "s.json", "JWT_TTL_SEC": "60"})

    assert (settings.db_path, settings.seed_path, settings.jwt_ttl_sec) == ("a.db", "s.json", 60)


@pytest.mark.parametrize("env", [
    {},
    {"JWT_SECRET": ""},
    {"JWT_SECRET": "x" * 31},
    {"JWT_SECRET": SECRET, "JWT_TTL_SEC": "0"},
])
def test_refuses_unsafe_config(env):
    with pytest.raises(ConfigError):
        Settings.from_env(env)
