# Bộ Sơ Đồ Use Case Toàn Hệ Thống & Từng Service

Tài liệu này mô tả đầy đủ các **Tác nhân (Actors)** và **Sơ đồ Use Case riêng biệt cho từng Service** trong hệ thống Logistics kho cấp quận/phường, bám sát 100% mã nguồn thực tế trong `backend/` (`gateway`, `auth`, `inventory`, `shipment`, `request`) và đặc tả đề bài.

> [!IMPORTANT]
> **Nguyên tắc phân rã Use Case theo Microservices:**
> Hệ thống có **5 FastAPI services** (gồm **1 API Gateway** và **4 Business Microservices**: `Auth`, `Inventory`, `Shipment`, `Request`). Tài liệu này cung cấp **1 sơ đồ Use Case tổng thể** và **5 sơ đồ Use Case riêng cho từng service**, thể hiện đầy đủ cả **Tác nhân con người (Human Actors)**, **Tác nhân thời gian / tiến trình nền (Time / Worker Actors)** và **Tác nhân dịch vụ liên kết (Secondary / Upstream Service Actors)**.

---

## 1. Danh mục đầy đủ các Tác nhân (Actors)

| Phân loại | Tên Tác nhân (Actor) | Vai trò / Định danh trong code | Mô tả trách nhiệm & Quyền hạn thực tế |
| :--- | :--- | :--- | :--- |
| **Con người (Chính)** | **Khách chưa đăng nhập (Guest)** | `PUBLIC` (chưa có JWT) | Truy cập giao diện web (`GET /*`) và gửi thông tin đăng nhập (`POST /api/auth/login`). |
| **Con người (Chính)** | **Nhân viên kho (Warehouse Staff)** | `role = "STAFF"` (`staff`) | Xem danh mục hàng, tồn kho thực tế / dự đoán / khả dụng, biến động kho & cờ cảnh báo; tạo yêu cầu xử lý hàng hóa và theo dõi yêu cầu của chính mình. Bị chặn `403` với mọi API của Shipment. |
| **Con người (Chính)** | **Nhân viên có thẩm quyền (Authorized Staff)** | `role = "AUTHORIZED_STAFF"` (`authorized_staff`) | Kế thừa toàn bộ quyền của `STAFF`; được thêm quyền tại Shipment: xem trạng thái xe, chuyển trạng thái xe hợp lệ, tạo lần gán hàng cho xe trống (chờ Quản lý duyệt trong **2 phút**), xem và rút lần gán của chính mình khi đang `PENDING`. |
| **Con người (Chính)** | **Quản lý kho (Warehouse Manager)** | `role = "MANAGER"` (`manager`) | Có quyền cao nhất: xem danh sách người dùng (`/api/users`); xem mọi lượt xe đến/đi (`/trips`); xem & cập nhật trạng thái xe; gán hàng cho xe trống (xác nhận trong **30 giây**); duyệt hoặc từ chối lần gán của NV có thẩm quyền; xem tất cả yêu cầu xử lý và thực hiện Treo (**4 giờ**) / Chấp thuận / Từ chối. |
| **Hệ thống / Thời gian** | **Bộ định thời & Workers (Time / Scheduler)** | `AssignmentExpiryWorker`, `DecisionRetryWorker`, `APScheduler` | Tiến trình nền tự động quét các bản ghi hết hạn: lần gán quá 30 giây (`REJECTED`), lần gán quá 2 phút (`AUTO_APPROVED`), thử lại commit/release khi Inventory lỗi (`DecisionRetryWorker`), và yêu cầu Treo quá 4 giờ (`REJECTED` tự động). |
| **Hệ thống giám sát** | **Prometheus & Docker Daemon** | `prometheus :9090`, Docker `HEALTHCHECK` | Thu thập số liệu `/metrics` mỗi 5 giây trên cả 5 service và kiểm tra `/health` mỗi 10 giây để điều phối thứ tự khởi động container. |
| **Liên Service (Phụ)** | **API Gateway (`:8000`)** | `gateway` | Đóng vai trò tác nhân gọi chuyển tiếp (Reverse Proxy) tới 4 service nghiệp vụ kèm header định danh đã xác thực (`X-User-*`, `X-Request-Id`). |
| **Liên Service (Phụ)** | **Shipment Service (`:8003`)** | `shipment` (gửi `X-Internal-Key`) | Gọi REST nội bộ sang `Inventory Service` để giữ chỗ trọn gói, chốt/nhả giữ chỗ, ghi nhận nhập kho (thả hàng xong) và xuất kho (xe rời kho). |
| **Liên Service (Phụ)** | **Request Service (`:8004`)** | `request` (gửi `X-Internal-Key`) | Gọi REST nội bộ sang `Inventory Service` (`POST /internal/adjustments`) để trừ tồn hỏng hóc hoặc gắn cờ cảnh báo khi Quản lý chấp thuận yêu cầu. |
| **Liên Service (Phụ)** | **Inventory Service (`:8002`)** | `inventory` | Đóng vai trò tác nhân phụ (Secondary Actor) cung cấp dịch vụ giữ chỗ và cập nhật tồn kho nguyên tử cho `Shipment Service` và `Request Service`. |

