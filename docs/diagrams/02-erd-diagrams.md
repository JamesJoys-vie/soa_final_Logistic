# Bộ Sơ Đồ Thực Thể Liên Kết (ERD) — Toàn Hệ Thống & Từng Service

Tài liệu này mô tả chi tiết cấu trúc Cơ sở dữ liệu của toàn bộ dự án, đối chiếu trực tiếp với 4 tệp `init.sql` trong `backend/services/{auth,inventory,shipment,request}/init.sql`.

> [!IMPORTANT]
> **Nguyên tắc Database-per-Service:**
> - Toàn hệ thống gồm **4 file SQLite riêng biệt** (`auth.db`, `inventory.db`, `shipment.db`, `request.db` — đặt trên `tmpfs /data` trong Docker), tổng cộng **15 bảng**. API Gateway không có CSDL.
> - **Đường nét liền (`||--o{`)**: Ràng buộc khóa ngoại vật lý (`FOREIGN KEY`) bên trong cùng một file SQLite.
> - **Đường nét đứt (`||..o{`)**: Liên kết logic bằng ID chéo giữa hai service khác nhau (tuyệt đối không có khóa ngoại liên CSDL; dữ liệu chi tiết được ghép hoặc đồng bộ qua REST API).

---

## 1. Sơ đồ ERD-01: Tổng Thể 4 CSDL (15 Bảng & Tham Chiếu ID Liên Service)

