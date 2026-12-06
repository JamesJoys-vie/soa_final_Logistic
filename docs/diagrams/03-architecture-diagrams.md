# Bộ Sơ Đồ Kiến Trúc Hệ Thống (System, Security & Deployment Architecture)

Tài liệu này trình bày kiến trúc Microservices của hệ thống Logistics kho cấp quận/phường theo 3 góc nhìn: **Kiến trúc thành phần & giao tiếp (Component Architecture)**, **Kiến trúc triển khai Docker Compose (Deployment Topology)**, và **Kiến trúc bảo mật 2 lớp (Defense-in-Depth Security)**.

---

## 1. Sơ đồ ARCH-01: Kiến Trúc Thành Phần & Giao Tiếp Microservices

Mọi truy cập từ bên ngoài (trình duyệt cục bộ hoặc Internet qua đường hầm `ngrok`) đều đi qua cửa duy nhất là **API Gateway (`:8000`)**. Các microservices nghiệp vụ sở hữu CSDL SQLite độc lập và chỉ gọi lẫn nhau qua giao thức **REST + JSON đồng bộ** trên mạng nội bộ `warehouse-net`.

```mermaid
flowchart TB
    subgraph ExternalZone ["Bên ngoài hệ thống (Client & Internet)"]
        User(["Người dùng (Quản lý / NV có thẩm quyền / Nhân viên)"])
        Browser["Trình duyệt Web (React 18 + Vite SPA)"]
        Ngrok["ngrok Tunnel (HTTPS công khai -> gateway:8000)"]
    end

    subgraph WarehouseNet ["Mạng nội bộ Docker (warehouse-net)"]
        Gateway["API Gateway (:8000) - FastAPI + httpx | Phục vụ frontend/dist | Kiểm JWT & RBAC nhóm route"]

        subgraph BusinessServices ["4 Microservices Nghiệp Vụ (1 worker uvicorn mỗi service)"]
            AuthSvc["Auth Service (:8001) - Đăng nhập bcrypt, cấp JWT HS256, /users"]
            ShipSvc["Shipment Service (:8003) - 7 trạng thái xe, lượt IN/OUT, lần gán 30s/2p + 2 Workers"]
            InvSvc["Inventory Service (:8002) - Tồn thực tế/dự đoán, giữ chỗ BEGIN IMMEDIATE, điều chỉnh tồn"]
            ReqSvc["Request Service (:8004) - Yêu cầu xử lý 4 trạng thái + APScheduler Treo 4 giờ"]
        end

        subgraph DataLayer ["Tầng Dữ Liệu Độc Lập (Database-per-Service trên tmpfs /data)"]
            AuthDB[("auth.db (1 bảng)")]
            ShipDB[("shipment.db (6 bảng)")]
            InvDB[("inventory.db (6 bảng)")]
            ReqDB[("request.db (2 bảng)")]
        end

        subgraph Observability ["Giám Sát & Quan Sát Hệ Thống (Observability)"]
            Prometheus["Prometheus (:9090) - Scrape /metrics mỗi 5 giây"]
            Grafana["Grafana (:3000) - 3 Dashboards Provisioned JSON"]
        end
    end

    User --> Browser
    Browser -->|"HTTP /api/* + Bearer JWT"| Gateway
    Browser -.->|"Truy cập qua Internet HTTPS"| Ngrok
    Ngrok -->|"HTTP gateway:8000"| Gateway

    Gateway -->|"/auth/*, /users (JWT)"| AuthSvc
    Gateway -->|"/vehicles, /trips, /assignments (JWT)"| ShipSvc
    Gateway -->|"/items, /stock (X-User-*)"| InvSvc
    Gateway -->|"/requests (X-User-*)"| ReqSvc

    ShipSvc -->|"POST /internal/reservations*, /receipts, /departures + X-Internal-Key"| InvSvc
    ReqSvc -->|"POST /internal/adjustments + X-Internal-Key"| InvSvc

    AuthSvc --> AuthDB
    ShipSvc --> ShipDB
    InvSvc --> InvDB
    ReqSvc --> ReqDB

    Prometheus -.->|"GET /metrics (5s)"| Gateway
    Prometheus -.->|"GET /metrics (5s)"| AuthSvc
    Prometheus -.->|"GET /metrics (5s)"| ShipSvc
    Prometheus -.->|"GET /metrics/ (5s)"| InvSvc
    Prometheus -.->|"GET /metrics/ (5s)"| ReqSvc
    Grafana -->|"PromQL Queries"| Prometheus
```