---

## 2. Sơ đồ UC-00: Use Case Tổng Thể Toàn Hệ Thống (4 Nghiệp Vụ Cốt Lõi)

Sơ đồ dưới đây tổng hợp toàn bộ các chức năng ở góc nhìn nghiệp vụ người dùng và sự phối hợp giữa 4 phân hệ nghiệp vụ (`Auth`, `Inventory`, `Shipment`, `Request`).

```mermaid
flowchart LR
    Guest(["Khách chưa đăng nhập"])
    Staff(["Nhân viên kho (STAFF)"])
    AuthStaff(["NV có thẩm quyền (AUTHORIZED_STAFF)"])
    Manager(["Quản lý kho (MANAGER)"])
    Timer(["Thời gian / Scheduler"])

    AuthStaff ==>|"kế thừa quyền"| Staff

    subgraph SystemBoundary ["Hệ thống Quản lý Kho Cấp Quận/Phường (Microservices)"]
        subgraph AuthPkg ["1. Auth Service (:8001)"]
            UCA01(["UC-A01: Đăng nhập & nhận JWT"])
            UCA02(["UC-A02: Xem thông tin cá nhân (/auth/me)"])
            UCA03(["UC-A03: Xem danh sách người dùng (/users)"])
        end

        subgraph InvPkg ["2. Inventory Service (:8002)"]
            UCI01(["UC-I01: Xem danh mục, tồn thực tế, dự đoán & khả dụng"])
            UCI02(["UC-I02: Xem lịch sử biến động & cờ cảnh báo"])
            UCI03(["UC-I03: Giữ chỗ trọn gói / Chốt / Nhả giữ chỗ"])
            UCI04(["UC-I04: Cập nhật tồn khi xe thả hàng / rời kho"])
            UCI05(["UC-I05: Điều chỉnh trừ tồn hỏng / Gắn cờ hàng hóa"])
        end

        subgraph ShipPkg ["3. Shipment Service (:8003)"]
            UCS01(["UC-S01: Xem lượt xe đến / đi & dòng hàng"])
            UCS02(["UC-S02: Xem & cập nhật 7 trạng thái xe"])
            UCS06(["UC-S06: Gán hàng xuất kho cho xe trống"])
            UCS08(["UC-S08: Duyệt / Từ chối lần gán (Hộp thư duyệt)"])
            UCS09(["UC-S09: Theo dõi & rút lần gán trong 2 phút"])
            UCS11(["UC-S11: Xử lý lần gán quá hạn (30s / 2p)"])
        end

        subgraph ReqPkg ["4. Request Service (:8004)"]
            UCR01(["UC-R01: Tạo yêu cầu xử lý hàng hóa"])
            UCR02(["UC-R02: Xem danh sách & lịch sử yêu cầu"])
            UCR03(["UC-R03: Tạm treo yêu cầu (Hạn 4 giờ)"])
            UCR04(["UC-R04: Chấp thuận yêu cầu (kèm chỉ dẫn)"])
            UCR05(["UC-R05: Từ chối yêu cầu (kèm lý do)"])
            UCR06(["UC-R06: Tự động từ chối khi quá hạn Treo 4 giờ"])
        end
    end

    Guest --> UCA01
    Staff --> UCA02
    Staff --> UCI01
    Staff --> UCI02
    Staff --> UCR01
    Staff --> UCR02

    AuthStaff --> UCS02
    AuthStaff --> UCS06
    AuthStaff --> UCS09

    Manager --> UCA02
    Manager --> UCA03
    Manager --> UCI01
    Manager --> UCI02
    Manager --> UCS01
    Manager --> UCS02
    Manager --> UCS06
    Manager --> UCS08
    Manager --> UCR01
    Manager --> UCR02
    Manager --> UCR03
    Manager --> UCR04
    Manager --> UCR05

    Timer --> UCS11
    Timer --> UCR06

    UCS06 -.->|"<<include>>"| UCI03
    UCS08 -.->|"<<include>>"| UCI03
    UCS09 -.->|"<<include>>"| UCI03
    UCS11 -.->|"<<include>>"| UCI03
    UCI04 -.->|"<<extend>> (thả xong / rời kho)"| UCS02
    UCR04 -.->|"<<include>>"| UCI05
```

