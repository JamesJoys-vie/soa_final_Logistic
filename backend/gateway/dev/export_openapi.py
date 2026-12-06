"""Export docs/infra/openapi-auth.json and docs/infra/openapi-gateway.json from the code.

openapi-gateway.json is the public API the frontend calls: every route of the 4 services that the gateway
forwards, at its /api/... path, with Bearer auth, the roles allowed by the gateway's route table, and the
gateway's own errors. Paths are mapped and checked with the gateway's resolve(), so a path the gateway blocks
(/internal, /metrics, /health) or does not route can never appear.

Each service is a package named `app`, so each one is built in its own subprocess, in its own folder. The Python
running this script needs the requirements of the gateway and the 4 services.
Run from backend/gateway:  python -m dev.export_openapi
"""
import copy
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from app.core.errors import NotFound
from app.proxy.routes import PUBLIC, ROUTES, SIGNED_IN, resolve

BACKEND = Path(__file__).resolve().parents[2]
DOCS = BACKEND.parent / "docs" / "infra"
SERVICES = {"auth": "Auth", "inventory": "Inventory", "shipment": "Shipment", "request": "Request"}
METHODS = {"get", "post", "put", "patch", "delete"}
GATEWAY_HEADERS = {"x-user-id", "x-user-name", "x-user-role", "x-internal-key", "x-request-id"}

# Build each app the way its own export or tests do: placeholder settings, no background work, nothing on disk.
BUILD = {
    "auth": "from app.container import Container\nfrom app.core.config import Settings\nfrom app.main import create_app\n"
            "app = create_app(Container(Settings(jwt_secret='x' * 32)))",
    "shipment": "from app.container import Container\nfrom app.core.config import Settings\n"
                "from app.main import create_app\n"
                "app = create_app(Container(Settings(jwt_secret='x' * 32, internal_api_key='unused')), run_workers=False)",
    "inventory": "from app.main import app",
    "request": "from app.main import app",
}


def service_spec(service: str) -> dict:
    code = BUILD[service] + "\nimport json, sys\nsys.stdout.write(json.dumps(app.openapi(), ensure_ascii=False))"
    with tempfile.TemporaryDirectory() as tmp:
        env = {**os.environ, "PYTHONUTF8": "1", "INTERNAL_API_KEY": "unused", "JWT_SECRET": "x" * 32,
               "DB_PATH": str(Path(tmp) / "unused.db")}
        result = subprocess.run([sys.executable, "-c", code], cwd=BACKEND / "services" / service, env=env,
                                capture_output=True, text=True, encoding="utf-8")
    if result.returncode != 0:
        raise RuntimeError(f"{service}: {result.stderr}")
    return json.loads(result.stdout)


def public_path(service: str, path: str, method: str):
    """The /api path the gateway serves for this service path, with its route, or None if not reachable."""
    for route in ROUTES:
        if route.upstream != service or not (path == route.target_prefix or path.startswith(route.target_prefix + "/")
                                             or route.target_prefix == ""):
            continue
        candidate = route.public_prefix + path[len(route.target_prefix):]
        try:
            resolved, target = resolve(candidate, method.upper())
        except NotFound:
            continue
        if resolved.upstream == service and target == path:
            return candidate, resolved
    return None


def roles_text(access) -> tuple[str, list[str]]:
    if access == PUBLIC:
        return "No sign-in required.", []
    if access == SIGNED_IN:
        return "Any signed-in role.", ["MANAGER", "AUTHORIZED_STAFF", "STAFF"]
    roles = sorted(str(r) for r in access)
    return "Roles only: " + ", ".join(roles) + ".", roles


def rename_refs(node, prefix: str):
    if isinstance(node, dict):
        return {k: (v.replace("#/components/schemas/", f"#/components/schemas/{prefix}")
                    if k == "$ref" and isinstance(v, str) else rename_refs(v, prefix)) for k, v in node.items()}
    if isinstance(node, list):
        return [rename_refs(v, prefix) for v in node]
    return node


def error(description: str) -> dict:
    return {"description": description, "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Error"}}}}


