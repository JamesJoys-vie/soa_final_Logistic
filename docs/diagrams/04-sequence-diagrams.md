# Bộ Sơ Đồ Tuần Tự (Sequence Diagrams) — Toàn Bộ Luồng Nghiệp Vụ & Xử Lý Lỗi

Tài liệu này mô tả chi tiết trình tự tương tác theo thời gian giữa Người dùng, Frontend, API Gateway, 4 Microservices, CSDL SQLite và các Background Workers thông qua **6 sơ đồ tuần tự (Sequence Diagrams)** chuẩn xác theo mã nguồn.

---

## 1. SD-01: Đăng Nhập Cấp JWT & Gọi API Qua Cơ Chế Bảo Mật 2 Lớp

Mô tả luồng xác thực mật khẩu băm `bcrypt` tại `Auth Service`, phát hành `JWT (HS256)`, và cách `API Gateway` lọc bỏ các header giả mạo trước khi chuyển tiếp yêu cầu tới microservice đích.

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng
    participant FE as Frontend (React)
    participant GW as API Gateway (:8000)
    participant AUTH as Auth Service (:8001)
    participant DB_A as auth.db
    participant REQ as Request Service (:8004)

    rect rgb(235, 245, 255)
        Note over User, DB_A: Pha 1 - Đăng nhập và cấp JWT (Route PUBLIC)
        User->>FE: Nhập username và password
        FE->>GW: POST /api/auth/login {username, password}
        GW->>AUTH: POST /auth/login (kèm X-Request-Id)
        AUTH->>DB_A: SELECT * FROM users WHERE username = ?
        DB_A-->>AUTH: Bản ghi user (chứa password_hash)
        AUTH->>AUTH: Đối chiếu mật khẩu bằng bcrypt.checkpw()
        alt Sai tài khoản hoặc mật khẩu
            AUTH->>AUTH: Tăng metric login_attempts_total{result="failure"}
            AUTH-->>GW: 401 INVALID_CREDENTIALS
            GW-->>FE: 401 INVALID_CREDENTIALS
            FE-->>User: Hiển thị thông báo sai thông tin đăng nhập
        else Hợp lệ
            AUTH->>AUTH: Ký JWT HS256 (sub, username, full_name, role, iat, exp)
            AUTH->>AUTH: Tăng metric login_attempts_total{result="success"}
            AUTH-->>GW: 200 {access_token, expires_in, user}
            GW-->>FE: 200 {access_token, expires_in, user}
            FE->>FE: Lưu phiên vào sessionStorage, dựng menu theo role
        end
    end

    rect rgb(240, 253, 244)
        Note over User, REQ: Pha 2 - Gọi API có bảo vệ 2 lớp và chống giả mạo Header
        User->>FE: Thực hiện thao tác nghiệp vụ (VD: Xem danh sách yêu cầu)
        FE->>GW: GET /api/requests (Authorization: Bearer JWT)
        GW->>GW: Kiểm tra chữ ký HS256, hạn exp và quyền nhóm route
        alt Token thiếu, sai chữ ký hoặc hết hạn
            GW-->>FE: 401 UNAUTHORIZED / INVALID_TOKEN / TOKEN_EXPIRED
            FE->>FE: Xóa phiên và chuyển về trang Đăng nhập
        else Hợp lệ
            GW->>GW: Xóa sạch X-User-*, X-Internal-Key từ client; gắn X-User-Id, X-User-Name, X-User-Role từ JWT
            GW->>REQ: GET /requests (kèm X-User-Name, X-User-Role, X-Request-Id)
            REQ->>REQ: Kiểm tra X-User-Role và lọc dữ liệu theo vai trò
            REQ-->>GW: 200 Danh sách yêu cầu
            GW-->>FE: 200 Danh sách yêu cầu
            FE-->>User: Hiển thị bảng dữ liệu
        end
    end
