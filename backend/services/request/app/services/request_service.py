from typing import List, Dict, Any, Optional
import httpx
from datetime import datetime
from fastapi import HTTPException, status
from prometheus_client import Counter

from app.database import get_connection
from app.config import settings
from app.schemas import RequestCreate, RequestApprove, RequestReject, RequestSuspend

# Inter-service error counter
INTER_SERVICE_ERRORS = Counter("inter_service_errors_total", "Inter-service call errors", ["target"])

class RequestService:
    @staticmethod
    def create_request(data: RequestCreate, username: str) -> Dict[str, Any]:
        """Create a staff request in PENDING status."""
        conn = get_connection()
        try:
            conn.execute("BEGIN IMMEDIATE")
            cur = conn.execute(
                """
                INSERT INTO requests (item_id, type, content, boxes, status, created_by, effect_status)
                VALUES (?, ?, ?, ?, 'PENDING', ?, 'NONE')
                """,
                (data.item_id, data.type.value, data.content, data.boxes or 0, username)
            )
            req_id = cur.lastrowid
            
            # Record the creation in history
            conn.execute(
                """
                INSERT INTO request_history (request_id, from_status, to_status, changed_by, note)
                VALUES (?, NULL, 'PENDING', ?, 'Staff created a new request')
                """,
                (req_id, username)
            )
            conn.execute("COMMIT")
            return RequestService.get_request_by_id(req_id)
        except Exception as e:
            conn.execute("ROLLBACK")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail={"code": "CREATE_REQUEST_ERROR", "message": f"Failed to create request: {str(e)}"}
            )
        finally:
            conn.close()

    @staticmethod
    def get_requests(
        username: str,
        role: str,
        status_filter: Optional[str] = None,
        type_filter: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """List requests: MANAGER sees all, STAFF / AUTHORIZED_STAFF only their own."""
        conn = get_connection()
        try:
            query = "SELECT * FROM requests WHERE 1=1"
            params = []

            # Row-level access
            if role != "MANAGER":
                query += " AND created_by = ?"
                params.append(username)

            if status_filter:
                query += " AND status = ?"
                params.append(status_filter)

            if type_filter:
                query += " AND type = ?"
                params.append(type_filter)

            query += " ORDER BY id DESC"
            cursor = conn.execute(query, params)
            rows = cursor.fetchall()

            result = []
            for r in rows:
                item_dict = dict(r)
                # Short history
                h_cur = conn.execute(
                    "SELECT * FROM request_history WHERE request_id = ? ORDER BY id ASC",
                    (item_dict["id"],)
                )
                item_dict["history"] = [dict(h) for h in h_cur.fetchall()]
                result.append(item_dict)
            return result
        finally:
            conn.close()

    @staticmethod
    def get_request_by_id(
        request_id: int,
        username: Optional[str] = None,
        role: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Request details with full status history.
        With username (API call), staff only see their own; others' requests return 404 so their existence isn't leaked.
        Without username (internal call), no filtering.
        """
        conn = get_connection()
        try:
            cur = conn.execute("SELECT * FROM requests WHERE id = ?", (request_id,))
            row = cur.fetchone()
            hidden = row is not None and username is not None and role != "MANAGER" and row["created_by"] != username
            if not row or hidden:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail={"code": "REQUEST_NOT_FOUND", "message": f"Request #{request_id} not found"}
                )
            req_dict = dict(row)

            # Full history
            h_cur = conn.execute(
                "SELECT * FROM request_history WHERE request_id = ? ORDER BY id ASC",
                (request_id,)
            )
            req_dict["history"] = [dict(h) for h in h_cur.fetchall()]
            return req_dict
        finally:
            conn.close()

    @staticmethod
    def suspend_request(request_id: int, username: str, data: Optional[RequestSuspend] = None) -> Dict[str, Any]:
        """Manager suspends a request: PENDING -> SUSPENDED with suspend_deadline = now + TTL (4 hours by default)."""
        conn = get_connection()
        try:
            conn.execute("BEGIN IMMEDIATE")
            cur = conn.execute("SELECT id, status FROM requests WHERE id = ?", (request_id,))
            req = cur.fetchone()
            if not req:
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail={"code": "REQUEST_NOT_FOUND", "message": "Request not found"}
                )

            if req["status"] != "PENDING":
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={
                        "code": "INVALID_STATE_TRANSITION",
                        "message": f"Only PENDING requests can be suspended. Current status: {req['status']}"
                    }
                )

            # Compute the suspend deadline
            ttl_sec = settings.REQUEST_SUSPEND_TTL_SEC
            cur = conn.execute(
                f"""
                UPDATE requests 
                SET status = 'SUSPENDED',
                    suspend_deadline = datetime('now', '+{ttl_sec} seconds')
                WHERE id = ? AND status = 'PENDING'
                """,
                (request_id,)
            )

            note_text = (data.note if data and data.note else "Manager suspended the request for further verification")
            conn.execute(
                """
                INSERT INTO request_history (request_id, from_status, to_status, changed_by, note)
                VALUES (?, 'PENDING', 'SUSPENDED', ?, ?)
                """,
                (request_id, username, note_text)
            )
            conn.execute("COMMIT")
            return RequestService.get_request_by_id(request_id)
        except HTTPException:
            raise
        except Exception as e:
            conn.execute("ROLLBACK")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail={"code": "SUSPEND_ERROR", "message": str(e)}
            )
        finally:
            conn.close()

    @staticmethod
    def approve_request(request_id: int, username: str, data: RequestApprove) -> Dict[str, Any]:
        """
        Manager approves a PENDING / SUSPENDED request (response_note required; final states give 409).
        Calls Inventory POST /internal/adjustments: DAMAGED -> DAMAGE_WRITE_OFF, other types -> FLAG.
        If Inventory fails (502/504) the request stays unfinished.
        """
        conn = get_connection()
        try:
            conn.execute("BEGIN IMMEDIATE")
            cur = conn.execute("SELECT * FROM requests WHERE id = ?", (request_id,))
            req = cur.fetchone()
            if not req:
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail={"code": "REQUEST_NOT_FOUND", "message": "Request not found"}
                )

            old_status = req["status"]
            if old_status in ("APPROVED", "REJECTED"):
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={
                        "code": "ALREADY_FINALIZED",
                        "message": f"Request is already final ({old_status}) and cannot be changed"
                    }
                )

            # Apply the stock action in Inventory
            effect_status = "NOT_REQUIRED"
            action_type = "DAMAGE_WRITE_OFF" if req["type"] == "DAMAGED" else "FLAG"
            # DAMAGE_WRITE_OFF: boxes to deduct; FLAG: flagged boxes (recorded only)
            boxes_to_adjust = req["boxes"] or 0

            # REST call to Inventory
            inventory_url = f"{settings.INVENTORY_SERVICE_URL}/internal/adjustments"
            headers = {"X-Internal-Key": settings.INTERNAL_API_KEY}
            payload = {
                "request_id": request_id,
                "item_id": req["item_id"],
                "action": action_type,
                "boxes": boxes_to_adjust,
                "flag": req["type"],
                "note": data.response_note
            }

            try:
                with httpx.Client(timeout=4.0) as client:
                    resp = client.post(inventory_url, json=payload, headers=headers)
                    if resp.status_code == 200:
                        effect_status = "APPLIED"
                    else:
                        INTER_SERVICE_ERRORS.labels(target="inventory").inc()
                        effect_status = "FAILED"
                        conn.execute("ROLLBACK")
                        raise HTTPException(
                            status_code=status.HTTP_502_BAD_GATEWAY,
                            detail={
                                "code": "INVENTORY_SERVICE_ERROR",
                                "message": f"Inventory Service refused the stock adjustment: {resp.text}"
                            }
                        )
            except httpx.RequestError as exc:
                INTER_SERVICE_ERRORS.labels(target="inventory").inc()
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                    detail={
                        "code": "INVENTORY_SERVICE_UNREACHABLE",
                        "message": f"Cannot reach Inventory Service ({str(exc)}). The request is not finished."
                    }
                )

            # Mark APPROVED
            conn.execute(
                """
                UPDATE requests 
                SET status = 'APPROVED',
                    response_note = ?,
                    decided_by = ?,
                    decided_at = datetime('now'),
                    effect_status = ?
                WHERE id = ?
                """,
                (data.response_note, username, effect_status, request_id)
            )

            conn.execute(
                """
                INSERT INTO request_history (request_id, from_status, to_status, changed_by, note)
                VALUES (?, ?, 'APPROVED', ?, ?)
                """,
                (request_id, old_status, username, data.response_note)
            )
            conn.execute("COMMIT")
            return RequestService.get_request_by_id(request_id)
        except HTTPException:
            raise
        except Exception as e:
            conn.execute("ROLLBACK")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail={"code": "APPROVE_ERROR", "message": str(e)}
            )
        finally:
            conn.close()

    @staticmethod
    def reject_request(request_id: int, username: str, data: RequestReject) -> Dict[str, Any]:
        """Manager rejects a PENDING / SUSPENDED request (response_note required; final states give 409)."""
        conn = get_connection()
        try:
            conn.execute("BEGIN IMMEDIATE")
            cur = conn.execute("SELECT * FROM requests WHERE id = ?", (request_id,))
            req = cur.fetchone()
            if not req:
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail={"code": "REQUEST_NOT_FOUND", "message": "Request not found"}
                )

            old_status = req["status"]
            if old_status in ("APPROVED", "REJECTED"):
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={
                        "code": "ALREADY_FINALIZED",
                        "message": f"Request is already final ({old_status}) and cannot be rejected"
                    }
                )

            # Mark REJECTED
            conn.execute(
                """
                UPDATE requests 
                SET status = 'REJECTED',
                    response_note = ?,
                    decided_by = ?,
                    decided_at = datetime('now')
                WHERE id = ?
                """,
                (data.response_note, username, request_id)
            )

            conn.execute(
                """
                INSERT INTO request_history (request_id, from_status, to_status, changed_by, note)
                VALUES (?, ?, 'REJECTED', ?, ?)
                """,
                (request_id, old_status, username, data.response_note)
            )
            conn.execute("COMMIT")
            return RequestService.get_request_by_id(request_id)
        except HTTPException:
            raise
        except Exception as e:
            conn.execute("ROLLBACK")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail={"code": "REJECT_ERROR", "message": str(e)}
            )
        finally:
            conn.close()

    @staticmethod
    def check_and_auto_reject_suspended() -> int:
        """
        Scheduler job: reject SUSPENDED requests past suspend_deadline with the default note 'No handling direction from management'
        (auto_decided = 1, decided_by = 'SYSTEM') and log them to request_history.
        """
        conn = get_connection()
        auto_rejected_count = 0
        try:
            conn.execute("BEGIN IMMEDIATE")
            cur = conn.execute(
                """
                SELECT id, status, suspend_deadline 
                FROM requests 
                WHERE status = 'SUSPENDED' 
                  AND suspend_deadline IS NOT NULL 
                  AND datetime(suspend_deadline) <= datetime('now')
                """
            )
            expired_requests = cur.fetchall()

            for r in expired_requests:
                req_id = r["id"]
                conn.execute(
                    """
                    UPDATE requests 
                    SET status = 'REJECTED',
                        response_note = 'No handling direction from management',
                        decided_by = 'SYSTEM',
                        decided_at = datetime('now'),
                        auto_decided = 1
                    WHERE id = ? AND status = 'SUSPENDED'
                    """,
                    (req_id,)
                )
                conn.execute(
                    """
                    INSERT INTO request_history (request_id, from_status, to_status, changed_by, note)
                    VALUES (?, 'SUSPENDED', 'REJECTED', 'SYSTEM', 'Auto-rejected: 4-hour suspended period expired')
                    """,
                    (req_id,)
                )
                auto_rejected_count += 1

            conn.execute("COMMIT")
            if auto_rejected_count > 0:
                print(f"[Request Scheduler] Auto-rejected {auto_rejected_count} expired suspended request(s).")
            return auto_rejected_count
        except Exception as e:
            conn.execute("ROLLBACK")
            print(f"[Request Scheduler] Expiry scan failed: {e}")
            return 0
        finally:
            conn.close()
