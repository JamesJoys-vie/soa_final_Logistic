# Auth Service

Người dùng, đăng nhập và cấp JWT cho ba vai trò `MANAGER`, `STAFF`, `AUTHORIZED_STAFF`. Cổng 8001.
Kế hoạch: [docs/infra/IMPLEMENTATION_PLAN.md](../../../docs/infra/IMPLEMENTATION_PLAN.md) (WP1).

## API

| Method | Path | Ai gọi | Mô tả |
|---|---|---|---|
| POST | `/auth/login` | mọi người | `{username, password}` → `{access_token, token_type, expires_in, user}`. Sai thì 401 `INVALID_CREDENTIALS` |
| GET | `/auth/me` | đã đăng nhập | Người dùng hiện tại |
| GET | `/users` | `MANAGER` | Danh sách người dùng |
| GET | `/health`, `/metrics` | Docker, Prometheus | |

Lỗi theo mẫu `{ code, message, details }`: 400 dữ liệu sai, 401 thiếu / sai / hết hạn token, 403 sai vai trò.
Mật khẩu và password hash không bao giờ xuất hiện trong response.

## JWT

HS256 ký bằng `JWT_SECRET` (dùng chung với gateway và Shipment). Claims:

| Claim | Ví dụ | Ghi chú |
|---|---|---|
| `sub` | `"1"` | id người dùng, dạng chuỗi (Shipment bắt buộc) |
| `role` | `"MANAGER"` | Shipment bắt buộc |
| `username`, `full_name` | `"manager"` | Gateway chuyển thành `X-User-Name` cho Request |
| `iat`, `exp` | | `exp` bắt buộc, thời hạn `JWT_TTL_SEC` |

## Tài khoản seed

Đọc từ mảng `users` trong `backend/seed/seed.json`, chỉ nạp khi bảng `users` còn trống. File seed chỉ lưu bcrypt hash.
Đề bài yêu cầu một quản lý và một nhân viên có thẩm quyền; nhóm thêm một nhân viên kho (`staff`) để demo menu của vai trò `STAFF`.

| id | username | Mật khẩu demo | Vai trò |
|---|---|---|---|
| 1 | `manager` | `Manager@2026` | `MANAGER` |
| 2 | `authorized_staff` | `Staff@2026` | `AUTHORIZED_STAFF` |
| 3 | `staff` | `Employee@2026` | `STAFF` |

Đây là mật khẩu demo, không dùng cho hệ thống thật. CSDL đã có người dùng thì seed không được nạp lại. Trong Docker Compose, `/data` là tmpfs nên mỗi lần container khởi động lại là CSDL trống và seed được nạp lại.

## Biến môi trường

| Biến | Mặc định | Ghi chú |
|---|---|---|
| `JWT_SECRET` | (bắt buộc) | Ít nhất 32 byte, không có thì service dừng ngay |
| `JWT_TTL_SEC` | `28800` | Thời hạn token (8 giờ) |
| `DB_PATH` | `/data/auth.db` | File SQLite riêng của Auth |
| `SEED_PATH` | `/seed/seed.json` | Seed dùng chung |

## Metrics

`http_requests_total`, `http_request_duration_seconds` (instrumentator) và `login_attempts_total{result="success|failure"}`.

## Chạy và kiểm thử (PowerShell, đứng ở `backend/services/auth`)

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements-dev.txt
.\.venv\Scripts\python -m pytest
```

```powershell
$env:JWT_SECRET="dev-secret-key-at-least-32-bytes-long!!"; $env:DB_PATH="./auth.db"; $env:SEED_PATH="../../seed/seed.json"; .\.venv\Scripts\python -m uvicorn app.main:create_app --factory --port 8001
```

Docker (đứng ở thư mục gốc repo):

```powershell
docker build -t auth backend/services/auth
docker run --rm -p 8001:8001 -e JWT_SECRET="dev-secret-key-at-least-32-bytes-long!!" -v "${PWD}/backend/seed:/seed:ro" --tmpfs /data auth
```