```

---

## 2. SD-02: Cập Nhật Trạng Thái Xe — Thả Hàng Xong (Nhập Kho) & Rời Kho (Xuất Kho)

Mô tả Nghiệp vụ 2 & 3: Khi xe chuyển từ `UNLOADING` sang `IDLE` (thả hàng xong), tồn thực tế tăng ngay (`incoming -> on_hand`). Khi xe chuyển từ `LOADING` sang `DEPARTED` (rời kho), tồn thực tế giảm ngay (`allocated` & `on_hand` giảm). `Shipment` gọi `Inventory` **trước** khi cập nhật trạng thái xe có điều kiện để đảm bảo tính nhất quán.

```mermaid
sequenceDiagram
    autonumber
    actor Actor as Quản lý / NV có thẩm quyền
    participant FE as Frontend
    participant GW as API Gateway (:8000)
    participant SH as Shipment Service (:8003)
    participant DB_S as shipment.db
    participant INV as Inventory Service (:8002)
    participant DB_I as inventory.db

    rect rgb(235, 248, 255)
        Note over Actor, DB_I: Trường hợp A - Xe lượt đến hoàn thành thả hàng (UNLOADING -> IDLE)
        Actor->>FE: Bấm hoàn thành thả hàng cho xe
        FE->>GW: PATCH /api/shipment/vehicles/{id}/status {status: "IDLE"}
        GW->>SH: PATCH /vehicles/{id}/status (Bearer JWT)
        SH->>DB_S: Đọc trạng thái xe (UNLOADING) & tìm lượt IN chưa đóng (closed_at IS NULL)
        SH->>INV: POST /internal/receipts {trip_id, lines} (X-Internal-Key)
        alt Inventory lỗi hoặc quá hạn
            INV-->>SH: 5xx / Timeout (sau 1 lần retry kết nối)
            SH-->>GW: 502 UPSTREAM_ERROR / 504 UPSTREAM_TIMEOUT
            GW-->>FE: 502 / 504 (Xe giữ nguyên UNLOADING để thử lại)
        else Inventory cập nhật thành công
            INV->>DB_I: BEGIN IMMEDIATE: UPDATE stock SET incoming = incoming - boxes, on_hand = on_hand + boxes; INSERT stock_movements ('RECEIPT'); COMMIT
            INV-->>SH: 200 OK
            SH->>DB_S: BEGIN IMMEDIATE: UPDATE vehicles SET status='IDLE' WHERE status='UNLOADING'; UPDATE trips SET closed_at=now; INSERT vehicle_status_history; COMMIT
            SH-->>GW: 200 VehicleOut (IDLE)
            GW-->>FE: 200 OK (Tồn thực tế tăng ngay, xe sang Đang trống)
        end
    end

    rect rgb(254, 249, 231)
        Note over Actor, DB_I: Trường hợp B - Xe lượt đi rời khỏi kho (LOADING -> DEPARTED)
        Actor->>FE: Bấm xác nhận xe rời kho
        FE->>GW: PATCH /api/shipment/vehicles/{id}/status {status: "DEPARTED"}
        GW->>SH: PATCH /vehicles/{id}/status (Bearer JWT)
        SH->>DB_S: Đọc xe (LOADING) & tìm lượt OUT chưa đóng kèm trip_lines
        SH->>INV: POST /internal/departures {trip_id, lines} (X-Internal-Key)
        INV->>DB_I: BEGIN IMMEDIATE: UPDATE stock SET allocated = allocated - boxes, on_hand = on_hand - boxes; INSERT stock_movements ('DEPARTURE'); COMMIT
        INV-->>SH: 200 OK
        SH->>DB_S: BEGIN IMMEDIATE: UPDATE vehicles SET status='DEPARTED' WHERE status='LOADING'; UPDATE trips SET closed_at=now; INSERT vehicle_status_history; COMMIT
        SH-->>GW: 200 VehicleOut (DEPARTED)
        GW-->>FE: 200 OK (Tồn thực tế giảm ngay, lượt đi khép lại)
    end
