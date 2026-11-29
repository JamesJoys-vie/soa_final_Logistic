"""Prometheus metrics. One registry per app, so tests can build many apps without duplicate metrics."""
from prometheus_client import CollectorRegistry, Counter


class Metrics:
    def __init__(self):
        self.registry = CollectorRegistry()
        self._logins = Counter("login_attempts_total", "Số lần đăng nhập theo kết quả", ["result"],
                               registry=self.registry)
        for result in ("success", "failure"):
            self._logins.labels(result=result)  # show both series at 0 before the first login

    def login(self, success: bool) -> None:
        self._logins.labels(result="success" if success else "failure").inc()
