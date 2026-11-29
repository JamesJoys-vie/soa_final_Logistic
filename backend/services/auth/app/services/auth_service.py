"""Use cases: log in, read the current user, list users."""
from app.core.errors import Unauthorized
from app.core.passwords import DUMMY_HASH, verify_password
from app.core.tokens import TokenService
from app.domain import CurrentUser, User
from app.repositories.user_repository import UserRepository


class AuthService:
    def __init__(self, users: UserRepository, tokens: TokenService):
        self._users = users
        self._tokens = tokens

    def login(self, username: str, password: str) -> tuple[str, User]:
        user = self._users.find_by_username(username)
        # Always run bcrypt, so an unknown username is not faster than a wrong password.
        valid = verify_password(password, user.password_hash if user else DUMMY_HASH)
        if user is None or not valid:
            raise Unauthorized("Sai tên đăng nhập hoặc mật khẩu", code="INVALID_CREDENTIALS")
        return self._tokens.issue(user), user

    def me(self, current: CurrentUser) -> User:
        user = self._users.find_by_id(current.id)
        if user is None:  # token is valid but the account no longer exists
            raise Unauthorized("Tài khoản không còn tồn tại", code="USER_NOT_FOUND")
        return user

    def list_users(self) -> list[User]:
        return self._users.list_all()