```

---

## 3. SD-03: Quản Lý Gán Hàng Xuất Kho — Giữ Chỗ Nguyên Tử & Hạn Xác Nhận 30 Giây

Mô tả luồng Quản lý tạo lần gán hàng cho xe trống: khóa xe bằng Partial Unique Index, giữ chỗ trọn gói `BEGIN IMMEDIATE` theo thứ tự `item_id ASC` tại `Inventory`, xử lý lỗi thiếu hàng `409`, và 3 nhánh kết thúc của hộp xác nhận 30 giây (Đồng ý / Từ chối / Hết 30 giây).

```mermaid
sequenceDiagram
    autonumber
    actor QL as Quản lý kho (MANAGER)
    participant FE as Frontend
    participant GW as API Gateway (:8000)
    participant SH as Shipment Service (:8003)
    participant DB_S as shipment.db
    participant INV as Inventory Service (:8002)
    participant DB_I as inventory.db

    QL->>FE: Chọn xe IDLE, nhập vị trí đích & danh sách dòng hàng (thùng)
    FE->>GW: POST /api/shipment/assignments
    GW->>SH: POST /assignments (Bearer JWT)
    SH->>DB_S: BEGIN IMMEDIATE: Kiểm xe IDLE & chưa có PENDING; INSERT assignments (status='PENDING', expires_at=NULL) + assignment_lines; COMMIT
    SH->>INV: POST /internal/reservations {assignment_id, lines} (X-Internal-Key)
    INV->>DB_I: BEGIN IMMEDIATE; sắp xếp lines theo item_id ASC; kiểm tra available = on_hand - allocated - reserved

    alt Thiếu dù chỉ 1 dòng hàng
        INV->>DB_I: ROLLBACK (tăng metric reservation_failures_total)
        INV-->>SH: 409 STOCK_INSUFFICIENT + danh sách dòng thiếu (requested, available, missing)
        SH->>DB_S: DELETE bản ghi assignment vừa tạo (mở khóa xe)
        SH-->>GW: 409 STOCK_INSUFFICIENT + chi tiết dòng thiếu
        GW-->>FE: 409 Conflict
        FE-->>QL: Hiển thị bảng dòng thiếu để chỉnh sửa số thùng
    else Đủ tồn thực tế khả dụng cho mọi dòng
        INV->>DB_I: INSERT reservations ('ACTIVE') + reservation_lines; UPDATE stock SET reserved = reserved + boxes; COMMIT
        INV-->>SH: 200 ReservationResponse (ACTIVE)
        SH->>DB_S: UPDATE assignments SET expires_at = now + 30s
        SH-->>GW: 201 AssignmentOut (PENDING, expires_at)
        GW-->>FE: 201 Created
        FE-->>QL: Mở hộp thoại xác nhận đếm ngược 30 giây

        alt Nhánh 1 - Quản lý bấm Đồng ý trong 30 giây
            QL->>FE: Bấm Đồng ý
            FE->>GW: POST /api/shipment/assignments/{id}/confirm
            GW->>SH: POST /assignments/{id}/confirm
            SH->>DB_S: UPDATE assignments SET decision='CONFIRMED', decided_by=user.id, approval_type='MANUAL' WHERE id=? AND status='PENDING' AND decision IS NULL AND expires_at > now
            SH->>INV: POST /internal/reservations/{id}/commit
            INV->>DB_I: BEGIN IMMEDIATE: UPDATE stock SET reserved = reserved - boxes, allocated = allocated + boxes; UPDATE reservations SET status='COMMITTED'; COMMIT
            INV-->>SH: 200 COMMITTED
            SH->>DB_S: BEGIN IMMEDIATE: UPDATE assignments SET status='CONFIRMED'; INSERT trips (direction='OUT'); UPDATE vehicles SET status='WAITING_LOAD'; COMMIT
            SH-->>GW: 200 CONFIRMED
            GW-->>FE: 200 OK (Xe chuyển sang Chờ tải hàng)
        else Nhánh 2 - Quản lý bấm Từ chối trong 30 giây
            QL->>FE: Bấm Từ chối
            FE->>GW: POST /api/shipment/assignments/{id}/reject
            GW->>SH: POST /assignments/{id}/reject
            SH->>DB_S: UPDATE assignments SET decision='REJECTED' WHERE id=? AND status='PENDING' AND decision IS NULL AND expires_at > now
            SH->>INV: POST /internal/reservations/{id}/release
            INV->>DB_I: BEGIN IMMEDIATE: UPDATE stock SET reserved = reserved - boxes; UPDATE reservations SET status='RELEASED'; COMMIT
            INV-->>SH: 200 RELEASED
            SH->>DB_S: UPDATE assignments SET status='REJECTED' (mở khóa xe IDLE)
            SH-->>GW: 200 REJECTED
            GW-->>FE: 200 OK (Quay lại trang gán, giữ nguyên dữ liệu để sửa)
        else Nhánh 3 - Quá 30 giây Quản lý không phản hồi
            SH->>DB_S: AssignmentExpiryWorker quét: UPDATE assignments SET decision='REJECTED', decided_by=NULL WHERE status='PENDING' AND decision IS NULL AND expires_at <= now
            SH->>INV: POST /internal/reservations/{id}/release
            INV->>DB_I: Giảm reserved, chuyển reservation sang RELEASED
            INV-->>SH: 200 RELEASED
            SH->>DB_S: UPDATE assignments SET status='REJECTED' (mở khóa xe IDLE)
        end
    end