```mermaid
erDiagram
    %% ==================== 1. AUTH.DB (1 BANG) ====================
    USERS {
        int id PK "Ma nguoi dung (sub trong JWT)"
        string username UK "Ten dang nhap duy nhat"
        string password_hash "Bam bcrypt, khong tra ra API"
        string full_name "Ho ten hien thi"
        string role "CHECK: MANAGER, STAFF, AUTHORIZED_STAFF"
        string created_at "Thoi diem tao UTC"
    }

    %% ==================== 2. INVENTORY.DB (6 BANG) ====================
    ITEMS {
        int id PK "AUTOINCREMENT"
        string sku UK "Ma SKU duy nhat"
        string name "Ten mat hang bao hanh"
        string category "Danh muc hang hoa"
        string unit "Don vi tinh (box / thung)"
    }

    STOCK {
        int item_id PK,FK "FK -> items.id (ON DELETE CASCADE)"
        int on_hand "Ton thuc te trong kho"
        int incoming "Hang tren xe den chua tha"
        int allocated "Hang da gan xe di chua roi kho"
        int reserved "Hang dang giu cho tam thoi"
    }

    RESERVATIONS {
        int id PK "AUTOINCREMENT"
        string assignment_id UK "Khoa idempotent tham chieu assignments.id"
        string status "CHECK: ACTIVE, COMMITTED, RELEASED"
        string created_at "Thoi diem giu cho"
    }

    RESERVATION_LINES {
        int reservation_id PK,FK "FK -> reservations.id"
        int item_id PK,FK "FK -> items.id"
        int boxes "CHECK: boxes > 0"
    }

    STOCK_MOVEMENTS {
        int id PK "AUTOINCREMENT"
        int item_id FK "FK -> items.id"
        string type "CHECK: RECEIPT, DEPARTURE, DAMAGE_WRITE_OFF, ADJUSTMENT"
        int boxes "So thung bien dong"
        string ref_type "TRIP, ASSIGNMENT, REQUEST"
        string ref_id "ID doi tuong tham chieu"
        string created_at "Thoi diem ghi nhan"
    }

    ITEM_FLAGS {
        int id PK "AUTOINCREMENT"
        int item_id FK "FK -> items.id"
        string flag "SLOW_MOVING, NO_OUTBOUND, DAMAGED, OTHER"
        int boxes "So thung bi gan co tu yeu cau"
        int request_id "Tham chieu logic -> requests.id"
        string created_at "Thoi diem gan co"
    }

    %% ==================== 3. SHIPMENT.DB (6 BANG) ====================
    VEHICLES {
        int id PK "Ma xe"
        string plate UK "Bien so xe duy nhat"
        string driver_name "Ten tai xe"
        string status "CHECK 7 trang thai: ARRIVING..DEPARTED"
    }

    VEHICLE_STATUS_HISTORY {
        int id PK "Ma lich su"
        int vehicle_id FK "FK -> vehicles.id"
        string from_status "Trang thai cu"
        string to_status "Trang thai moi"
        string changed_by "Tham chieu logic -> users.id (NULL = he thong)"
        string changed_at "Thoi diem chuyen"
    }

    ASSIGNMENTS {
        int id PK "AUTOINCREMENT (khoa idempotent)"
        int vehicle_id FK "FK -> vehicles.id (Partial UQ khi PENDING)"
        string destination "Vi tri dich"
        string created_by "Tham chieu logic -> users.id"
        string creator_role "CHECK: MANAGER, AUTHORIZED_STAFF"
        string status "CHECK: PENDING, CONFIRMED, REJECTED, WITHDRAWN, AUTO_APPROVED"
        string expires_at "Dong ho han duy nhat (30s / 120s)"
        string decision "CHECK: CONFIRMED, REJECTED, WITHDRAWN, AUTO_APPROVED, CANCELLED"
        string decided_by "Tham chieu logic -> users.id (NULL = timeout)"
        string decided_at "Thoi diem ra quyet dinh"
        string approval_type "CHECK: MANUAL, TIMEOUT"
        string responsible_user "Nguoi chiu trach nhiem"
        string created_at "Thoi diem tao"
    }

    ASSIGNMENT_LINES {
        int assignment_id PK,FK "FK -> assignments.id (ON DELETE CASCADE)"
        int item_id PK "Tham chieu logic -> items.id"
        int boxes "CHECK: boxes > 0"
    }

    TRIPS {
        int id PK "AUTOINCREMENT (khoa idempotent)"
        int vehicle_id FK "FK -> vehicles.id"
        string direction "CHECK: IN, OUT"
        string destination "Vi tri dich (NULL neu IN)"
        int assignment_id UK,FK "FK -> assignments.id (NULL neu IN)"
        string created_at "Thoi diem mo luot"
        string closed_at "NULL = chua tha xong / chua roi kho"
    }

    TRIP_LINES {
        int trip_id PK,FK "FK -> trips.id"
        int item_id PK "Tham chieu logic -> items.id"
        int boxes "CHECK: boxes > 0"
    }

    %% ==================== 4. REQUEST.DB (2 BANG) ====================
    REQUESTS {
        int id PK "AUTOINCREMENT"
        int item_id "Tham chieu logic -> items.id"
        string type "CHECK: DAMAGED, SLOW_MOVING, NO_OUTBOUND, OTHER"
        string content "Noi dung van de"
        int boxes "So thung lien quan"
        string status "CHECK: PENDING, SUSPENDED, APPROVED, REJECTED"
        string created_by "Tham chieu logic -> users.username"
        string response_note "Chi dan hoac ly do phan hoi"
        string decided_by "users.username hoac SYSTEM"
        string decided_at "Thoi diem quyet dinh"
        string suspend_deadline "Han treo 4 gio"
        int auto_decided "0 = thu cong, 1 = tu dong"
        string effect_status "CHECK: NONE, APPLIED, FAILED, NOT_REQUIRED"
        string created_at "Thoi diem tao"
    }

    REQUEST_HISTORY {
        int id PK "AUTOINCREMENT"
        int request_id FK "FK -> requests.id (ON DELETE CASCADE)"
        string from_status "Trang thai truoc (NULL khi moi tao)"
        string to_status "Trang thai moi"
        string changed_by "users.username hoac SYSTEM"
        string note "Ghi chu kem theo"
        string changed_at "Thoi diem ghi log"
    }

    %% ==================== QUAN HE NOI BO TRONG TUNG CSDL (NET LIEN) ====================
    ITEMS ||--o| STOCK : "1-1 ton kho"
    ITEMS ||--o{ RESERVATION_LINES : "chi tiet giu cho"
    RESERVATIONS ||--|{ RESERVATION_LINES : "gom cac dong"
    ITEMS ||--o{ STOCK_MOVEMENTS : "lich su nhap xuat"
    ITEMS ||--o{ ITEM_FLAGS : "gan co canh bao"

    VEHICLES ||--o{ VEHICLE_STATUS_HISTORY : "lich su trang thai"
    VEHICLES ||--o{ ASSIGNMENTS : "duoc gan hang"
    VEHICLES ||--o{ TRIPS : "thuc hien luot xe"
    ASSIGNMENTS ||--|{ ASSIGNMENT_LINES : "gom cac dong gan"
    ASSIGNMENTS |o--o| TRIPS : "sinh ra luot di OUT"
    TRIPS ||--|{ TRIP_LINES : "gom cac dong hang"

    REQUESTS ||--|{ REQUEST_HISTORY : "luu vet trang thai"

    %% ==================== THAM CHIEU ID CHEO GIUA CAC SERVICE (NET DUT) ====================
    ITEMS ||..o{ ASSIGNMENT_LINES : "ID: item_id"
    ITEMS ||..o{ TRIP_LINES : "ID: item_id"
    ITEMS ||..o{ REQUESTS : "ID: item_id"
    ASSIGNMENTS ||..o| RESERVATIONS : "ID: assignment_id (TEXT)"
    REQUESTS |o..o{ ITEM_FLAGS : "ID: request_id"
    TRIPS |o..o{ STOCK_MOVEMENTS : "ref_type=TRIP, ref_id"
    REQUESTS |o..o{ STOCK_MOVEMENTS : "ref_type=REQUEST, ref_id"
    USERS ||..o{ ASSIGNMENTS : "ID: users.id (sub)"
    USERS |o..o{ VEHICLE_STATUS_HISTORY : "ID: users.id (sub)"
    USERS ||..o{ REQUESTS : "ID: users.username"
    USERS ||..o{ REQUEST_HISTORY : "ID: users.username"
```

