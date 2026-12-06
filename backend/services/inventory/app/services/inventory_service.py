from typing import List, Dict, Any, Optional
import sqlite3
from fastapi import HTTPException, status
from app.database import get_connection
from app.schemas import (
    StockDetailResponse,
    ReservationCreateRequest,
    TripReceiptRequest,
    TripDepartureRequest,
    AdjustmentRequest
)

class InventoryService:
    @staticmethod
    def get_all_items() -> List[Dict[str, Any]]:
        """List all items."""
        conn = get_connection()
        try:
            cursor = conn.execute("SELECT id, sku, name, category, unit FROM items ORDER BY id ASC")
            return [dict(row) for row in cursor.fetchall()]
        finally:
            conn.close()

    @staticmethod
    def get_all_stock() -> List[Dict[str, Any]]:
        """Stock per item, with projected = on_hand + incoming - allocated and available = on_hand - allocated - reserved."""
        conn = get_connection()
        try:
            sql = """
            SELECT 
                i.id as item_id,
                i.sku,
                i.name,
                i.category,
                i.unit,
                s.on_hand,
                s.incoming,
                s.allocated,
                s.reserved,
                (s.on_hand + s.incoming - s.allocated) AS projected_stock,
                (s.on_hand - s.allocated - s.reserved) AS available_stock
            FROM items i
            JOIN stock s ON i.id = s.item_id
            ORDER BY i.id ASC
            """
            cursor = conn.execute(sql)
            return [dict(row) for row in cursor.fetchall()]
        finally:
            conn.close()

    @staticmethod
    def get_stock_by_item(item_id: int) -> Dict[str, Any]:
        """Stock details for one item."""
        conn = get_connection()
        try:
            sql = """
            SELECT 
                i.id as item_id,
                i.sku,
                i.name,
                i.category,
                i.unit,
                s.on_hand,
                s.incoming,
                s.allocated,
                s.reserved,
                (s.on_hand + s.incoming - s.allocated) AS projected_stock,
                (s.on_hand - s.allocated - s.reserved) AS available_stock
            FROM items i
            JOIN stock s ON i.id = s.item_id
            WHERE i.id = ?
            """
            cursor = conn.execute(sql, (item_id,))
            row = cursor.fetchone()
            if not row:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail={"code": "ITEM_NOT_FOUND", "message": f"Item {item_id} not found"}
                )
            return dict(row)
        finally:
            conn.close()

    @staticmethod
    def create_reservation(data: ReservationCreateRequest) -> Dict[str, Any]:
        """
        Atomic all-or-nothing reservation for an assignment.
        Runs under BEGIN IMMEDIATE, locks items in item_id order (no deadlock) and is idempotent per assignment_id.
        Any short line rolls back and returns 409 with the shortage details; otherwise every line is reserved.
        """
        conn = get_connection()
        try:
            conn.execute("BEGIN IMMEDIATE")

            # 1. Idempotency by assignment_id
            cursor = conn.execute(
                "SELECT id, assignment_id, status, created_at FROM reservations WHERE assignment_id = ?",
                (data.assignment_id,)
            )
            existing = cursor.fetchone()
            if existing:
                if existing["status"] == "ACTIVE":
                    conn.execute("COMMIT")
                    return dict(existing)
                else:
                    conn.execute("ROLLBACK")
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail={
                            "code": "ASSIGNMENT_ALREADY_PROCESSED",
                            "message": f"Assignment {data.assignment_id} is already {existing['status']}"
                        }
                    )

            # 2. Sort lines by item_id
            sorted_lines = sorted(data.lines, key=lambda x: x.item_id)
            missing_items = []

            # 3. Check availability per line
            for line in sorted_lines:
                cur = conn.execute(
                    "SELECT on_hand, allocated, reserved FROM stock WHERE item_id = ?",
                    (line.item_id,)
                )
                row = cur.fetchone()
                if not row:
                    missing_items.append({
                        "item_id": line.item_id,
                        "requested": line.boxes,
                        "available": 0,
                        "missing": line.boxes
                    })
                    continue

                available = row["on_hand"] - row["allocated"] - row["reserved"]
                if available < line.boxes:
                    missing_items.append({
                        "item_id": line.item_id,
                        "requested": line.boxes,
                        "available": max(0, available),
                        "missing": line.boxes - max(0, available)
                    })

            # Any shortage: abort
            if missing_items:
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={
                        "code": "STOCK_INSUFFICIENT",
                        "message": "Not enough available stock to reserve all lines",
                        "details": missing_items
                    }
                )

            # 4. Create the reservation
            cur = conn.execute(
                "INSERT INTO reservations (assignment_id, status) VALUES (?, 'ACTIVE')",
                (data.assignment_id,)
            )
            reservation_id = cur.lastrowid

            # 5. Save lines and bump reserved stock
            for line in sorted_lines:
                conn.execute(
                    "INSERT INTO reservation_lines (reservation_id, item_id, boxes) VALUES (?, ?, ?)",
                    (reservation_id, line.item_id, line.boxes)
                )
                conn.execute(
                    "UPDATE stock SET reserved = reserved + ? WHERE item_id = ?",
                    (line.boxes, line.item_id)
                )

            conn.execute("COMMIT")

            # Reload the created reservation
            cur = conn.execute("SELECT id, assignment_id, status, created_at FROM reservations WHERE id = ?", (reservation_id,))
            return dict(cur.fetchone())

        except HTTPException:
            raise
        except Exception as e:
            conn.execute("ROLLBACK")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail={"code": "INTERNAL_ERROR", "message": f"Reservation failed: {str(e)}"}
            )
        finally:
            conn.close()

    @staticmethod
    def commit_reservation(assignment_id: str) -> Dict[str, Any]:
        """Commit on CONFIRMED / AUTO_APPROVED: move boxes reserved -> allocated, mark COMMITTED (idempotent)."""
        conn = get_connection()
        try:
            conn.execute("BEGIN IMMEDIATE")
            cur = conn.execute("SELECT id, status FROM reservations WHERE assignment_id = ?", (assignment_id,))
            res = cur.fetchone()
            if not res:
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail={"code": "RESERVATION_NOT_FOUND", "message": f"No reservation for assignment {assignment_id}"}
                )

            if res["status"] == "COMMITTED":
                conn.execute("COMMIT")
                return {"message": "Reservation already committed (idempotent)", "status": "COMMITTED"}

            if res["status"] != "ACTIVE":
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={"code": "INVALID_STATUS", "message": f"Cannot commit a reservation in status {res['status']}"}
                )

            # Move each line reserved -> allocated
            cur = conn.execute("SELECT item_id, boxes FROM reservation_lines WHERE reservation_id = ?", (res["id"],))
            lines = cur.fetchall()
            for line in lines:
                conn.execute(
                    "UPDATE stock SET reserved = max(0, reserved - ?), allocated = allocated + ? WHERE item_id = ?",
                    (line["boxes"], line["boxes"], line["item_id"])
                )

            conn.execute("UPDATE reservations SET status = 'COMMITTED' WHERE id = ?", (res["id"],))
            conn.execute("COMMIT")
            return {"message": "Reservation committed", "assignment_id": assignment_id, "status": "COMMITTED"}
        except HTTPException:
            raise
        except Exception as e:
            conn.execute("ROLLBACK")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail={"code": "INTERNAL_ERROR", "message": str(e)}
            )
        finally:
            conn.close()

    @staticmethod
    def release_reservation(assignment_id: str) -> Dict[str, Any]:
        """Release on REJECTED / WITHDRAWN: return reserved boxes, mark RELEASED (idempotent)."""
        conn = get_connection()
        try:
            conn.execute("BEGIN IMMEDIATE")
            cur = conn.execute("SELECT id, status FROM reservations WHERE assignment_id = ?", (assignment_id,))
            res = cur.fetchone()
            if not res:
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail={"code": "RESERVATION_NOT_FOUND", "message": f"No reservation for assignment {assignment_id}"}
                )

            if res["status"] == "RELEASED":
                conn.execute("COMMIT")
                return {"message": "Reservation already released (idempotent)", "status": "RELEASED"}

            if res["status"] != "ACTIVE":
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={"code": "INVALID_STATUS", "message": f"Cannot release a reservation in status {res['status']}"}
                )

            # Deduct reserved per line
            cur = conn.execute("SELECT item_id, boxes FROM reservation_lines WHERE reservation_id = ?", (res["id"],))
            lines = cur.fetchall()
            for line in lines:
                conn.execute(
                    "UPDATE stock SET reserved = max(0, reserved - ?) WHERE item_id = ?",
                    (line["boxes"], line["item_id"])
                )

            conn.execute("UPDATE reservations SET status = 'RELEASED' WHERE id = ?", (res["id"],))
            conn.execute("COMMIT")
            return {"message": "Reservation released", "assignment_id": assignment_id, "status": "RELEASED"}
        except HTTPException:
            raise
        except Exception as e:
            conn.execute("ROLLBACK")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail={"code": "INTERNAL_ERROR", "message": str(e)}
            )
        finally:
            conn.close()

    @staticmethod
    def process_receipt(data: TripReceiptRequest) -> Dict[str, Any]:
        """Inbound trip unloaded: move boxes incoming -> on_hand and log a RECEIPT movement."""
        conn = get_connection()
        try:
            conn.execute("BEGIN IMMEDIATE")
            for line in data.lines:
                conn.execute(
                    "UPDATE stock SET incoming = max(0, incoming - ?), on_hand = on_hand + ? WHERE item_id = ?",
                    (line.boxes, line.boxes, line.item_id)
                )
                conn.execute(
                    "INSERT INTO stock_movements (item_id, type, boxes, ref_type, ref_id) VALUES (?, 'RECEIPT', ?, 'TRIP', ?)",
                    (line.item_id, line.boxes, data.trip_id)
                )
            conn.execute("COMMIT")
            return {"message": "Receipt completed", "trip_id": data.trip_id}
        except Exception as e:
            conn.execute("ROLLBACK")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail={"code": "RECEIPT_ERROR", "message": str(e)}
            )
        finally:
            conn.close()

    @staticmethod
    def process_departure(data: TripDepartureRequest) -> Dict[str, Any]:
        """Vehicle departed: deduct boxes from allocated and on_hand and log a DEPARTURE movement."""
        conn = get_connection()
        try:
            conn.execute("BEGIN IMMEDIATE")
            for line in data.lines:
                conn.execute(
                    "UPDATE stock SET allocated = max(0, allocated - ?), on_hand = max(0, on_hand - ?) WHERE item_id = ?",
                    (line.boxes, line.boxes, line.item_id)
                )
                conn.execute(
                    "INSERT INTO stock_movements (item_id, type, boxes, ref_type, ref_id) VALUES (?, 'DEPARTURE', ?, 'TRIP', ?)",
                    (line.item_id, line.boxes, data.trip_id)
                )
            conn.execute("COMMIT")
            return {"message": "Departure completed", "trip_id": data.trip_id}
        except Exception as e:
            conn.execute("ROLLBACK")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail={"code": "DEPARTURE_ERROR", "message": str(e)}
            )
        finally:
            conn.close()

    @staticmethod
    def process_adjustment(data: AdjustmentRequest) -> Dict[str, Any]:
        """
        Apply an approved request from the Request Service:
        DAMAGE_WRITE_OFF deducts damaged boxes from on_hand; FLAG marks the item (slow moving, no outbound, other).
        """
        conn = get_connection()
        try:
            conn.execute("BEGIN IMMEDIATE")
            if data.action == "DAMAGE_WRITE_OFF":
                boxes = data.boxes or 0
                if boxes <= 0:
                    conn.execute("ROLLBACK")
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail={"code": "INVALID_BOXES", "message": "Damaged boxes to deduct must be greater than 0"}
                    )
                conn.execute(
                    "UPDATE stock SET on_hand = max(0, on_hand - ?) WHERE item_id = ?",
                    (boxes, data.item_id)
                )
                conn.execute(
                    "INSERT INTO stock_movements (item_id, type, boxes, ref_type, ref_id) VALUES (?, 'DAMAGE_WRITE_OFF', ?, 'REQUEST', ?)",
                    (data.item_id, boxes, str(data.request_id))
                )
            elif data.action == "FLAG":
                flag_type = data.flag or "OTHER"
                conn.execute(
                    "INSERT INTO item_flags (item_id, flag, boxes, request_id) VALUES (?, ?, ?, ?)",
                    (data.item_id, flag_type, max(0, data.boxes or 0), data.request_id)
                )
            conn.execute("COMMIT")
            return {"message": "Stock adjusted", "action": data.action, "request_id": data.request_id}
        except HTTPException:
            raise
        except Exception as e:
            conn.execute("ROLLBACK")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail={"code": "ADJUSTMENT_ERROR", "message": str(e)}
            )
        finally:
            conn.close()

    @staticmethod
    def get_movements(limit: int = 50) -> List[Dict[str, Any]]:
        """Recent stock movements."""
        conn = get_connection()
        try:
            sql = """
            SELECT m.id, m.item_id, i.name as item_name, i.sku, m.type, m.boxes, m.ref_type, m.ref_id, m.created_at
            FROM stock_movements m
            JOIN items i ON m.item_id = i.id
            ORDER BY m.id DESC LIMIT ?
            """
            cursor = conn.execute(sql, (limit,))
            return [dict(row) for row in cursor.fetchall()]
        finally:
            conn.close()

    @staticmethod
    def get_flags() -> List[Dict[str, Any]]:
        """Currently flagged items."""
        conn = get_connection()
        try:
            sql = """
            SELECT f.id, f.item_id, i.name as item_name, i.sku, f.flag, f.boxes, f.request_id, f.created_at
            FROM item_flags f
            JOIN items i ON f.item_id = i.id
            ORDER BY f.id DESC
            """
            cursor = conn.execute(sql)
            return [dict(row) for row in cursor.fetchall()]
        finally:
            conn.close()