---

## 3. Sơ đồ Use Case Riêng Cho Từng Service (5 Services = 5 Sơ Đồ Chi Tiết)

### 3.1. Service 1 — API Gateway (`backend/gateway`, cổng `8000`)

**Trách nhiệm:** Cửa vào duy nhất của toàn hệ thống (Single Entry Point), phục vụ giao diện tĩnh SPA (`frontend/dist`), kiểm tra chữ ký & hạn JWT, kiểm quyền sơ bộ theo nhóm route, chống giả mạo header `X-User-*` / `X-Internal-Key`, bảo vệ các đường dẫn nội bộ (`/internal`, `/metrics`, `/health` của upstream), và ngắt mạch nhanh (Cooldown 10 giây) khi một service con bị dừng.

- **Primary Actors:** Khách chưa đăng nhập (`Guest`), Nhân viên kho (`STAFF`), Nhân viên có thẩm quyền (`AUTHORIZED_STAFF`), Quản lý kho (`MANAGER`), `Prometheus / Docker`.
- **Secondary Actors (Upstreams):** `Auth Service (:8001)`, `Inventory Service (:8002)`, `Shipment Service (:8003)`, `Request Service (:8004)`.

```mermaid
flowchart LR
    Guest(["Khách chưa đăng nhập"])
    Staff(["Nhân viên kho (STAFF)"])
    AuthStaff(["NV có thẩm quyền (AUTHORIZED_STAFF)"])
    Manager(["Quản lý kho (MANAGER)"])
    Monitor(["Prometheus / Docker"])

    AuthStaff ==>|"kế thừa"| Staff

    subgraph GatewayBoundary ["API Gateway (:8000)"]
        UCG01(["UC-G01: Tải giao diện Web SPA (GET /*)"])
        UCG02(["UC-G02: Chuyển tiếp đăng nhập công khai (POST /api/auth/login)"])
        UCG03(["UC-G03: Xác thực chữ ký & thời hạn JWT (HS256)"])
        UCG04(["UC-G04: Lọc bỏ header giả mạo & gắn X-User-*, X-Request-Id"])
        UCG05(["UC-G05: Chặn đường dẫn nhạy cảm (/internal, /metrics, /health -> 404)"])
        UCG06(["UC-G06: Chuyển tiếp nhóm route chung (/api/auth, /api/inventory, /api/requests)"])
        UCG07(["UC-G07: Kiểm quyền & chuyển tiếp nhóm Shipment (/api/shipment/*)"])
        UCG08(["UC-G08: Kiểm quyền Quản lý & chuyển tiếp (/api/users)"])
        UCG09(["UC-G09: Chịu lỗi & ngắt mạch tạm thời 10s khi Upstream sập (502 / 504)"])
        UCG10(["UC-G10: Cung cấp trạng thái /health & số liệu /metrics"])
    end

    UpAuth(["Auth Service (:8001)"])
    UpInv(["Inventory Service (:8002)"])
    UpShip(["Shipment Service (:8003)"])
    UpReq(["Request Service (:8004)"])

    Guest --> UCG01
    Guest --> UCG02

    Staff --> UCG06
    AuthStaff --> UCG07
    Manager --> UCG06
    Manager --> UCG07
    Manager --> UCG08
    Monitor --> UCG10

    UCG06 -.->|"<<include>>"| UCG03
    UCG07 -.->|"<<include>>"| UCG03
    UCG08 -.->|"<<include>>"| UCG03

    UCG03 -.->|"<<include>>"| UCG04
    UCG02 -.->|"<<include>>"| UCG05
    UCG06 -.->|"<<include>>"| UCG05
    UCG07 -.->|"<<include>>"| UCG05
    UCG08 -.->|"<<include>>"| UCG05

    UCG09 -.->|"<<extend>> (upstream lỗi / timeout)"| UCG06
    UCG09 -.->|"<<extend>> (upstream lỗi / timeout)"| UCG07

    UCG02 --> UpAuth
    UCG08 --> UpAuth
    UCG06 --> UpAuth
    UCG06 --> UpInv
    UCG06 --> UpReq
    UCG07 --> UpShip
```

---