def gateway_spec(specs: dict[str, dict]) -> dict:
    paths, schemas = {}, {}
    for service, spec in specs.items():
        prefix = SERVICES[service] + "_"
        for name, schema in spec.get("components", {}).get("schemas", {}).items():
            if name not in ("HTTPValidationError", "ValidationError"):
                schemas[prefix + name] = rename_refs(schema, prefix)
        for path, operations in spec["paths"].items():
            for method, operation in operations.items():
                if method not in METHODS:
                    continue
                mapped = public_path(service, path, method)
                if mapped is None:
                    continue
                public, route = mapped
                op = rename_refs(copy.deepcopy(operation), prefix)
                text, roles = roles_text(route.access)
                op["tags"] = [SERVICES[service]]
                op["operationId"] = f"{service}_{op.get('operationId', method + path)}"
                op["description"] = (op.get("description", "") + f"\n\n**Gateway** lets through: {text} Forwards to "
                                     f"`{method.upper()} {path}` of {SERVICES[service]} Service. The service may "
                                     "narrow it further per operation (403).").strip()
                op["x-gateway-roles"] = roles  # who passes the gateway; the service may narrow it further
                op["parameters"] = [p for p in op.get("parameters", [])
                                    if not (p.get("in") == "header" and p["name"].lower() in GATEWAY_HEADERS)]
                if not op["parameters"]:
                    del op["parameters"]
                responses = op.setdefault("responses", {})
                had_validation = responses.pop("422", None) is not None
                if had_validation or "requestBody" in op or op.get("parameters"):
                    responses.setdefault("400", error("Invalid data (VALIDATION_ERROR)"))
                if route.access == PUBLIC:
                    op["security"] = []
                else:
                    op["security"] = [{"bearerAuth": []}]
                    responses.setdefault("401", error("Missing, invalid or expired token"))
                    responses.setdefault("403", error("Role is not allowed to call this API"))
                responses.setdefault("502", error("Cannot reach the service (UPSTREAM_ERROR)"))
                responses.setdefault("504", error("Service timed out (UPSTREAM_TIMEOUT)"))
                paths.setdefault(public, {})[method] = op

    paths["/health"] = {"get": {"tags": ["Gateway"], "summary": "Gateway health", "operationId": "gateway_health",
                                "security": [], "responses": {"200": {"description": "Gateway is running"}}}}
    schemas["Error"] = {"type": "object", "required": ["code", "message"], "title": "Error",
                        "description": "Shared error shape of the Gateway and every service",
                        "properties": {"code": {"type": "string", "example": "FORBIDDEN"},
                                       "message": {"type": "string"},
                                       "details": {"description": "Extra information, may be null"}}}
    return {
        "openapi": "3.1.0",
        "info": {"title": "Warehouse API qua API Gateway", "version": "1.0.0",
                 "description": "Every API the frontend calls, under the Gateway's /api/... path. Send the JWT from "
                                "POST /api/auth/login in the header Authorization: Bearer <token>. The Gateway checks the token and "
                                "the role per route group (x-gateway-roles; a service may narrow it further), drops client-sent X-User-*, sets them from the JWT and forwards to the service. "
                                "Errors are always { code, message, details }. Generated from source by "
                                "backend/gateway/dev/export_openapi.py."},
        "servers": [{"url": "http://localhost:8000"}],
        "tags": [{"name": t} for t in ["Gateway", *SERVICES.values()]],
        "paths": dict(sorted(paths.items())),
        "components": {"schemas": dict(sorted(schemas.items())),
                       "securitySchemes": {"bearerAuth": {"type": "http", "scheme": "bearer", "bearerFormat": "JWT"}}},
    }


def write(name: str, spec: dict) -> None:
    (DOCS / name).write_text(json.dumps(spec, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    specs = {service: service_spec(service) for service in SERVICES}
    write("openapi-auth.json", specs["auth"])
    gateway = gateway_spec(specs)
    write("openapi-gateway.json", gateway)
    count = sum(len(ops) for ops in gateway["paths"].values())
    print(f"openapi-gateway.json: {len(gateway['paths'])} paths, {count} operations")
