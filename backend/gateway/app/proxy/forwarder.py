"""Forward one checked request to a service with httpx, and copy the answer back."""
import asyncio
import logging
import time

import httpx
from starlette.requests import Request
from starlette.responses import Response

from app.core.errors import UpstreamError, UpstreamTimeout
from app.core.metrics import Metrics
from app.core.request_context import current_request_id
from app.core.security import CurrentUser

log = logging.getLogger("gateway.proxy")

HOP_BY_HOP = {"connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "trailers",
              "transfer-encoding", "upgrade"}
# Set by the gateway only. A client copy is dropped, so nobody can claim another user, role or service key.
TRUSTED_HEADERS = {"x-user-id", "x-user-name", "x-user-role", "x-internal-key", "x-request-id",
                   "x-forwarded-for", "x-forwarded-host", "x-forwarded-proto"}
DROP_REQUEST = HOP_BY_HOP | TRUSTED_HEADERS | {"host", "content-length"}
DROP_RESPONSE = HOP_BY_HOP | {"content-length", "content-encoding"}  # httpx has already decoded the body


def request_headers(request: Request, user: CurrentUser | None) -> dict[str, str]:
    headers = {name: value for name, value in request.headers.items()
               if name.lower() not in DROP_REQUEST and not name.lower().startswith("x-user-")}
    headers["X-Request-Id"] = current_request_id()
    headers["X-Forwarded-For"] = request.client.host if request.client else "unknown"
    headers["X-Forwarded-Proto"] = request.headers.get("x-forwarded-proto", request.url.scheme)
    headers["X-Forwarded-Host"] = request.headers.get("host", "")
    if user is not None:
        headers["X-User-Id"] = user.id
        headers["X-User-Name"] = user.username
        headers["X-User-Role"] = user.role
    return headers


class UnreachableUpstreams:
    """Remembers services the gateway could not connect to, for `cooldown_sec`.

    A stopped container fails slowly: Docker's DNS takes about 8 s to give up on its name, and the lookup keeps
    running after the gateway stops waiting. uvloop runs lookups on libuv's small thread pool, so a few of these
    dead lookups would block every other lookup, and calls to healthy services would fail too.
    While a service is marked, the gateway answers 502 at once and starts no new connection to it.
    The first call after the cooldown tries again."""

    def __init__(self, cooldown_sec: float, clock=time.monotonic):
        self._cooldown_sec = cooldown_sec
        self._clock = clock
        self._until: dict[str, float] = {}

    def is_marked(self, upstream: str) -> bool:
        until = self._until.get(upstream)
        return until is not None and self._clock() < until

    def mark(self, upstream: str) -> None:
        self._until[upstream] = self._clock() + self._cooldown_sec

    def clear(self, upstream: str) -> None:
        self._until.pop(upstream, None)


class Forwarder:
    def __init__(self, client: httpx.AsyncClient, upstreams: dict[str, str], metrics: Metrics,
                 total_timeout_sec: float = 10.0, cooldown_sec: float = 10.0):
        self._client = client
        self._upstreams = upstreams
        self._metrics = metrics
        self._total_timeout_sec = total_timeout_sec  # the whole call, retry included
        self._unreachable = UnreachableUpstreams(cooldown_sec)

    async def forward(self, request: Request, body: bytes, upstream: str, target_path: str,
                      user: CurrentUser | None) -> Response:
        unreachable = UpstreamError(f"Không gọi được service {upstream}", details={"target": upstream})
        if self._unreachable.is_marked(upstream):
            self._metrics.upstream_error(upstream)
            log.warning("upstream still unreachable, not calling", extra={"fields": {"target": upstream}})
            raise unreachable

        url = self._upstreams[upstream] + target_path
        if request.url.query:
            url += "?" + request.url.query  # pass the query string on exactly as the client sent it
        outgoing = self._client.build_request(request.method, url, headers=request_headers(request, user),
                                              content=body)
        started = time.perf_counter()
        try:
            # Without this cap, two slow connect failures could take twice HTTP_TIMEOUT_SEC,
            # longer than the frontend waits, so the user would never see the gateway's error.
            async with asyncio.timeout(self._total_timeout_sec):
                answer = await self._send_with_one_retry(outgoing)
        except (httpx.ConnectError, httpx.ConnectTimeout) as exc:  # never connected: the service is down, not slow
            self._unreachable.mark(upstream)
            self._fail(upstream, "unreachable", started, exc)
            raise unreachable from exc
        except (httpx.TimeoutException, TimeoutError) as exc:
            self._fail(upstream, "timeout", started, exc)
            raise UpstreamTimeout(f"Service {upstream} không phản hồi kịp", details={"target": upstream}) from exc
        except httpx.RequestError as exc:
            self._fail(upstream, "unreachable", started, exc)
            raise unreachable from exc

        self._unreachable.clear(upstream)  # it answered, even if with an error: it is reachable
        elapsed = time.perf_counter() - started
        self._metrics.upstream_call(upstream, answer.status_code, elapsed)
        if answer.status_code >= 500:
            self._metrics.upstream_error(upstream)
        headers = {name: value for name, value in answer.headers.items() if name.lower() not in DROP_RESPONSE}
        return Response(answer.content, status_code=answer.status_code, headers=headers)

    async def _send_with_one_retry(self, outgoing: httpx.Request) -> httpx.Response:
        try:
            return await self._client.send(outgoing)
        except httpx.ConnectError:
            # Refused at once: the request never reached the service, so sending it again is safe even for POST.
            # A ConnectTimeout is not retried: it already took CONNECT_TIMEOUT_SEC and would only start
            # another slow name lookup.
            log.warning("upstream connect failed, retrying once", extra={"fields": {"url": str(outgoing.url)}})
            return await self._client.send(outgoing)

    def _fail(self, upstream: str, reason: str, started: float, exc: Exception) -> None:
        self._metrics.upstream_error(upstream)
        duration_ms = round((time.perf_counter() - started) * 1000)
        log.warning("upstream %s", reason, extra={"fields": {
            "target": upstream, "error": type(exc).__name__, "duration_ms": duration_ms}})
