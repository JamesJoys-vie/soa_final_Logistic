# Running the Shipment service

Author: Phan Huy Bính (524H0081).

Commands below use PowerShell on Windows and run in `backend/services/shipment` unless noted.

## 1. Prerequisites

| Tool | Version | Used for |
|---|---|---|
| Python | 3.12+ | Running the service and tests |
| Docker Desktop | recent | Running in a container (section 6) |
| Java | 17+ | Only to re-export diagram images (section 8) |

## 2. Install dependencies (once)

```powershell
cd backend/services/shipment
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements-dev.txt
```

`.venv` is already in `.gitignore`.

## 3. Run the tests

```powershell
.\.venv\Scripts\python -m pytest -q
.\.venv\Scripts\python -m ruff check app dev tests
```

Expected: all tests pass and Ruff prints `All checks passed!`. No real Inventory or network is needed.

| Test folder | Covers |
|---|---|
| `tests/unit` | Vehicle state machine, per-role deadlines, config, `seed.json` consistency with Inventory |
| `tests/api` | Each API: 400, 401, 403, 404, 409, metrics, OpenAPI contract |
| `tests/integration` | Concurrency, Inventory failing mid-flow, HTTP contract with Inventory |

## 4. Run locally (no Docker)

Run each command in **its own PowerShell window**, from `backend/services/shipment`.
The 30-second and 2-minute deadlines are shortened to 15 and 30 seconds for a quicker demo.

**Window 1, Inventory.** Pick one option.

Option A, fake Inventory (included in this branch):

```powershell
$env:SEED_PATH="../../seed/seed.json"; $env:INTERNAL_API_KEY="dev-internal-key"; .\.venv\Scripts\python -m uvicorn dev.fake_inventory_api:create_app --factory --port 8002
```

Option B, Hiệu's real Inventory (in the repo at `backend/services/inventory`):

```powershell
cd ..\inventory
python -m pip install -r requirements.txt
$env:PYTHONUTF8="1"; $env:INTERNAL_API_KEY="dev-internal-key"; python -m uvicorn app.main:app --port 8002
```

Without `SEED_PATH`, Inventory reads `backend/seed/seed.json`, the same file as Shipment.
`PYTHONUTF8=1` keeps Inventory's console output UTF-8 on Windows.

**Window 2, Shipment:**

```powershell
$env:JWT_SECRET="dev-secret-key-at-least-32-bytes-long!!"; $env:INTERNAL_API_KEY="dev-internal-key"; $env:SEED_PATH="../../seed/seed.json"; $env:DB_PATH="./shipment.db"; $env:INVENTORY_URL="http://127.0.0.1:8002"; $env:ASSIGN_CONFIRM_TTL_SEC="15"; $env:ASSIGN_APPROVAL_TTL_SEC="30"; .\.venv\Scripts\python -m uvicorn app.main:create_app --factory --port 8003
```

`INTERNAL_API_KEY` must match in both windows. Without `JWT_SECRET` or `INTERNAL_API_KEY`, Shipment stops at once and names the missing variable.

**Window 3, get a token and try it.** Without the Auth service, make a test token with the same `JWT_SECRET`:

```powershell
$env:JWT_SECRET="dev-secret-key-at-least-32-bytes-long!!"; .\.venv\Scripts\python -m dev.make_token MANAGER
```

Open http://127.0.0.1:8003/docs, click **Authorize**, paste the token, then try in order:

1. `GET /vehicles`: 12 vehicles in 7 statuses.
2. `PATCH /vehicles/4/status` with `{"status": "IDLE"}`: vehicle 4 finishes unloading; `GET http://127.0.0.1:8002/stock` shows the stock increase.
3. `POST /assignments` with `{"vehicle_id": 5, "destination": "Ward 7, District 3", "lines": [{"item_id": 1, "boxes": 10}]}`.
4. `POST /assignments/{id}/confirm` within 15 seconds: vehicle 5 moves to Waiting to load. After 15 seconds the assignment becomes REJECTED.
5. Repeat step 3 with an `AUTHORIZED_STAFF` token and wait over 30 seconds: AUTO_APPROVED, no approver.
6. `POST /assignments` with `"boxes": 999`: 409 `STOCK_INSUFFICIENT` with the short lines.

Prometheus metrics: http://127.0.0.1:8003/metrics. To reset to the seed, stop both services, delete `shipment.db` and
`inventory.db` (if using the real Inventory), then start again.

## 5. Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `JWT_SECRET` | required | JWT signing key, same as Auth and Gateway |
| `INTERNAL_API_KEY` | required | Key for Inventory's internal API |
| `DB_PATH` | `/data/shipment.db` | Shipment SQLite file |
| `SEED_PATH` | `/seed/seed.json` | Shared seed |
| `INVENTORY_URL` | `http://inventory:8002` | Inventory address |
| `HTTP_TIMEOUT_SEC` | `3` | Timeout per Inventory call |
| `ASSIGN_CONFIRM_TTL_SEC` | `30` | Manager confirmation deadline |
| `ASSIGN_APPROVAL_TTL_SEC` | `120` | Approval deadline for authorized staff assignments |
| `SCHEDULER_INTERVAL_SEC` | `2` | Interval for deadline scans and Inventory retries |

## 6. Run with Docker

From the repo root:

```powershell
docker build -t shipment backend/services/shipment
docker run --rm -p 8003:8003 -e JWT_SECRET="dev-secret-key-at-least-32-bytes-long!!" -e INTERNAL_API_KEY="dev-internal-key" -e INVENTORY_URL="http://host.docker.internal:8002" -v "${PWD}/backend/seed:/seed:ro" -v "${PWD}/backend/data/shipment:/data" shipment
```

The container reports `healthy` after about 10 seconds (`docker ps`). The `shipment` block in
[README.md](README.md) is what goes into the shared `docker-compose.yml`.

## 7. Frontend

The Shipment UI is the `frontend/src/features/shipment` module, mounted in the team's shared frontend shell.
The shell needs:

```powershell
npm install antd @ant-design/icons react-router-dom
```

Then wrap the routes in `ShipmentProvider`, passing an axios instance with `baseURL: '/api'` (JWT attached) and the current user.
Example: [frontend/src/features/shipment/README.md](../../../frontend/src/features/shipment/README.md).
The dev server must proxy `/api/shipment` to `http://localhost:8003` and `/api/inventory` to `http://localhost:8002`,
stripping the prefix, like the `Hieu` branch's `vite.config.js` does for Inventory.

## 8. Re-export diagrams and the API contract

```powershell
.\.venv\Scripts\python -m dev.export_openapi
```

Overwrites `docs/shipment/openapi.json` (a test fails if it is older than the code).

Diagrams: download `plantuml.jar` from https://github.com/plantuml/plantuml/releases, then in `docs/shipment/diagrams`:

```powershell
java -jar plantuml.jar -charset UTF-8 -Playout=smetana -Sdpi=110 -tpng -o ../img *.puml
```