### 3.2. Service 2 — Auth Service (`backend/services/auth`, cổng `8001`)

**Trách nhiệm:** Quản lý định danh người dùng trong `auth.db`, đối chiếu mật khẩu băm `bcrypt`, phát hành JWT (`HS256`) chứa `sub`, `username`, `full_name`, `role`, `exp`, và cung cấp danh sách nhân sự cho Quản lý.

- **Primary Actors:** Khách chưa đăng nhập (`Guest` qua Gateway), Người dùng đã đăng nhập (`STAFF`, `AUTHORIZED_STAFF`, `MANAGER`), Quản lý kho (`MANAGER`), Khởi động Container (`Startup Lifecycle`), `Prometheus / Docker`.
- **Secondary Actors:** Không gọi sang bất kỳ microservice nào khác (hoàn toàn độc lập).

```mermaid
flowchart LR
    Guest(["Khách chưa đăng nhập (qua Gateway)"])
    SignedIn(["Người dùng đã đăng nhập (STAFF / AUTHORIZED_STAFF / MANAGER)"])
    Manager(["Quản lý kho (MANAGER)"])
    Startup(["Sự kiện khởi động Service"])
    Monitor(["Prometheus / Docker"])

    Manager ==>|"là một"| SignedIn

    subgraph AuthServiceBoundary ["Auth Service (:8001) - CSDL: auth.db"]
        UCA01(["UC-A01: Đăng nhập bằng username & password (POST /auth/login)"])
        UCA01a(["UC-A01a: Kiểm tra bcrypt hash & ký JWT HS256"])
        UCA01b(["UC-A01b: Ghi nhận metric login_attempts_total"])
        UCA02(["UC-A02: Xem thông tin tài khoản hiện tại (GET /auth/me)"])
        UCA03(["UC-A03: Xem danh sách toàn bộ người dùng (GET /users)"])
        UCA04(["UC-A04: Xác thực lại chữ ký & hạn JWT trực tiếp"])
        UCA05(["UC-A05: Nạp dữ liệu tài khoản mẫu idempotent từ seed.json"])
        UCA06(["UC-A06: Báo cáo /health & xuất /metrics"])
    end

    Guest --> UCA01
    SignedIn --> UCA02
    Manager --> UCA03
    Startup --> UCA05
    Monitor --> UCA06

    UCA01 -.->|"<<include>>"| UCA01a
    UCA01 -.->|"<<include>>"| UCA01b
    UCA02 -.->|"<<include>>"| UCA04
    UCA03 -.->|"<<include>>"| UCA04
```

---

### 3.3. Service 3 — Inventory Service (`backend/services/inventory`, cổng `8002`)

**Trách nhiệm:** Sở hữu độc quyền `inventory.db` (6 bảng). Cung cấp API tra cứu tồn thực tế, tồn dự đoán, tồn khả dụng, biến động kho và cờ cảnh báo cho người dùng đã đăng nhập; đồng thời cung cấp **6 API nội bộ (`/internal/*`)** có khóa bảo mật `X-Internal-Key` cho `Shipment Service` và `Request Service` thực hiện giữ chỗ nguyên tử (`BEGIN IMMEDIATE`) và điều chỉnh tồn kho.

- **Primary Actors (Người dùng qua Gateway):** Nhân viên kho (`STAFF`), Nhân viên có thẩm quyền (`AUTHORIZED_STAFF`), Quản lý kho (`MANAGER`). *(Tất cả vai trò đã đăng nhập đều được phép đọc tồn kho, lịch sử biến động `/stock/movements` và cờ cảnh báo `/stock/flags` thông qua `require_user`)*.
- **Primary Service Actors (Gọi nội bộ `/internal/*`):**
  - `Shipment Service (:8003)`: Giữ chỗ, chốt giữ chỗ, nhả giữ chỗ, nhập kho khi xe thả hàng, xuất kho khi xe rời kho.
  - `Request Service (:8004)`: Trừ tồn hàng hỏng hoặc gắn cờ cảnh báo khi duyệt yêu cầu xử lý.
- **System Actors:** Khởi động Service (`Seed Loader`), `Prometheus / Docker`.