### Bảng tổng hợp các liên kết tham chiếu ID chéo (Cross-Service References)

| Service nguồn & Cột lưu trữ | Trỏ logic tới Service đích | Kiểu ánh xạ & Cơ chế đồng bộ |
| :--- | :--- | :--- |
| `shipment.assignment_lines.item_id`, `shipment.trip_lines.item_id` | `inventory.items.id` | Lưu `INTEGER`; Frontend ghép tên/SKU mặt hàng từ `GET /api/inventory/items`. |
| `request.requests.item_id` | `inventory.items.id` | Lưu `INTEGER`; khi duyệt gửi `item_id` sang `POST /internal/adjustments`. |
| `inventory.reservations.assignment_id` | `shipment.assignments.id` | Lưu dạng `TEXT` (`UNIQUE`); đóng vai trò khóa **Idempotency** khi giữ/chốt/nhả chỗ. |
| `inventory.item_flags.request_id` | `request.requests.id` | Lưu `INTEGER`; gắn khi yêu cầu `SLOW_MOVING` / `NO_OUTBOUND` / `OTHER` được duyệt. |
| `inventory.stock_movements.(ref_type, ref_id)` | `shipment.trips.id` hoặc `request.requests.id` | Đa hình: `ref_type = 'TRIP'` (nhập/xuất xe) hoặc `ref_type = 'REQUEST'` (trừ hàng hỏng). |
| `shipment.assignments.(created_by, decided_by, responsible_user)`, `vehicle_status_history.changed_by` | `auth.users.id` | Lấy từ claim `sub` trong JWT (dạng chuỗi số `"1"`, `"2"`). |
| `request.requests.(created_by, decided_by)`, `request_history.changed_by` | `auth.users.username` | Lấy từ header `X-User-Name` do API Gateway trích xuất từ JWT (hoặc `'SYSTEM'` khi hết hạn). |

---

## 2. Sơ đồ ERD Chi Tiết Cho Từng Service

### 2.1. ERD-02: Auth Service (`auth.db` — 1 bảng)

*Lưu ý: API Gateway (`:8000`) là stateless reverse proxy nên không có CSDL.*

```mermaid
erDiagram
    USERS {
        int id PK "Ma nguoi dung (1: manager, 2: authorized_staff, 3: staff)"
        string username UK "NOT NULL, UNIQUE"
        string password_hash "NOT NULL, bcrypt hash"
        string full_name "NOT NULL"
        string role "NOT NULL, CHECK IN (MANAGER, STAFF, AUTHORIZED_STAFF)"
        string created_at "NOT NULL, ISO-8601 UTC"
    }
```

---

### 2.2. ERD-03: Inventory Service (`inventory.db` — 6 bảng)