```

---

## 4. SD-04: NV Có Thẩm Quyền Gán Hàng (2 Phút) — Tranh Chấp Đồng Thời & Tự Duyệt

Mô tả luồng `AUTHORIZED_STAFF` tạo lần gán (hạn 120 giây), cách SQLite giải quyết **tranh chấp đồng thời (Race Condition)** khi Quản lý bấm Duyệt đúng lúc Nhân viên bấm Rút (chỉ 1 bên thắng, bên đến sau nhận `409`), và quy tắc quá 2 phút tự động chuyển sang `AUTO_APPROVED` (quy trách nhiệm về nhân viên tạo).

```mermaid
sequenceDiagram
    autonumber
    actor NV as NV có thẩm quyền (AUTHORIZED_STAFF)
    actor QL as Quản lý kho (MANAGER)
    participant GW as API Gateway (:8000)
    participant SH as Shipment Service (:8003)
    participant DB_S as shipment.db
    participant INV as Inventory Service (:8002)

    NV->>GW: POST /api/shipment/assignments (xe trống, đích, dòng hàng)
    GW->>SH: POST /assignments
    SH->>DB_S: Khóa xe, tạo assignment PENDING (creator_role='AUTHORIZED_STAFF')
    SH->>INV: POST /internal/reservations (giữ chỗ trọn gói ACTIVE)
    INV-->>SH: 200 ACTIVE
    SH->>DB_S: Đặt đồng hồ expires_at = now + 120s (2 phút)
    SH-->>GW: 201 PENDING (hiện trong Hộp thư duyệt của Quản lý)
    GW-->>NV: 201 Created (bắt đầu đếm ngược 2 phút)

    alt Kịch bản 1 - Quản lý bấm Duyệt và Nhân viên bấm Rút CÙNG LÚC
        par Quản lý duyệt
            QL->>GW: POST /api/shipment/assignments/{id}/confirm
            GW->>SH: POST /assignments/{id}/confirm
        and Nhân viên rút lại
            NV->>GW: POST /api/shipment/assignments/{id}/withdraw
            GW->>SH: POST /assignments/{id}/withdraw
        end
        SH->>DB_S: BEGIN IMMEDIATE: UPDATE assignments SET decision='CONFIRMED', decided_by=QL WHERE id=? AND status='PENDING' AND decision IS NULL AND expires_at > now
        DB_S-->>SH: rowcount = 1 (Quản lý giành quyền thành công)
        SH->>DB_S: BEGIN IMMEDIATE: UPDATE assignments SET decision='WITHDRAWN' WHERE id=? AND status='PENDING' AND decision IS NULL AND expires_at > now
        DB_S-->>SH: rowcount = 0 (Đã có quyết định trước đó -> Thua cuộc)
        SH-->>GW: 409 Conflict (ASSIGNMENT_ALREADY_DECIDED cho Nhân viên)
        GW-->>NV: 409 Conflict
        SH->>INV: POST /internal/reservations/{id}/commit
        INV-->>SH: 200 COMMITTED
        SH->>DB_S: UPDATE status='CONFIRMED', responsible_user=QL; tạo lượt OUT; xe sang WAITING_LOAD
        SH-->>GW: 200 CONFIRMED (cho Quản lý)
        GW-->>QL: 200 OK
    else Kịch bản 2 - Quá 2 phút Quản lý không phản hồi
        SH->>SH: AssignmentExpiryWorker quét định kỳ
        SH->>DB_S: UPDATE assignments SET decision='AUTO_APPROVED', decided_by=NULL WHERE id=? AND status='PENDING' AND decision IS NULL AND expires_at <= now
        SH->>INV: POST /internal/reservations/{id}/commit
        INV-->>SH: 200 COMMITTED (reserved -> allocated)
        SH->>DB_S: UPDATE assignments SET status='AUTO_APPROVED', decided_by=NULL, approval_type='TIMEOUT', responsible_user=created_by; tạo lượt OUT; xe sang WAITING_LOAD
    end
