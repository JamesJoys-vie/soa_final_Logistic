"""bcrypt password hashing."""
import bcrypt

MAX_PASSWORD_BYTES = 72  # bcrypt cannot use more than 72 bytes (bcrypt 5 rejects longer input)


def hash_password(password: str) -> str:
    raw = password.encode("utf-8")
    if len(raw) > MAX_PASSWORD_BYTES:
        raise ValueError(f"Password is longer than {MAX_PASSWORD_BYTES} bytes")
    return bcrypt.hashpw(raw, bcrypt.gensalt()).decode("ascii")


def verify_password(password: str, password_hash: str) -> bool:
    raw = password.encode("utf-8")
    if len(raw) > MAX_PASSWORD_BYTES:
        return False
    try:
        return bcrypt.checkpw(raw, password_hash.encode("ascii"))
    except ValueError:  # malformed hash in the database
        return False


# Checked when the username does not exist, so an unknown username takes as long as a wrong password.
DUMMY_HASH = hash_password("dummy-password-for-timing")