```mermaid
erDiagram
    ITEMS ||--o| STOCK : "1-1"
    ITEMS ||--o{ RESERVATION_LINES : "1-N"
    RESERVATIONS ||--|{ RESERVATION_LINES : "1-N"
    ITEMS ||--o{ STOCK_MOVEMENTS : "1-N"
    ITEMS ||--o{ ITEM_FLAGS : "1-N"

    ITEMS {
        int id PK "AUTOINCREMENT"
        string sku UK "Ma SKU duy nhat (VD: ELEC-TV-001)"
        string name "Ten hang hoa bao hanh"
        string category "Electronics, Home appliances, Clothing, Stationery, Furniture"
        string unit "Mac dinh: box"
    }

    STOCK {
        int item_id PK,FK "ON DELETE CASCADE"
        int on_hand "Ton thuc te (>= 0)"
        int incoming "Xe luot den chua tha xong"
        int allocated "Da chot gan cho xe di chua roi kho"
        int reserved "Dang tam giu cho lan gan PENDING"
    }

    RESERVATIONS {
        int id PK "AUTOINCREMENT"
        string assignment_id UK "Khoa chong trung lap theo lan gan"
        string status "ACTIVE | COMMITTED | RELEASED"
        string created_at "datetime('now')"
    }

    RESERVATION_LINES {
        int reservation_id PK,FK "ON DELETE CASCADE"
        int item_id PK,FK "Khoa chinh phuc hop, sap xep tang dan khi khoa"
        int boxes "CHECK (boxes > 0)"
    }

    STOCK_MOVEMENTS {
        int id PK "AUTOINCREMENT (idx_stock_movements_item)"
        int item_id FK "Mat hang bien dong"
        string type "RECEIPT | DEPARTURE | DAMAGE_WRITE_OFF | ADJUSTMENT"
        int boxes "So thung thay doi"
        string ref_type "TRIP | ASSIGNMENT | REQUEST"
        string ref_id "Ma luot xe hoac ma yeu cau"
        string created_at "datetime('now')"
    }

    ITEM_FLAGS {
        int id PK "AUTOINCREMENT (idx_item_flags_item)"
        int item_id FK "Mat hang bi gan co"
        string flag "SLOW_MOVING | NO_OUTBOUND | DAMAGED | OTHER"
        int boxes "So thung bi gan co (DEFAULT 0)"
        int request_id "ID yeu cau xu ly ben Request Service"
        string created_at "datetime('now')"
    }
```

**Ràng buộc quan trọng trong `inventory.db`:**
- Chế độ `PRAGMA journal_mode = WAL` và `PRAGMA busy_timeout = 5000`.
- Mọi giao dịch giữ chỗ chạy trong `BEGIN IMMEDIATE` và duyệt theo thứ tự `item_id ASC` để triệt tiêu deadlock.
- Công thức tính động khi truy vấn:
  - `projected_stock = on_hand + incoming - allocated`
  - `available_stock = on_hand - allocated - reserved`

---

### 2.3. ERD-04: Shipment Service (`shipment.db` — 6 bảng)