### Đặc điểm kiến trúc nổi bật
1. **Single Entry Point & Không vướng CORS:** `API Gateway` phục vụ luôn bản build tĩnh `frontend/dist` trên cùng origin `http://localhost:8000` (hoặc domain `*.ngrok-free.app`), nên mọi lời gọi `/api/*` đều cùng nguồn gốc (same-origin).
2. **Đồ thị phụ thuộc một chiều không chu trình (DAG):** Giữa 4 service nghiệp vụ, chỉ `Shipment` và `Request` gọi sang `/internal/*` của `Inventory`. Không có lời gọi ngược lại và không có vòng lặp phụ thuộc.
3. **1 Worker Uvicorn mỗi Service:** Đảm bảo các tác vụ nền (`APScheduler` ở Request, `AssignmentExpiryWorker` & `DecisionRetryWorker` ở Shipment) không bị nhân bản chạy trùng và phù hợp với cơ chế một tiến trình ghi (`BEGIN IMMEDIATE`) của SQLite.

---

## 2. Sơ đồ ARCH-02: Kiến Trúc Triển Khai Docker Compose & Thứ Tự Khởi Động

Hệ thống được đóng gói thành **8 containers** trong tệp `docker-compose.yml` ở thư mục gốc:

```mermaid
flowchart LR
    subgraph HostMachine ["Máy chủ chạy Docker (Docker Host)"]
        subgraph HostFiles ["Tài nguyên gắn kết (Bind Mounts & Volumes)"]
            SeedFile["./backend/seed/seed.json (Read-Only :ro)"]
            MonConfig["./backend/monitoring/* (prometheus.yml & 3 JSON dashboards :ro)"]
            GrafVol[("Volume: grafana-data")]
            TmpfsRAM["tmpfs /data trong RAM (Tự xóa sạch & nạp lại seed khi restart)"]
        end

        subgraph DockerNetwork ["Mạng Docker cô lập: warehouse-net"]
            direction TB
            C_Ngrok["Container: ngrok (127.0.0.1:4040 -> gateway:8000)"]
            C_GW["Container: gateway (Publish 0.0.0.0:8000)"]
            C_Auth["Container: auth (Nội bộ :8001)"]
            C_Inv["Container: inventory (Nội bộ :8002)"]
            C_Ship["Container: shipment (Nội bộ :8003)"]
            C_Req["Container: request (Nội bộ :8004)"]
            C_Prom["Container: prometheus (Publish 0.0.0.0:9090)"]
            C_Graf["Container: grafana (Publish 0.0.0.0:3000)"]
        end
    end

    C_Ngrok -->|"depends_on healthy"| C_GW
    C_Graf -->|"depends_on healthy"| C_Prom
    C_Prom -->|"depends_on healthy"| C_GW

    C_GW -->|"depends_on healthy"| C_Auth
    C_GW -->|"depends_on healthy"| C_Inv
    C_GW -->|"depends_on healthy"| C_Ship
    C_GW -->|"depends_on healthy"| C_Req

    C_Ship -->|"depends_on healthy"| C_Inv
    C_Req -->|"depends_on healthy"| C_Inv

    C_Auth -.->|"đọc /seed"| SeedFile
    C_Inv -.->|"đọc /seed"| SeedFile
    C_Ship -.->|"đọc /seed"| SeedFile

    C_Auth -->|"ghi /data/auth.db"| TmpfsRAM
    C_Inv -->|"ghi /data/inventory.db"| TmpfsRAM
    C_Ship -->|"ghi /data/shipment.db"| TmpfsRAM
    C_Req -->|"ghi /data/request.db"| TmpfsRAM

    C_Prom -.->|"đọc cấu hình"| MonConfig
    C_Graf -.->|"nạp provisioning"| MonConfig
    C_Graf --> GrafVol
```

