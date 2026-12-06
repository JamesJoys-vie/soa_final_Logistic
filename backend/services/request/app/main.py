import sys
from pathlib import Path

# Put the service root on sys.path so it runs from the repo root or the service folder
SERVICE_ROOT = Path(__file__).resolve().parent.parent
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
from prometheus_client import make_asgi_app, Counter, Gauge

from app.config import settings
from app.database import init_db, get_connection
from app.routers import requests
from app.error_handlers import install_error_handlers
from app.services.scheduler import start_scheduler, stop_scheduler

# --- Prometheus Metrics ---
HTTP_REQUESTS_TOTAL = Counter("http_requests_total", "Total HTTP requests", ["method", "endpoint", "status"])
REQUESTS_BY_STATUS = Gauge("requests_by_status", "Requests per status", ["status"])

def update_request_metrics():
    """Refresh the requests-per-status gauge for Prometheus."""
    try:
        conn = get_connection()
        cur = conn.execute("SELECT status, COUNT(*) as count FROM requests GROUP BY status")
        counts = {r["status"]: r["count"] for r in cur.fetchall()}
        for st in ["PENDING", "SUSPENDED", "APPROVED", "REJECTED"]:
            REQUESTS_BY_STATUS.labels(status=st).set(counts.get(st, 0))
        conn.close()
    except Exception as e:
        print(f"[Request Metrics] Metric update failed: {e}")

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("[Request Service] Initializing DB...")
    init_db()
    update_request_metrics()
    start_scheduler()
    yield
    print("[Request Service] Stopping scheduler and service...")
    stop_scheduler()

app = FastAPI(
    title="Request Service",
    description="Lifecycle of staff requests (Pending -> Suspended 4 hours -> Approved / Rejected).",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Errors use { code, message, details }; invalid data returns 400
install_error_handlers(app)

# Prometheus metrics at /metrics
metrics_app = make_asgi_app()
app.mount("/metrics", metrics_app)

# Routers
app.include_router(requests.router)

@app.middleware("http")
async def metrics_middleware(request: Request, call_next):
    response = await call_next(request)
    HTTP_REQUESTS_TOTAL.labels(
        method=request.method,
        endpoint=request.url.path,
        status=response.status_code
    ).inc()
    return response

@app.get("/health", summary="Service health check")
def health_check():
    try:
        conn = get_connection()
        conn.execute("SELECT 1")
        conn.close()
        update_request_metrics()
        return {"status": "healthy", "service": settings.SERVICE_NAME}
    except Exception as e:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "unhealthy", "error": str(e)}
        )
