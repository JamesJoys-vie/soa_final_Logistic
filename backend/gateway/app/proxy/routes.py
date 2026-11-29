"""The route table: which public path goes to which service, and who may call it."""
from dataclasses import dataclass

from app.core.errors import NotFound
from app.core.security import Role

PUBLIC = "PUBLIC"        # no token needed
SIGNED_IN = "SIGNED_IN"  # any valid token

# Paths a service only offers to other services or to Prometheus. Never reachable from outside.
BLOCKED_TARGETS = ("/internal", "/metrics", "/health")


@dataclass(frozen=True)
class Route:
    public_prefix: str
    upstream: str
    target_prefix: str
    access: str | frozenset[Role]
    methods: frozenset[str] | None = None  # None means every method

    def matches(self, path: str, method: str) -> bool:
        if self.methods is not None and method not in self.methods:
            return False
        return path == self.public_prefix or path.startswith(self.public_prefix + "/")


# Order matters: the first match wins, so the most specific prefix comes first.
ROUTES: tuple[Route, ...] = (
    Route("/api/auth/login", "auth", "/auth/login", PUBLIC, frozenset({"POST"})),
    Route("/api/auth", "auth", "/auth", SIGNED_IN),
    Route("/api/users", "auth", "/users", frozenset({Role.MANAGER})),
    Route("/api/inventory", "inventory", "", SIGNED_IN),
    Route("/api/shipment", "shipment", "", frozenset({Role.MANAGER, Role.AUTHORIZED_STAFF})),
    Route("/api/requests", "request", "/requests", SIGNED_IN),
)


def resolve(path: str, method: str) -> tuple[Route, str]:
    """Return the route and the path to call on the service. Unknown or blocked paths give 404."""
    route = next((r for r in ROUTES if r.matches(path, method)), None)
    if route is None:
        raise NotFound("Không tìm thấy API", code="ROUTE_NOT_FOUND")

    segments = [segment for segment in path[len(route.public_prefix):].split("/") if segment]
    if any(segment in (".", "..") for segment in segments):
        raise NotFound("Không tìm thấy API", code="ROUTE_NOT_FOUND")
    target = route.target_prefix + "".join("/" + segment for segment in segments)
    target = target or "/"

    lowered = target.lower()
    if any(lowered == blocked or lowered.startswith(blocked + "/") for blocked in BLOCKED_TARGETS):
        raise NotFound("Không tìm thấy API", code="ROUTE_NOT_FOUND")  # 404, not 403: do not reveal it exists
    return route, target
