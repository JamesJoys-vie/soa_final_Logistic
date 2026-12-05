# soa_final_Logistic
A Final project that represent a Logistic Management subsystem applying Microservices Architecture

## Cấu trúc thư mục

```
soa_final_Logistic/
├── docker-compose.yml     # toàn bộ hệ thống: 5 service, Prometheus, Grafana, ngrok
├── .env.example           # biến môi trường mẫu, sao chép thành .env
├── backend/
│   ├── gateway/           # API Gateway (FastAPI, cổng 8000), phục vụ luôn bản build frontend
│   ├── services/
│   │   ├── auth/          # Auth service (FastAPI, cổng 8001)
│   │   ├── inventory/     # Inventory service (FastAPI, cổng 8002)
│   │   ├── shipment/      # Shipment service (FastAPI, cổng 8003)
│   │   ├── request/       # Request service (FastAPI, cổng 8004)
│   │   └── conftest.py    # pytest dùng chung khi chạy test nhiều service một lúc
│   ├── monitoring/        # Prometheus và Grafana: datasource, 3 dashboard (xem README trong thư mục)
│   └── seed/seed.json     # dữ liệu seed dùng chung
├── frontend/              # React (JavaScript) + Vite
├── scripts/reset-data.ps1 # dừng Compose và xóa dữ liệu, quay về seed
├── tests/newman/          # kịch bản demo chạy qua Gateway (Newman / Postman CLI), xem README trong thư mục
└── docs/                  # Use Case, ERD, sơ đồ, OpenAPI, báo cáo
```

File SQLite của từng service nằm trong `backend/data/<service>/` (không commit).

## Chạy bằng Docker

1. Sao chép `.env.example` thành `.env` ở thư mục gốc và điền `JWT_SECRET`, `INTERNAL_API_KEY`, `GRAFANA_ADMIN_PASSWORD`. Tạo giá trị ngẫu nhiên:

   ```powershell
   python -c "import secrets; print(secrets.token_urlsafe(48))"
   ```

2. Muốn mở hệ thống qua Internet thì điền `NGROK_AUTHTOKEN` (lấy tại dashboard.ngrok.com) và giữ `COMPOSE_PROFILES=ngrok`. Chưa có token thì để trống `COMPOSE_PROFILES`.
3. Khởi động:

   ```powershell
   docker compose up --build -d
   ```

| Địa chỉ | Nội dung |
|---|---|
| http://localhost:8000 | Ứng dụng (đăng nhập bằng tài khoản demo trong `backend/services/auth/README.md`) |
| http://localhost:9090 | Prometheus |
| http://localhost:3000 | Grafana (tài khoản `admin`, mật khẩu là `GRAFANA_ADMIN_PASSWORD`): 3 dashboard trong thư mục "Warehouse" |
| http://localhost:4040 | ngrok: địa chỉ công khai của Gateway (cũng in trong `docker compose logs ngrok`) |

Chỉ Gateway, Prometheus và Grafana mở cổng ra máy. Auth, Inventory, Shipment và Request chỉ gọi được bên trong mạng `warehouse-net`, nên mọi API phải đi qua Gateway và có JWT.

Quay về dữ liệu seed:

```powershell
.\scripts\reset-data.ps1
```

## Kiểm thử liên service

Chạy kịch bản demo qua Gateway trên hệ thống Docker thật (cần Newman hoặc Postman CLI):

```powershell
.\tests\newman\run.ps1 -ResetData
```