| Container | Cổng nội bộ | Cổng mở ra máy chủ (Host Port) | Cơ chế Healthcheck |
| :--- | :---: | :---: | :--- |
| `gateway` | `8000` | `0.0.0.0:8000` | `python urllib` gọi `http://127.0.0.1:8000/health` |
| `auth` | `8001` | *(Không mở ra ngoài)* | `python urllib` gọi `http://127.0.0.1:8001/health` |
| `inventory` | `8002` | *(Không mở ra ngoài)* | `python urllib` gọi `http://127.0.0.1:8002/health` |
| `shipment` | `8003` | *(Không mở ra ngoài)* | `python urllib` gọi `http://127.0.0.1:8003/health` |
| `request` | `8004` | *(Không mở ra ngoài)* | `python urllib` gọi `http://127.0.0.1:8004/health` |
| `prometheus` | `9090` | `0.0.0.0:9090` | `wget -q http://localhost:9090/-/healthy` |
| `grafana` | `3000` | `0.0.0.0:3000` | `wget -q http://localhost:3000/api/health` |
| `ngrok` | `4040` | `127.0.0.1:4040` (chỉ localhost) | Profile tùy chọn `COMPOSE_PROFILES=ngrok` |

---

## 3. Sơ đồ ARCH-03: Kiến Trúc Bảo Mật Phân Quyền 2 Lớp & Chống Giả Mạo Danh Tính

```mermaid
flowchart LR
    Client["Client Request (Trình duyệt / Postman)"]

    subgraph Layer1 ["Lớp Bảo Vệ 1: API Gateway (:8000)"]
        CheckPath{"1. Khớp bảng ROUTES & không phải /internal, /metrics, /health?"}
        VerifyJWT{"2. Kiểm tra chữ ký HS256 & hạn exp của JWT?"}
        CoarseRBAC{"3. Kiểm tra vai trò theo nhóm Route?"}
        Sanitize["4. Xóa sạch X-User-*, X-Internal-Key của Client; Gắn lại X-User-Id, X-User-Name, X-User-Role từ JWT + X-Request-Id"]
    end

    subgraph Layer2 ["Lớp Bảo Vệ 2: Tại Từng Microservice"]
        AuthShipCheck["Auth & Shipment: Tự xác thực lại Bearer JWT + Kiểm quyền chi tiết từng API (VD: chỉ MANAGER xem /trips, duyệt gán)"]
        InvReqCheck["Inventory & Request: Kiểm tra X-User-Name, X-User-Role hợp lệ + Phân quyền dòng dữ liệu (NV chỉ thấy yêu cầu của mình)"]
        InternalKeyCheck["Inventory /internal/*: Kiểm tra X-Internal-Key bằng hmac.compare_digest trước khi parse body"]
    end

    Reject404["Trả 404 ROUTE_NOT_FOUND"]
    Reject401["Trả 401 UNAUTHORIZED / TOKEN_EXPIRED"]
    Reject403["Trả 403 FORBIDDEN"]

    Client --> CheckPath
    CheckPath -->|"Sai đường dẫn hoặc đường dẫn bị cấm"| Reject404
    CheckPath -->|"Hợp lệ"| VerifyJWT
    VerifyJWT -->|"Thiếu / sai / hết hạn token"| Reject401
    VerifyJWT -->|"Token hợp lệ (hoặc route PUBLIC)"| CoarseRBAC
    CoarseRBAC -->|"Sai vai trò nhóm route"| Reject403
    CoarseRBAC -->|"Đúng quyền nhóm route"| Sanitize

    Sanitize -->|"/auth/*, /shipment/*"| AuthShipCheck
    Sanitize -->|"/inventory/*, /requests/*"| InvReqCheck
    AuthShipCheck -.->|"Gọi liên service nội bộ"| InternalKeyCheck
    InvReqCheck -.->|"Gọi liên service nội bộ"| InternalKeyCheck
```
