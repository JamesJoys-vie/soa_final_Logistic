"""A service that is down, slow or broken."""
import asyncio
import time

import httpx
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from tests.conftest import JWT_SECRET, bearer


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


def test_connect_timeout_gives_502_without_retry(client, upstreams):
    # A stopped container: the name lookup hangs until the connect timeout. The request never reached it,
    # and a retry would only start another slow lookup.
    def hang(request):
        raise httpx.ConnectTimeout("name lookup too slow", request=request)
    upstreams.handler = hang

    response = client.get("/api/inventory/items", headers=bearer("MANAGER"))

    assert response.status_code == 502
    assert response.json()["code"] == "UPSTREAM_ERROR"
    assert len(upstreams.calls) == 1
    assert 'inter_service_errors_total{target="inventory"} 1.0' in client.get("/metrics").text


def test_unreachable_service_is_not_called_again_during_cooldown(client, upstreams):
    def inventory_down(request):
        if request.url.host == "inventory":
            raise httpx.ConnectTimeout("no such host", request=request)
        return httpx.Response(200, json={"ok": True})
    upstreams.handler = inventory_down

    first = client.get("/api/inventory/items", headers=bearer("MANAGER"))
    second = client.get("/api/inventory/stock", headers=bearer("MANAGER"))
    other = client.get("/api/shipment/vehicles", headers=bearer("MANAGER"))

    assert first.status_code == second.status_code == 502
    assert second.json() == first.json()
    assert [r.url.host for r in upstreams.calls] == ["inventory", "shipment"]  # the second call never left
    assert other.status_code == 200  # other services are not affected
    assert 'inter_service_errors_total{target="inventory"} 2.0' in client.get("/metrics").text


def test_service_is_tried_again_after_the_cooldown(tmp_path, upstreams):
    down = [True]

    def flapping(request):
        if down[0]:
            raise httpx.ConnectError("refused", request=request)
        return httpx.Response(200, json={"ok": True})
    upstreams.handler = flapping
    settings = Settings(jwt_secret=JWT_SECRET, frontend_dist=str(tmp_path / "dist"), upstream_cooldown_sec=0.1)

    with TestClient(create_app(settings, transport=httpx.MockTransport(upstreams))) as client:
        assert client.get("/api/inventory/items", headers=bearer("MANAGER")).status_code == 502
        down[0] = False
        assert client.get("/api/inventory/items", headers=bearer("MANAGER")).status_code == 502  # still cooling down
        time.sleep(0.15)
        assert client.get("/api/inventory/items", headers=bearer("MANAGER")).status_code == 200
        assert client.get("/api/inventory/items", headers=bearer("MANAGER")).status_code == 200


def test_slow_answer_does_not_mark_the_service_unreachable(client, upstreams):
    def slow(request):
        raise httpx.ReadTimeout("too slow", request=request)
    upstreams.handler = slow
    assert client.get("/api/shipment/vehicles", headers=bearer("MANAGER")).status_code == 504

    upstreams.handler = None  # back to normal answers
    assert client.get("/api/shipment/vehicles", headers=bearer("MANAGER")).status_code == 200


def test_whole_call_with_retry_never_exceeds_the_timeout(tmp_path, upstreams):
    # Each attempt fails slowly (like Docker DNS for a stopped container): two of them would take 0.8 s.
    async def slow_refusal(request):
        await asyncio.sleep(0.4)
        raise httpx.ConnectError("no such host", request=request)
    upstreams.handler = slow_refusal
    settings = Settings(jwt_secret=JWT_SECRET, frontend_dist=str(tmp_path / "dist"), timeout_sec=0.5)

    with TestClient(create_app(settings, transport=httpx.MockTransport(upstreams))) as client:
        started = time.perf_counter()
        response = client.get("/api/inventory/items", headers=bearer("MANAGER"))
        elapsed = time.perf_counter() - started

    assert response.status_code == 504
    assert response.json()["code"] == "UPSTREAM_TIMEOUT"
    assert elapsed < 0.75  # cut at 0.5 s instead of running both attempts


def test_client_uses_a_short_connect_timeout(client):
    timeout = client.app.state.forwarder._client.timeout
    assert timeout.connect == 2.0
    assert timeout.read == 10.0