```mermaid
erDiagram
    VEHICLES ||--o{ VEHICLE_STATUS_HISTORY : "ghi vet"
    VEHICLES ||--o{ ASSIGNMENTS : "duoc gan"
    VEHICLES ||--o{ TRIPS : "chay luot"
    ASSIGNMENTS ||--|{ ASSIGNMENT_LINES : "chi tiet gan"
    ASSIGNMENTS |o--o| TRIPS : "tao luot xuat"
    TRIPS ||--|{ TRIP_LINES : "chi tiet luot"

    VEHICLES {
        int id PK "Ma xe (1..12 trong seed)"
        string plate UK "Bien so xe duy nhat"
        string driver_name "Ho ten tai xe"
        string status "ARRIVING | WAITING_UNLOAD | UNLOADING | IDLE | WAITING_LOAD | LOADING | DEPARTED"
    }

    VEHICLE_STATUS_HISTORY {
        int id PK "Ma ban ghi lich su"
        int vehicle_id FK "Xe thay doi trang thai"
        string from_status "Trang thai truoc"
        string to_status "Trang thai sau"
        string changed_by "users.id hoac NULL (he thong)"
        string changed_at "ISO-8601 UTC"
    }

    ASSIGNMENTS {
        int id PK "AUTOINCREMENT (khong tai su dung ID)"
        int vehicle_id FK "Partial UNIQUE INDEX khi status = PENDING"
        string destination "Phuong/Quan dich"
        string created_by "users.id nguoi tao"
        string creator_role "MANAGER | AUTHORIZED_STAFF"
        string status "PENDING | CONFIRMED | REJECTED | WITHDRAWN | AUTO_APPROVED"
        string expires_at "Han 30s hoac 120s (NULL khi chua giu cho xong)"
        string decision "CONFIRMED | REJECTED | WITHDRAWN | AUTO_APPROVED | CANCELLED"
        string decided_by "users.id hoac NULL neu TIMEOUT"
        string decided_at "Thoi diem chiem quyen quyet dinh"
        string approval_type "MANUAL | TIMEOUT"
        string responsible_user "Nguoi chiu trach nhiem cuoi cung"
        string created_at "ISO-8601 UTC"
    }

    ASSIGNMENT_LINES {
        int assignment_id PK,FK "ON DELETE CASCADE"
        int item_id PK "ID mat hang ben Inventory"
        int boxes "CHECK (boxes > 0)"
    }

    TRIPS {
        int id PK "AUTOINCREMENT"
        int vehicle_id FK "Xe thuc hien luot"
        string direction "IN | OUT"
        string destination "Chi co khi direction = OUT"
        int assignment_id UK,FK "Chi co khi direction = OUT"
        string created_at "Thoi diem bat dau luot"
        string closed_at "NULL khi chua tha xong / chua roi kho"
    }

    TRIP_LINES {
        int trip_id PK,FK "Ma luot xe"
        int item_id PK "ID mat hang ben Inventory"
        int boxes "CHECK (boxes > 0)"
    }
```

**Ràng buộc quan trọng trong `shipment.db`:**
- **Khóa xe bằng Partial Unique Index:** `CREATE UNIQUE INDEX ux_assignments_one_pending_per_vehicle ON assignments(vehicle_id) WHERE status = 'PENDING'` đảm bảo ở mức CSDL mỗi xe trống chỉ có tối đa 1 lần gán đang chờ xác nhận/duyệt.
- **Tách 2 pha quyết định (`decision` vs `status`):** Cột `decision` ghi nhận ngay bên giành chiến thắng trong tranh chấp (`claim_by_user` / `claim_on_timeout`), còn `status` chỉ chuyển khỏi `PENDING` **sau khi** Inventory `commit` hoặc `release` thành công.

---

### 2.4. ERD-05: Request Service (`request.db` — 2 bảng)

```mermaid
erDiagram
    REQUESTS ||--|{ REQUEST_HISTORY : "1-N (ON DELETE CASCADE)"

    REQUESTS {
        int id PK "AUTOINCREMENT"
        int item_id "ID mat hang ben Inventory"
        string type "DAMAGED | SLOW_MOVING | NO_OUTBOUND | OTHER"
        string content "Mo ta ngan gon van de"
        int boxes "So thung lien quan (DEFAULT 0)"
        string status "PENDING | SUSPENDED | APPROVED | REJECTED"
        string created_by "username nguoi tao (idx_requests_created_by)"
        string response_note "Chi dan xu ly hoac ly do tu choi"
        string decided_by "username Quan ly hoac SYSTEM"
        string decided_at "datetime('now')"
        string suspend_deadline "now + REQUEST_SUSPEND_TTL_SEC (4 gio)"
        int auto_decided "0: Quan ly quyet dinh | 1: Qua han Treo 4h"
        string effect_status "NONE | APPLIED | FAILED | NOT_REQUIRED"
        string created_at "datetime('now')"
    }

    REQUEST_HISTORY {
        int id PK "AUTOINCREMENT (idx_request_history_req)"
        int request_id FK "ON DELETE CASCADE"
        string from_status "Trang thai cu (NULL khi khoi tao)"
        string to_status "PENDING | SUSPENDED | APPROVED | REJECTED"
        string changed_by "username hoac SYSTEM"
        string note "Ghi chu chi tiet tai buoc chuyen"
        string changed_at "datetime('now')"
    }
```
