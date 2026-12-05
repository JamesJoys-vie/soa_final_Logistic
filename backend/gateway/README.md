# API Gateway

Cửa vào duy nhất từ bên ngoài (ngrok trỏ vào đây). Cổng 8000. Gateway không có CSDL.
Kế hoạch: [docs/infra/IMPLEMENTATION_PLAN.md](../../docs/infra/IMPLEMENTATION_PLAN.md) (WP2).

Mỗi request `/api/*`:

1. Tìm route trong bảng bên dưới. Không có route hoặc trỏ vào `/internal`, `/metrics`, `/health` của service thì trả 404.
2. Kiểm tra JWT (HS256, cùng `JWT_SECRET` với Auth) và vai trò. Thiếu hoặc sai token trả 401, sai vai trò trả 403.
3. Xóa các header `X-User-*`, `X-Internal-Key`, `X-Request-Id`, `X-Forwarded-*` mà client tự gửi,
   rồi đặt `X-User-Id`, `X-User-Name`, `X-User-Role` lấy từ token. Request và Inventory đọc các header này.
4. Giữ nguyên `Authorization` để service (ví dụ Shipment) tự kiểm lại token.
5. Chuyển tiếp bằng httpx: giữ method, query string, body. Bỏ tiền tố như bảng dưới.

| Đường dẫn công khai | Service | Đường dẫn ở service | Ai được gọi |
|---|---|---|---|
| `POST /api/auth/login` | auth | `/auth/login` | mọi người |
| `/api/auth/*` | auth | `/auth/*` | đã đăng nhập |
| `/api/users` | auth | `/users` | `MANAGER` |
| `/api/inventory/*` | inventory | `/*` | đã đăng nhập |
| `/api/shipment/*` | shipment | `/*` | `MANAGER`, `AUTHORIZED_STAFF` |
| `/api/requests/*` | request | `/requests/*` | đã đăng nhập |
| mọi `GET` khác | | `frontend/dist`, đường dẫn lạ trả `index.html` | mọi người |

Service kiểm tra quyền chi tiết hơn (ví dụ chỉ quản lý mới duyệt lần gán); gateway chỉ chặn theo nhóm route.

## Lỗi

Theo mẫu `{ code, message, details }`.

| Mã | Khi nào |
|---|---|
| 401 `UNAUTHORIZED`, `INVALID_TOKEN`, `TOKEN_EXPIRED` | Thiếu, sai hoặc hết hạn token |
| 403 `FORBIDDEN` | Vai trò không được gọi nhóm route này |
| 404 `ROUTE_NOT_FOUND` | Không có route, hoặc là đường dẫn nội bộ |
| 413 `PAYLOAD_TOO_LARGE` | Body lớn hơn `MAX_BODY_BYTES` |
| 502 `UPSTREAM_ERROR` | Không kết nối được service: bị từ chối (đã thử lại 1 lần) hoặc quá `CONNECT_TIMEOUT_SEC` |
| 504 `UPSTREAM_TIMEOUT` | Service không trả lời trong `HTTP_TIMEOUT_SEC`. Không gửi lại, vì service có thể đã xử lý |

**Service bị dừng.** Docker mất khoảng 8 giây mới báo không tìm thấy tên của container đã dừng, và lần tra tên đó vẫn chạy tiếp sau khi Gateway thôi chờ. Vì vậy:

- Lời gọi đầu tiên tới service bị dừng trả 502 sau `CONNECT_TIMEOUT_SEC` (2 giây), không thử lại.
- Trong `UPSTREAM_COOLDOWN_SEC` (10 giây) sau đó, Gateway trả 502 ngay mà không gọi service, để các lần tra tên hỏng không chặn lời gọi tới service khác. Hết thời gian này, lời gọi kế tiếp thử lại; service đã chạy lại thì trả lời bình thường.
- Cả lời gọi, tính luôn lần thử lại, không quá `HTTP_TIMEOUT_SEC`, nên luôn sớm hơn hạn chờ 15 giây của frontend.

Lỗi do service trả về (400, 409, ...) được chuyển nguyên cho client.

## Biến môi trường

| Biến | Mặc định |
|---|---|
| `JWT_SECRET` | (bắt buộc, ít nhất 32 byte) |
| `AUTH_URL`, `INVENTORY_URL`, `SHIPMENT_URL`, `REQUEST_URL` | `http://auth:8001`, `http://inventory:8002`, `http://shipment:8003`, `http://request:8004` |
| `HTTP_TIMEOUT_SEC` | `10` (dài hơn hạn Shipment gọi Inventory, để gateway hết giờ sau cùng; giới hạn cả lời gọi) |
| `CONNECT_TIMEOUT_SEC` | `2` (thời gian kết nối, gồm cả tra tên) |
| `UPSTREAM_COOLDOWN_SEC` | `10` (sau khi không kết nối được, trả 502 ngay trong khoảng này; nên dài hơn 8 giây tra tên hỏng của Docker) |
| `UV_THREADPOOL_SIZE` | `32` trong image (uvloop tra tên trên thread pool của libuv, mặc định chỉ 4 thread) |
| `MAX_BODY_BYTES` | `1000000` |
| `FRONTEND_DIST` | `/app/frontend_dist` |

## Theo dõi

- `X-Request-Id`: gateway tạo (hoặc giữ giá trị client gửi nếu hợp lệ), gửi sang service và trả lại trong response.
- Log JSON mỗi request `/api/*`: method, path, status, user_id, duration_ms, request_id.
- `/metrics`: `http_requests_total`, `http_request_duration_seconds`, `inter_service_errors_total{target}`,
  `gateway_upstream_request_duration_seconds{target,status}`, `gateway_rejected_total{reason}`.
- `/health` chỉ báo sức khỏe của gateway, không gọi các service.

## Chạy và kiểm thử (PowerShell, đứng ở `backend/gateway`)

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements-dev.txt
.\.venv\Scripts\python -m pytest
```

Chạy trên máy cùng các service đang chạy ở localhost:

```powershell
$env:JWT_SECRET="dev-secret-key-at-least-32-bytes-long!!"; $env:AUTH_URL="http://127.0.0.1:8001"; $env:INVENTORY_URL="http://127.0.0.1:8002"; $env:SHIPMENT_URL="http://127.0.0.1:8003"; $env:REQUEST_URL="http://127.0.0.1:8004"; $env:FRONTEND_DIST="../../frontend/dist"; .\.venv\Scripts\python -m uvicorn app.main:create_app --factory --port 8000
```

Docker (đứng ở thư mục gốc repo, vì image có cả bản build frontend):

```powershell
docker build -f backend/gateway/Dockerfile -t gateway .
```
