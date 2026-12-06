from apscheduler.schedulers.background import BackgroundScheduler
from prometheus_client import Counter
from app.config import settings
from app.services.request_service import RequestService

# Auto-rejected requests counter
REQUESTS_AUTO_REJECTED_TOTAL = Counter("requests_auto_rejected_total", "Requests auto-rejected after the 4-hour suspend deadline")

scheduler = BackgroundScheduler()

def scan_expired_requests_job():
    """Periodic job: handle expired suspended requests."""
    try:
        rejected_count = RequestService.check_and_auto_reject_suspended()
        if rejected_count > 0:
            REQUESTS_AUTO_REJECTED_TOTAL.inc(rejected_count)
    except Exception as e:
        print(f"[Scheduler Job] Suspend-deadline check failed: {e}")

def start_scheduler():
    """Start the background scheduler inside the FastAPI process."""
    if not scheduler.running:
        scheduler.add_job(
            scan_expired_requests_job,
            "interval",
            seconds=settings.SCHEDULER_INTERVAL_SEC,
            id="scan_expired_requests",
            replace_existing=True
        )
        scheduler.start()
        print(f"[Request] APScheduler started (scan every {settings.SCHEDULER_INTERVAL_SEC}s, suspend TTL {settings.REQUEST_SUSPEND_TTL_SEC}s)")

def stop_scheduler():
    """Stop the scheduler on shutdown."""
    if scheduler.running:
        scheduler.shutdown(wait=False)
        print("[Request] APScheduler stopped.")