```mermaid
flowchart LR
    Staff(["Nhân viên kho (STAFF)"])
    AuthStaff(["NV có thẩm quyền (AUTHORIZED_STAFF)"])
    Manager(["Quản lý kho (MANAGER)"])
    ShipActor(["Shipment Service (:8003)"])
    ReqActor(["Request Service (:8004)"])
    Startup(["Sự kiện khởi động Service"])
    Monitor(["Prometheus / Docker"])

    AuthStaff ==>|"kế thừa"| Staff
    Manager ==>|"kế thừa quyền đọc"| Staff

    subgraph InventoryBoundary ["Inventory Service (:8002) - CSDL: inventory.db"]
        subgraph PublicGroup ["Nhóm API Người dùng (kiểm tra X-User-*)"]
            UCI01(["UC-I01: Xem danh mục hàng bảo hành (GET /items)"])
            UCI02(["UC-I02: Xem tồn thực tế, tồn dự đoán & khả dụng (GET /stock, /stock/:id)"])
            UCI03(["UC-I03: Xem lịch sử biến động nhập/xuất/hủy (GET /stock/movements)"])
            UCI04(["UC-I04: Xem danh sách hàng đang bị gắn cờ (GET /stock/flags)"])
        end

        subgraph InternalGroup ["Nhóm API Nội bộ (kiểm tra X-Internal-Key bằng compare_digest)"]
            UCI05(["UC-I05: Giữ chỗ trọn gói nguyên tử BEGIN IMMEDIATE (POST /internal/reservations)"])
            UCI05a(["UC-I05a: Từ chối cả lượt 409 kèm danh sách dòng thiếu"])
            UCI06(["UC-I06: Chốt giữ chỗ reserved sang allocated (POST .../commit)"])
            UCI07(["UC-I07: Nhả giữ chỗ hoàn lại reserved (POST .../release)"])
            UCI08(["UC-I08: Nhập kho khi xe thả xong incoming sang on_hand (POST /internal/receipts)"])
            UCI09(["UC-I09: Xuất kho khi xe rời kho trừ allocated & on_hand (POST /internal/departures)"])
            UCI10(["UC-I10: Điều chỉnh kho theo yêu cầu được duyệt (POST /internal/adjustments)"])
            UCI10a(["UC-I10a: Trừ tồn thực tế hàng hỏng (DAMAGE_WRITE_OFF)"])
            UCI10b(["UC-I10b: Gắn cờ cảnh báo mặt hàng (FLAG)"])
        end

        subgraph SysGroup ["Khởi tạo & Giám sát"]
            UCI11(["UC-I11: Nạp 10 mặt hàng & tồn đầu kỳ từ seed.json"])
            UCI12(["UC-I12: Báo cáo /health & cập nhật /metrics (stock_on_hand)"])
        end
    end

    Staff --> UCI01
    Staff --> UCI02
    Staff --> UCI03
    Staff --> UCI04

    ShipActor --> UCI05
    ShipActor --> UCI06
    ShipActor --> UCI07
    ShipActor --> UCI08
    ShipActor --> UCI09

    ReqActor --> UCI10

    Startup --> UCI11
    Monitor --> UCI12

    UCI05a -.->|"<<extend>> (thiếu >= 1 dòng)"| UCI05
    UCI10a -.->|"<<extend>> (loại DAMAGED)"| UCI10
    UCI10b -.->|"<<extend>> (SLOW_MOVING / NO_OUTBOUND / OTHER)"| UCI10
```

---

### 3.4. Service 4 — Shipment Service (`backend/services/shipment`, cổng `8003`)

**Trách nhiệm:** Sở hữu `shipment.db` (6 bảng). Quản lý vòng đời 7 trạng thái xe (chia 3 nhóm hiển thị), theo dõi các lượt xe đến (`IN`) và lượt xe đi (`OUT`), xử lý tạo lần gán hàng xuất kho cho xe trống (kèm khóa xe tối đa 1 `PENDING`), điều phối đồng hồ hạn **30 giây** (Quản lý) và **2 phút** (Nhân viên có thẩm quyền), chống tranh chấp quyết định đồng thời bằng `UPDATE ... WHERE status = 'PENDING' AND decision IS NULL`, và tự động thử lại khi Inventory tạm thời lỗi.

- **Primary Actors:**
  - `Quản lý kho (MANAGER)`: Xem lượt xe đến/đi, xem & đổi trạng thái xe, tạo lần gán (xác nhận trong 30s), duyệt hoặc từ chối lần gán của NV có thẩm quyền.
  - `Nhân viên có thẩm quyền (AUTHORIZED_STAFF)`: Xem & đổi trạng thái xe, tạo lần gán (chờ duyệt 2 phút), xem danh sách lần gán của chính mình và rút lại trong 2 phút.
  - *(Lưu ý: Vai trò `STAFF` hoàn toàn không có quyền truy cập Shipment Service — bị chặn `403` ở cả Gateway lẫn Shipment)*.
  - `Thời gian / Workers (AssignmentExpiryWorker & DecisionRetryWorker)`: Quét lần gán quá hạn 30s / 2p, dọn lần gán treo dở dang (`RESERVATION_GRACE = 60s`), và thử lại commit/release sang Inventory.
  - `Prometheus / Docker` & `Seed Loader`.
