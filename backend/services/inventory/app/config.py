import os
from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_path(repo_relative: str, container_path: str) -> str:
    """Giá trị mặc định khi biến môi trường không được đặt.

    Chạy từ mã nguồn (backend/services/inventory/app/config.py): dùng đường dẫn trong thư mục backend/.
    Chạy trong container (/app/app/config.py, chỉ có 3 thư mục cha): dùng đường dẫn mount của Docker.
    """
    parents = Path(__file__).resolve().parents
    if len(parents) > 3:
        return str(parents[3] / repo_relative)
    return container_path


class Settings(BaseSettings):
    SERVICE_NAME: str = "inventory-service"
    PORT: int = 8002

    # Đường dẫn CSDL SQLite (biến DB_PATH ghi đè; mặc định chỉ được tính khi thiếu biến)
    DB_PATH: str = Field(default_factory=lambda: _default_path("data/inventory/inventory.db", "/data/inventory.db"))

    # Khóa bí mật giao tiếp nội bộ giữa các microservices (bắt buộc, không có giá trị mặc định)
    INTERNAL_API_KEY: str = ""

    # Đường dẫn file seed dữ liệu dùng chung (biến SEED_PATH ghi đè)
    SEED_PATH: str = Field(default_factory=lambda: _default_path("seed/seed.json", "/seed/seed.json"))

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


class ConfigError(RuntimeError):
    """Thiếu biến bắt buộc: dừng ngay thay vì chạy với khóa mặc định không an toàn."""


settings = Settings()

if not settings.INTERNAL_API_KEY.strip():
    raise ConfigError("Thiếu biến môi trường bắt buộc: INTERNAL_API_KEY")
