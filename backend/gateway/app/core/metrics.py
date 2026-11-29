"""Prometheus metrics. One registry per app, so tests can build many apps."""
from prometheus_client import CollectorRegistry, Counter, Histogram

UPSTREAMS = ("auth", "inventory", "shipment", "request")


class Metrics:
    def __init__(self):
        self.registry = CollectorRegistry()
        self._upstream_errors = Counter("inter_service_errors_total", "Số lỗi khi gọi service khác", ["target"],
                                        registry=self.registry)
        self._upstream_calls = Histogram("gateway_upstream_request_duration_seconds",
                                         "Thời gian gọi từng service qua gateway", ["target", "status"],
                                         registry=self.registry)
        self._rejected = Counter("gateway_rejected_total", "Số request bị gateway chặn", ["reason"],
                                 registry=self.registry)
        for target in UPSTREAMS:
            self._upstream_errors.labels(target=target)  # show every series at 0 from the start

    def upstream_call(self, target: str, status_code: int, seconds: float) -> None:
        self._upstream_calls.labels(target=target, status=f"{status_code // 100}xx").observe(seconds)

    def upstream_error(self, target: str) -> None:
        self._upstream_errors.labels(target=target).inc()

    def rejected(self, reason: str) -> None:
        self._rejected.labels(reason=reason).inc()
