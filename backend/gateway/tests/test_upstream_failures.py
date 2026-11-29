"""A service that is down, slow or broken."""
import httpx
import pytest

from tests.conftest import bearer


def test_unreachable_service_gives_502_after_one_retry(client, upstreams):
    def refuse(request):
        raise httpx.ConnectError("connection refused", request=request)
    upstreams.handler = refuse

    response = client.get("/api/inventory/items", headers=bearer("MANAGER"))

    assert response.status_code == 502
    assert response.json() == {"code": "UPSTREAM_ERROR", "message": "Không gọi được service inventory",
                               "details": {"target": "inventory"}}
    assert len(upstreams.calls) == 2


def test_retry_succeeds_when_the_second_connect_works(client, upstreams):
    attempts = []

    def flaky(request):
        attempts.append(1)
        if len(attempts) == 1:
            raise httpx.ConnectError("refused", request=request)
        return httpx.Response(201, json={"ok": True})
    upstreams.handler = flaky

    response = client.post("/api/requests", headers=bearer("STAFF"), json={"item_id": 1})

    assert response.status_code == 201
    assert len(attempts) == 2


def test_slow_service_gives_504_without_retry(client, upstreams):
    def slow(request):
        raise httpx.ReadTimeout("too slow", request=request)
    upstreams.handler = slow

    response = client.post("/api/shipment/assignments", headers=bearer("MANAGER"), json={})

    assert response.status_code == 504
    assert response.json()["code"] == "UPSTREAM_TIMEOUT"
    assert len(upstreams.calls) == 1  # the service may have acted on it, so never resend


@pytest.mark.parametrize("error", [httpx.ConnectError, httpx.ReadTimeout])
def test_failures_are_counted_per_target(client, upstreams, error):
    def fail(request):
        raise error("x", request=request)
    upstreams.handler = fail

    client.get("/api/shipment/vehicles", headers=bearer("MANAGER"))

    metrics = client.get("/metrics").text
    assert 'inter_service_errors_total{target="shipment"} 1.0' in metrics
    assert 'inter_service_errors_total{target="inventory"} 0.0' in metrics


def test_service_5xx_is_passed_through_and_counted(client, upstreams):
    upstreams.handler = lambda _: httpx.Response(503, json={"status": "down"})

    response = client.get("/api/requests", headers=bearer("STAFF"))

    assert response.status_code == 503
    assert 'inter_service_errors_total{target="request"} 1.0' in client.get("/metrics").text
