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
├── tests/newman/          # kịch bản demo chạy qua Gateway (Newman / Postman CLI), xem README trong thư mục
└── docs/                  # Use Case, ERD, sơ đồ, OpenAPI, báo cáo
```

File SQLite của từng service nằm trong `/data` của container. `/data` là tmpfs (trong RAM), nên mỗi lần container dừng là dữ liệu mất và lần chạy sau service nạp lại từ `backend/seed/seed.json`.

## Chạy bằng Docker

1. Sao chép `.env.example` thành `.env` ở thư mục gốc và điền `JWT_SECRET`, `INTERNAL_API_KEY`, `GRAFANA_ADMIN_PASSWORD`. Tạo giá trị ngẫu nhiên hoặc tự điền vào:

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
| http://localhost:8000 | Ứng dụng (đăng nhập bằng tài khoản demo bên dưới) |
| http://localhost:9090 | Prometheus |
| http://localhost:3000 | Grafana (tài khoản `admin`, mật khẩu là `GRAFANA_ADMIN_PASSWORD`): 3 dashboard trong thư mục "Warehouse" |
| http://localhost:4040 | ngrok: địa chỉ công khai của Gateway (cũng in trong `docker compose logs ngrok`) |

Với gói ngrok miễn phí, lần đầu mở địa chỉ công khai bằng trình duyệt sẽ gặp trang cảnh báo của ngrok (ERR_NGROK_6024): bấm **Visit Site** một lần là vào ứng dụng. Postman, Newman và curl không gặp trang này.

Chỉ Gateway, Prometheus và Grafana mở cổng ra máy. Auth, Inventory, Shipment và Request chỉ gọi được bên trong mạng `warehouse-net`, nên mọi API phải đi qua Gateway và có JWT.

Mỗi lần `docker compose up` (sau khi đã dừng), `docker compose restart` hay `docker compose down` rồi `up`, hệ thống quay về dữ liệu seed. Muốn quay về seed khi đang chạy:

```powershell
docker compose restart
```

Restart riêng một service (ví dụ `docker compose restart inventory`) chỉ đưa service đó về seed, các service khác giữ dữ liệu, nên dữ liệu giữa các service có thể lệch nhau. Muốn đồng bộ thì restart cả hệ thống.

## Tài khoản demo

Nạp từ `backend/seed/seed.json` khi CSDL của Auth còn trống. Đây là mật khẩu demo, không dùng cho hệ thống thật.

| Tên đăng nhập | Mật khẩu | Vai trò | Thấy các trang |
|---|---|---|---|
| `manager` | `Manager@2026` | Quản lý kho | Tồn kho, Yêu cầu, Lượt xe đến / đi, Trạng thái xe, Gán hàng, Hộp thư duyệt |
| `authorized_staff` | `Staff@2026` | Nhân viên có thẩm quyền | Tồn kho, Yêu cầu, Trạng thái xe, Gán hàng, Lần gán của tôi |
| `staff` | `Employee@2026` | Nhân viên kho | Tồn kho, Yêu cầu |

## Biến môi trường (`.env`)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `JWT_SECRET` | (bắt buộc) | Khóa ký JWT, ít nhất 32 byte. Dùng chung cho Auth, Gateway, Shipment |
| `INTERNAL_API_KEY` | (bắt buộc) | Khóa cho API nội bộ của Inventory (`X-Internal-Key`) |
| `GRAFANA_ADMIN_PASSWORD` | (bắt buộc) | Mật khẩu tài khoản `admin` của Grafana |
| `COMPOSE_PROFILES` | `ngrok` | Để `ngrok` thì chạy cả container ngrok; để trống thì không |
| `NGROK_AUTHTOKEN` | | Token ngrok, cần khi bật profile `ngrok` |
| `JWT_TTL_SEC` | `28800` | Thời hạn đăng nhập (8 giờ) |
| `ASSIGN_CONFIRM_TTL_SEC` | `30` | Hạn Quản lý xác nhận lần gán của mình |
| `ASSIGN_APPROVAL_TTL_SEC` | `120` | Hạn Quản lý duyệt lần gán của NV có thẩm quyền; quá hạn thì tự chấp thuận |
| `REQUEST_SUSPEND_TTL_SEC` | `14400` | Hạn Treo yêu cầu xử lý (4 giờ); quá hạn thì tự từ chối |
| `GRAFANA_PORT` | `3000` | Cổng Grafana trên máy (trùng cổng Vite dev server) |

Gateway còn có `HTTP_TIMEOUT_SEC`, `CONNECT_TIMEOUT_SEC`, `UPSTREAM_COOLDOWN_SEC` (xem [README của Gateway](backend/gateway/README.md)); mặc định đã phù hợp.

### Rút ngắn các hạn khi demo

Đổi các hạn trong `.env`, ví dụ Treo 1 phút thay vì 4 giờ:

```
REQUEST_SUSPEND_TTL_SEC=60
```

rồi chạy lại để Shipment và Request nhận giá trị mới:

```powershell
docker compose up -d
```

Hạn mới áp dụng cho lần gán và lần Treo tạo sau đó. Kiểm thử liên service (`tests/newman/run.ps1`) tự rút ngắn các hạn trong lúc chạy và trả lại giá trị trong `.env` khi xong.

## Chạy từng phần trên máy (không Docker)

Dùng khi phát triển. Mỗi service có hướng dẫn riêng: [Auth](backend/services/auth/README.md), [Gateway](backend/gateway/README.md), [Shipment](backend/services/shipment/HUONG_DAN_CHAY.md), [Inventory và Request](docs/BAO_CAO_NGHIEP_VU_HIEU.md) (mục 6.2). Cần cùng `JWT_SECRET` cho Auth, Gateway, Shipment và cùng `INTERNAL_API_KEY` cho Inventory, Shipment, Request.

Frontend:

```powershell
cd frontend
npm ci
npm run dev
```

Vite chạy ở http://localhost:3000 và chuyển `/api` tới Gateway ở cổng 8000.

## Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [docs/infra](docs/infra/README.md) | Kiến trúc tổng thể, ERD 4 CSDL, Use Case, OpenAPI của Gateway và Auth, báo cáo hạ tầng (Duy) |
| [docs/shipment](docs/shipment/README.md) | Phân tích và thiết kế Shipment (Bính) |
| [docs/BAO_CAO_NGHIEP_VU_HIEU.md](docs/BAO_CAO_NGHIEP_VU_HIEU.md) | Inventory và Request (Hiệu) |
| [backend/monitoring](backend/monitoring/README.md) | Prometheus, Grafana, 3 dashboard |

## Kiểm thử liên service

Chạy kịch bản demo qua Gateway trên hệ thống Docker thật (cần Newman hoặc Postman CLI):

```powershell
.\tests\newman\run.ps1 -ResetData
```
