"""Build every object once and wire them together."""
from app.core.config import Settings
from app.core.database import Database
from app.core.metrics import Metrics
from app.core.tokens import TokenService, utc_now
from app.repositories.user_repository import UserRepository
from app.services.auth_service import AuthService
from app.services.seed_service import SeedService


class Container:
    def __init__(self, settings: Settings, now=utc_now):
        self.settings = settings
        self.db = Database(settings.db_path)
        self.metrics = Metrics()
        self.tokens = TokenService(settings.jwt_secret, settings.jwt_ttl_sec, now=now)
        self.users = UserRepository(self.db)
        self.auth = AuthService(self.users, self.tokens)
        self.seed = SeedService(self.users, settings.seed_path)

    def start(self) -> None:
        self.db.init_schema()
        self.seed.run()