- **Secondary Actor:** `Inventory Service (:8002)` (gọi qua REST nội bộ `/internal/*`).

```mermaid
flowchart LR
    Manager(["Quản lý kho (MANAGER)"])
    AuthStaff(["NV có thẩm quyền (AUTHORIZED_STAFF)"])
    ExpiryWorker(["Thời gian (AssignmentExpiryWorker)"])
    RetryWorker(["Tiến trình bù (DecisionRetryWorker)"])
    Monitor(["Prometheus / Docker & Seed"])

    subgraph ShipmentBoundary ["Shipment Service (:8003) - CSDL: shipment.db"]
        UCS01(["UC-S01: Xem lượt xe đến / đi & chi tiết dòng hàng (GET /trips, /trips/:id)"])
        UCS02(["UC-S02: Xem danh sách xe theo 3 nhóm trạng thái (GET /vehicles)"])
        UCS03(["UC-S03: Chuyển trạng thái xe hợp lệ từng bước (PATCH /vehicles/:id/status)"])
        UCS04(["UC-S04: Ghi nhận hoàn tất thả hàng UNLOADING sang IDLE"])
        UCS05(["UC-S05: Ghi nhận xe rời kho LOADING sang DEPARTED"])

        UCS06(["UC-S06: Tạo lần gán hàng cho xe trống (POST /assignments)"])
        UCS06a(["UC-S06a: Quản lý gán & xác nhận/từ chối trong 30 giây"])
        UCS06b(["UC-S06b: NV có thẩm quyền gán chờ duyệt 2 phút"])
        UCS07(["UC-S07: Khóa xe & yêu cầu giữ chỗ trọn gói"])

        UCS08(["UC-S08: Xem hộp thư duyệt & Chấp thuận / Từ chối lần gán"])
        UCS09(["UC-S09: Xem các lần gán của chính mình (GET /assignments)"])
        UCS10(["UC-S10: Rút lại lần gán đang chờ duyệt (POST .../withdraw)"])

        UCS11(["UC-S11: Xử lý lần gán quá hạn (30s -> REJECTED, 2p -> AUTO_APPROVED)"])
        UCS12(["UC-S12: Chốt hoặc nhả giữ chỗ & mở lượt xe đi"])
        UCS13(["UC-S13: Thử lại hoàn tất quyết định khi Inventory phục hồi"])
        UCS14(["UC-S14: Nạp xe & lượt xe từ seed.json, xuất /health & /metrics"])
    end

    InvSecondary(["Inventory Service (:8002)"])

    Manager --> UCS01
    Manager --> UCS02
    Manager --> UCS03
    Manager --> UCS06a
    Manager --> UCS08

    AuthStaff --> UCS02
    AuthStaff --> UCS03
    AuthStaff --> UCS06b
    AuthStaff --> UCS09

    ExpiryWorker --> UCS11
    RetryWorker --> UCS13
    Monitor --> UCS14

    UCS06a ==>|"kế thừa"| UCS06
    UCS06b ==>|"kế thừa"| UCS06

    UCS04 -.->|"<<extend>> (UNLOADING -> IDLE)"| UCS03
    UCS05 -.->|"<<extend>> (LOADING -> DEPARTED)"| UCS03
    UCS06 -.->|"<<include>>"| UCS07
    UCS06a -.->|"<<include>>"| UCS12
    UCS08 -.->|"<<include>>"| UCS12
    UCS10 -.->|"<<extend>> (còn hạn 2 phút)"| UCS09
    UCS10 -.->|"<<include>>"| UCS12
    UCS11 -.->|"<<include>>"| UCS12
    UCS13 -.->|"<<include>>"| UCS12

    UCS04 --> InvSecondary
    UCS05 --> InvSecondary
    UCS07 --> InvSecondary
    UCS12 --> InvSecondary
```

---

### 3.5. Service 5 — Request Service (`backend/services/request`, cổng `8004`)

