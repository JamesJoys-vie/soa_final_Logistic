"""Thiếu INTERNAL_API_KEY thì Request Service phải dừng ngay khi nạp cấu hình, không dùng khóa mặc định."""
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

SERVICE_ROOT = Path(__file__).resolve().parents[1]


def import_config(internal_key):
    env = {k: v for k, v in os.environ.items() if k != "INTERNAL_API_KEY"}
    env["DB_PATH"] = str(Path(tempfile.gettempdir()) / "request_config_test.db")
    env["PYTHONUTF8"] = "1"
    if internal_key is not None:
        env["INTERNAL_API_KEY"] = internal_key
    # Chạy trong tiến trình mới để không đụng tới module app đã nạp của các test khác
    return subprocess.run([sys.executable, "-c", "from app.config import settings; print(settings.INTERNAL_API_KEY)"],
                          cwd=SERVICE_ROOT, env=env, capture_output=True, text=True, encoding="utf-8")


@pytest.mark.parametrize("internal_key", [None, "", "   "], ids=["unset", "empty", "blank"])
def test_missing_internal_key_stops_startup(internal_key):
    result = import_config(internal_key)
    assert result.returncode != 0
    assert "ConfigError" in result.stderr and "INTERNAL_API_KEY" in result.stderr


def test_internal_key_is_read_from_env():
    result = import_config("key-from-env")
    assert result.returncode == 0, result.stderr
    assert result.stdout.strip() == "key-from-env"