```

---

## 5. SD-05: Vòng Đời Yêu Cầu Xử Lý Hàng Hóa — Treo 4 Giờ, Tự Động Từ Chối & Duyệt Điều Chỉnh Tồn

Mô tả Nghiệp vụ 4 tại `Request Service`: Nhân viên tạo yêu cầu (`PENDING`), Quản lý chuyển sang `SUSPENDED` (hạn 4 giờ), `APScheduler` tự động từ chối khi quá 4 giờ, hoặc Quản lý Chấp thuận kèm chỉ dẫn và gọi sang `Inventory Service` trừ tồn hỏng hóc / gắn cờ cảnh báo.

```mermaid
sequenceDiagram
    autonumber
    actor NV as Nhân viên kho (STAFF)
    actor QL as Quản lý kho (MANAGER)
    participant GW as API Gateway (:8000)
    participant REQ as Request Service (:8004)
    participant DB_R as request.db
    participant INV as Inventory Service (:8002)
    participant DB_I as inventory.db

    NV->>GW: POST /api/requests {item_id, type: "DAMAGED", boxes: 2, content}
    GW->>REQ: POST /requests (X-User-Name: staff, X-User-Role: STAFF)
    REQ->>DB_R: BEGIN IMMEDIATE: INSERT requests (status='PENDING', effect_status='NONE'); INSERT request_history (NULL -> 'PENDING'); COMMIT
    REQ-->>GW: 200 RequestResponse (PENDING)
    GW-->>NV: 200 OK

    QL->>GW: POST /api/requests/{id}/suspend {note: "Chờ kiểm định"}
    GW->>REQ: POST /requests/{id}/suspend (X-User-Role: MANAGER)
    REQ->>DB_R: BEGIN IMMEDIATE: UPDATE requests SET status='SUSPENDED', suspend_deadline = datetime('now', '+14400 seconds') WHERE id=? AND status='PENDING'; INSERT request_history ('PENDING' -> 'SUSPENDED'); COMMIT
    REQ-->>GW: 200 RequestResponse (SUSPENDED, suspend_deadline)
    GW-->>QL: 200 OK (Frontend chạy đồng hồ đếm ngược 4 giờ)

    alt Nhánh A - Quản lý Chấp thuận trước khi hết 4 giờ (bắt buộc có response_note)
        QL->>GW: POST /api/requests/{id}/approve {response_note: "Tiêu hủy 2 thùng vỡ"}
        GW->>REQ: POST /requests/{id}/approve
        REQ->>DB_R: BEGIN IMMEDIATE; kiểm tra status thuộc ('PENDING', 'SUSPENDED')
        REQ->>INV: POST /internal/adjustments {request_id, item_id, action: "DAMAGE_WRITE_OFF", boxes: 2} (X-Internal-Key)
        INV->>DB_I: BEGIN IMMEDIATE: UPDATE stock SET on_hand = max(0, on_hand - 2); INSERT stock_movements ('DAMAGE_WRITE_OFF', ref_type='REQUEST'); COMMIT
        INV-->>REQ: 200 OK
        REQ->>DB_R: UPDATE requests SET status='APPROVED', decided_by=QL, effect_status='APPLIED'; INSERT request_history ('SUSPENDED' -> 'APPROVED'); COMMIT
        REQ-->>GW: 200 APPROVED (effect_status='APPLIED')
        GW-->>QL: 200 OK
    else Nhánh B - Vượt quá 4 giờ không có phản hồi mới
        REQ->>REQ: APScheduler (scan_expired_requests_job mỗi 5s)
        REQ->>DB_R: BEGIN IMMEDIATE: SELECT các bản ghi status='SUSPENDED' AND suspend_deadline <= datetime('now')
        REQ->>DB_R: UPDATE requests SET status='REJECTED', response_note='No handling direction from management', decided_by='SYSTEM', auto_decided=1; INSERT request_history ('SUSPENDED' -> 'REJECTED')
        REQ->>DB_R: COMMIT (tăng metric requests_auto_rejected_total)
    end