**Trách nhiệm:** Sở hữu `request.db` (2 bảng `requests`, `request_history`). Quản lý vòng đời 4 trạng thái của yêu cầu xử lý sự cố hàng hóa (`PENDING` ➔ `SUSPENDED` 4 giờ ➔ `APPROVED` / `REJECTED`), phân quyền dữ liệu theo dòng (Nhân viên chỉ thấy yêu cầu của mình, Quản lý thấy toàn bộ), bắt buộc nhập chỉ dẫn/lý do khi duyệt/từ chối, quét tự động từ chối khi quá hạn Treo 4 giờ bằng `APScheduler`, và gọi đồng bộ sang `Inventory Service` khi Chấp thuận.

- **Primary Actors:**
  - `Nhân viên kho (STAFF)` & `Nhân viên có thẩm quyền (AUTHORIZED_STAFF)`: Tạo yêu cầu xử lý mới, xem danh sách và dòng thời gian lịch sử các yêu cầu do chính mình tạo.
  - `Quản lý kho (MANAGER)`: Xem tất cả yêu cầu của toàn kho (lọc theo trạng thái & loại sự cố), tạo yêu cầu nếu cần, chuyển yêu cầu sang `Treo` (hạn 4 giờ), `Chấp thuận` (bắt buộc kèm chỉ dẫn), hoặc `Từ chối` (bắt buộc kèm lý do).
  - `Thời gian / APScheduler (scan_expired_requests_job)`: Quét mỗi 5 giây các yêu cầu `SUSPENDED` đã quá `suspend_deadline` để tự động chuyển sang `REJECTED` kèm lý do mặc định.
  - `Prometheus / Docker`.
- **Secondary Actor:** `Inventory Service (:8002)` (nhận `POST /internal/adjustments` khi yêu cầu được Chấp thuận).

```mermaid
flowchart LR
    Staff(["Nhân viên kho (STAFF)"])
    AuthStaff(["NV có thẩm quyền (AUTHORIZED_STAFF)"])
    Manager(["Quản lý kho (MANAGER)"])
    Scheduler(["Thời gian (APScheduler 5s)"])
    Monitor(["Prometheus / Docker"])

    AuthStaff ==>|"kế thừa"| Staff

    subgraph RequestBoundary ["Request Service (:8004) - CSDL: request.db"]
        UCR01(["UC-R01: Tạo yêu cầu xử lý mới - mặc định PENDING (POST /requests)"])
        UCR02(["UC-R02: Xem danh sách & chi tiết yêu cầu của mình (GET /requests, /requests/:id)"])
        UCR02m(["UC-R02m: Xem toàn bộ yêu cầu của kho & lọc theo trạng thái/loại"])
        UCR03(["UC-R03: Chuyển yêu cầu sang Treo - đặt hạn 4 giờ (POST /requests/:id/suspend)"])
        UCR04(["UC-R04: Chấp thuận yêu cầu - bắt buộc có chỉ dẫn (POST /requests/:id/approve)"])
        UCR05(["UC-R05: Từ chối yêu cầu - bắt buộc có lý do (POST /requests/:id/reject)"])
        UCR06(["UC-R06: Tự động Từ chối yêu cầu Treo quá hạn 4 giờ (auto_decided = 1)"])
        UCR07(["UC-R07: Gọi Inventory điều chỉnh trừ tồn hỏng hoặc gắn cờ"])
        UCR08(["UC-R08: Ghi nhận lịch sử chuyển trạng thái (request_history)"])
        UCR09(["UC-R09: Báo cáo /health & xuất /metrics (requests_by_status)"])
    end

    InvSecondary(["Inventory Service (:8002)"])

    Staff --> UCR01
    Staff --> UCR02

    Manager --> UCR01
    Manager --> UCR02m
    Manager --> UCR03
    Manager --> UCR04
    Manager --> UCR05

    Scheduler --> UCR06
    Monitor --> UCR09

    UCR02m ==>|"mở rộng phạm vi"| UCR02
    UCR04 -.->|"<<include>>"| UCR07
    UCR01 -.->|"<<include>>"| UCR08
    UCR03 -.->|"<<include>>"| UCR08
    UCR04 -.->|"<<include>>"| UCR08
    UCR05 -.->|"<<include>>"| UCR08
    UCR06 -.->|"<<include>>"| UCR08

    UCR07 --> InvSecondary
```

---

## 4. Bảng tổng hợp ánh xạ Use Case — Endpoint — Phân quyền thực tế

