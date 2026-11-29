import os
from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_path(repo_relative: str, container_path: str) -> str:
    """Giá trị mặc định khi biến môi trường không được đặt.

    Chạy từ mã nguồn (backend/services/request/app/config.py): dùng đường dẫn trong thư mục backend/.
    Chạy trong container (/app/app/config.py, chỉ có 3 thư mục cha): dùng đường dẫn mount của Docker.
    """
    parents = Path(__file__).resolve().parents
    if len(parents) > 3:
        return str(parents[3] / repo_relative)
    return container_path


class Settings(BaseSettings):
    SERVICE_NAME: str = "request-service"
    PORT: int = 8004

    # Đường dẫn CSDL SQLite riêng của Request Service (biến DB_PATH ghi đè; mặc định chỉ được tính khi thiếu biến)
    DB_PATH: str = Field(default_factory=lambda: _default_path("data/request/request.db", "/data/request.db"))
    
    # Hạn trạng thái Treo: mặc định 4 giờ (14400 giây), cấu hình rút ngắn được khi demo
    REQUEST_SUSPEND_TTL_SEC: int = int(os.getenv("REQUEST_SUSPEND_TTL_SEC", "14400"))
    
    # Chu kỳ quét của scheduler (giây)
    SCHEDULER_INTERVAL_SEC: int = int(os.getenv("SCHEDULER_INTERVAL_SEC", "5"))
    
    # URL gọi nội bộ sang Inventory Service
    INVENTORY_SERVICE_URL: str = os.getenv("INVENTORY_SERVICE_URL", "http://localhost:8002")
    
    # Khóa dịch vụ nội bộ để gọi /internal/* của Inventory (bắt buộc, không có giá trị mặc định)
    INTERNAL_API_KEY: str = ""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


class ConfigError(RuntimeError):
    """Thiếu biến bắt buộc: dừng ngay thay vì chạy với khóa mặc định không an toàn."""


settings = Settings()

if not settings.INTERNAL_API_KEY.strip():
    raise ConfigError("Thiếu biến môi trường bắt buộc: INTERNAL_API_KEY")