```

---

## 6. SD-06: Chịu Lỗi Liên Service — Cooldown Ngắt Mạch, Rollback & Tự Động Thử Lại Bù

Mô tả 3 cơ chế chịu lỗi thực tế trong hệ thống khi một service phụ thuộc (`Inventory Service`) bị dừng đột ngột:
1. **Tại Gateway:** Đánh dấu `UnreachableUpstreams` trong `10 giây` để trả `502` ngay lập tức, không làm nghẽn DNS threadpool của các service khỏe mạnh khác.
2. **Tại Request Service:** Rollback giao dịch duyệt yêu cầu và trả `502 / 504`, đảm bảo yêu cầu không bị đánh dấu hoàn tất sai lệch.
3. **Tại Shipment Service:** Giữ nguyên `status = 'PENDING'` (đã ghi `decision = 'CONFIRMED'`), sau đó `DecisionRetryWorker` tự động gọi lại `commit` (idempotent) cho đến khi Inventory sống lại.

```mermaid
sequenceDiagram
    autonumber
    actor QL as Quản lý kho (MANAGER)
    participant FE as Frontend
    participant GW as API Gateway (:8000)
    participant REQ as Request Service (:8004)
    participant SH as Shipment Service (:8003)
    participant DB_S as shipment.db
    participant INV as Inventory Service (:8002 - ĐANG DỪNG)

    rect rgb(254, 242, 242)
        Note over QL, INV: Tình huống 1 - Gọi trực tiếp tới Service đang dừng qua Gateway (Fast-fail Cooldown)
        FE->>GW: GET /api/inventory/stock (Lần gọi đầu tiên)
        GW->>INV: Kết nối TCP (CONNECT_TIMEOUT_SEC = 2s)
        INV--xGW: ConnectTimeout sau 2 giây
        GW->>GW: Đánh dấu inventory vào UnreachableUpstreams trong 10 giây (tăng inter_service_errors_total)
        GW-->>FE: 502 UPSTREAM_ERROR (sau 2s)
        FE->>GW: GET /api/inventory/stock (Các lần gọi tiếp theo trong 10s)
        GW-->>FE: 502 UPSTREAM_ERROR ngay lập tức (< 5ms, không tốn kết nối DNS)
    end

    rect rgb(255, 247, 237)
        Note over QL, INV: Tình huống 2 - Quản lý duyệt Yêu cầu xử lý khi Inventory đang tắt
        QL->>GW: POST /api/requests/{id}/approve {response_note: "Xuất hủy"}
        GW->>REQ: POST /requests/{id}/approve
        REQ->>INV: POST /internal/adjustments
        INV--xREQ: httpx.RequestError (Không kết nối được)
        REQ->>REQ: ROLLBACK transaction (tăng inter_service_errors_total{target="inventory"})
        REQ-->>GW: 504 INVENTORY_SERVICE_UNREACHABLE (Yêu cầu giữ nguyên PENDING/SUSPENDED)
        GW-->>QL: 504 Gateway Timeout (Báo lỗi rõ, yêu cầu chưa hoàn tất)
    end

    rect rgb(240, 249, 255)
        Note over QL, INV: Tình huống 3 - Quản lý xác nhận Lần gán khi Inventory tắt & Tự hồi phục
        QL->>GW: POST /api/shipment/assignments/{id}/confirm
        GW->>SH: POST /assignments/{id}/confirm
        SH->>DB_S: UPDATE decision='CONFIRMED' (giữ quyền quyết định, nhưng status vẫn là PENDING)
        SH->>INV: POST /internal/reservations/{id}/commit (thử 1 lần + retry 1 lần)
        INV--xSH: ConnectError / Timeout
        SH-->>GW: 502 / 504 (Xe vẫn khóa, hàng vẫn ở reserved, người khác bấm rút nhận 409)
        GW-->>QL: 502 / 504
        Note over SH, INV: Khi Inventory Service khởi động trở lại...
        loop Quét định kỳ bởi DecisionRetryWorker
            SH->>DB_S: Tìm các bản ghi status='PENDING' AND decision IS NOT NULL
            SH->>INV: POST /internal/reservations/{id}/commit (Idempotent theo assignment_id)
            INV-->>SH: 200 COMMITTED
            SH->>DB_S: UPDATE status='CONFIRMED'; INSERT lượt đi OUT; chuyển xe sang WAITING_LOAD
        end
    end
```