| Service | Mã UC | Tên Use Case | HTTP Endpoint (tại Service) | Đường dẫn qua Gateway | Actors được phép |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Gateway** | `UC-G01..G10` | Định tuyến, kiểm JWT, gắn `X-User-*`, ngắt mạch lỗi | `/api/*`, `/*`, `/health`, `/metrics` | `http://localhost:8000/*` | `Guest`, `STAFF`, `AUTHORIZED_STAFF`, `MANAGER`, `Prometheus` |
| **Auth** | `UC-A01` | Đăng nhập & cấp JWT | `POST /auth/login` | `POST /api/auth/login` | `Guest` (Mọi người) |
| **Auth** | `UC-A02` | Xem người dùng hiện tại | `GET /auth/me` | `GET /api/auth/me` | `STAFF`, `AUTHORIZED_STAFF`, `MANAGER` |
| **Auth** | `UC-A03` | Xem danh sách người dùng | `GET /users` | `GET /api/users` | Chỉ `MANAGER` |
| **Inventory** | `UC-I01..I04` | Xem hàng, tồn kho, biến động, cờ cảnh báo | `GET /items`, `/stock`, `/stock/:id`, `/stock/movements`, `/stock/flags` | `GET /api/inventory/*` | `STAFF`, `AUTHORIZED_STAFF`, `MANAGER` |
| **Inventory** | `UC-I05..I09` | Giữ chỗ, chốt, nhả, nhập kho, xuất kho | `POST /internal/reservations*`, `/receipts`, `/departures` | *(Bị Gateway chặn 404)* | Nội bộ: `Shipment Service` (`X-Internal-Key`) |
| **Inventory** | `UC-I10` | Điều chỉnh tồn / gắn cờ theo yêu cầu duyệt | `POST /internal/adjustments` | *(Bị Gateway chặn 404)* | Nội bộ: `Request Service` (`X-Internal-Key`) |
| **Shipment** | `UC-S01` | Xem lượt xe đến (`IN`) / đi (`OUT`) | `GET /trips`, `GET /trips/:id` | `GET /api/shipment/trips*` | Chỉ `MANAGER` |
| **Shipment** | `UC-S02..S05` | Xem & chuyển trạng thái xe (kèm nhập/xuất tồn) | `GET /vehicles`, `PATCH /vehicles/:id/status` | `/api/shipment/vehicles*` | `MANAGER`, `AUTHORIZED_STAFF` |
| **Shipment** | `UC-S06..S07` | Tạo lần gán hàng cho xe trống (30s / 2p) | `POST /assignments` | `POST /api/shipment/assignments` | `MANAGER`, `AUTHORIZED_STAFF` |
| **Shipment** | `UC-S08` | Duyệt / Từ chối lần gán | `GET /assignments`, `POST /assignments/:id/confirm`, `/reject` | `/api/shipment/assignments*` | Chỉ `MANAGER` |
| **Shipment** | `UC-S09..S10` | Xem lần gán của mình & Rút trong 2 phút | `GET /assignments`, `POST /assignments/:id/withdraw` | `/api/shipment/assignments*` | Chỉ `AUTHORIZED_STAFF` (người tạo) |
| **Shipment** | `UC-S11, S13` | Xử lý quá hạn & thử lại quyết định dở dang | `AssignmentExpiryWorker`, `DecisionRetryWorker` | *(Tiến trình nền nội bộ)* | `Time / Worker` + `Inventory Service` |
| **Request** | `UC-R01` | Tạo yêu cầu xử lý hàng hóa (`PENDING`) | `POST /requests` | `POST /api/requests` | `STAFF`, `AUTHORIZED_STAFF`, `MANAGER` |
| **Request** | `UC-R02, R02m` | Xem danh sách & chi tiết lịch sử yêu cầu | `GET /requests`, `GET /requests/:id` | `GET /api/requests*` | `STAFF`/`AUTHORIZED_STAFF` (của mình), `MANAGER` (tất cả) |
| **Request** | `UC-R03` | Treo yêu cầu (đặt hạn `suspend_deadline` +4h) | `POST /requests/:id/suspend` | `POST /api/requests/:id/suspend` | Chỉ `MANAGER` |
| **Request** | `UC-R04, R07` | Chấp thuận yêu cầu (kèm chỉ dẫn & gọi Inventory) | `POST /requests/:id/approve` | `POST /api/requests/:id/approve` | Chỉ `MANAGER` + `Inventory Service` |
| **Request** | `UC-R05` | Từ chối yêu cầu (bắt buộc kèm lý do) | `POST /requests/:id/reject` | `POST /api/requests/:id/reject` | Chỉ `MANAGER` |
| **Request** | `UC-R06` | Tự động từ chối khi quá hạn Treo 4 giờ | `APScheduler` (`scan_expired_requests_job`) | *(Tiến trình nền nội bộ)* | `Time / APScheduler` |
