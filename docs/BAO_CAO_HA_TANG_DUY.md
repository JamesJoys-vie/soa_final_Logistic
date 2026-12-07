# BÁO CÁO PHẦN HẠ TẦNG: KIẾN TRÚC, BẢO MẬT, TRIỂN KHAI, GIÁM SÁT

**Người thực hiện:** Trần Hồng Nhật Duy (thành viên A)
**Phạm vi:** Auth Service, API Gateway, khung frontend (đăng nhập, menu theo vai trò), Docker Compose, ngrok, Prometheus, Grafana, kiểm thử liên service.

Tài liệu chi tiết đi kèm: [kiến trúc](system/architecture.md), [ERD tổng thể](system/erd.md), [Use Case](system/use-case.md), [OpenAPI của Gateway](system/openapi-gateway.json), [OpenAPI của Auth](auth/openapi.json).

---

## 1. KIẾN TRÚC TỔNG THỂ

![Kiến trúc tổng thể](system/img/component-system.png)

Hệ thống gồm 4 service nghiệp vụ và một API Gateway, viết bằng FastAPI (Python 3.12), giao diện React:

| Thành phần | Cổng | Trách nhiệm | CSDL |
|---|---|---|---|
| API Gateway | 8000 | Cửa vào duy nhất; kiểm JWT và vai trò; chuyển tiếp; phục vụ bản build frontend | không |
| Auth | 8001 | Đăng nhập, cấp JWT, người dùng | `auth.db` |
| Inventory | 8002 | Tồn kho, giữ chỗ trọn gói, nhập / xuất theo xe, điều chỉnh | `inventory.db` |
| Shipment | 8003 | Xe (7 trạng thái), lượt xe, lần gán hàng | `shipment.db` |
| Request | 8004 | Yêu cầu xử lý (Treo 4 giờ) | `request.db` |

**Các quyết định chính:**

1. **Database per service.** Mỗi service có một file SQLite riêng và chỉ service đó đọc ghi. Liên kết giữa các service chỉ là ID (ví dụ `assignment_lines.item_id` trỏ tới `items.id` của Inventory). ERD 4 CSDL, 15 bảng: [erd.md](system/erd.md).
2. **Một cửa vào.** Frontend chỉ gọi `/api/*` của Gateway, cùng địa chỉ với trang web, nên chạy được cả trên máy lẫn qua ngrok mà không cần cấu hình CORS. Bảng định tuyến:

| Đường dẫn | Service | Ai được gọi (tại Gateway) |
|---|---|---|
| `POST /api/auth/login` | Auth | mọi người |
| `/api/auth/*` | Auth | đã đăng nhập |
| `/api/users` | Auth | Quản lý |
| `/api/inventory/*` | Inventory | đã đăng nhập |
| `/api/shipment/*` | Shipment | Quản lý, NV có thẩm quyền |
| `/api/requests/*` | Request | đã đăng nhập |

3. **Giao tiếp giữa service bằng REST đồng bộ.** Shipment gọi Inventory để giữ chỗ, chốt / nhả giữ chỗ, ghi nhận xe thả hàng và rời kho; Request gọi Inventory để điều chỉnh tồn khi yêu cầu được chấp thuận. Các API này nằm dưới `/internal/*` và cần khóa dịch vụ (mục 2.4).
4. **Một worker mỗi service.** Shipment và Request có tác vụ chạy định kỳ (hết hạn lần gán, hết hạn Treo) trong tiến trình, và SQLite chỉ cho một tiến trình ghi tại một thời điểm.

---

## 2. BẢO MẬT

![SD-A](system/img/sequence-01-login-and-call.png)

### 2.1. Xác thực: JWT

- `POST /api/auth/login` kiểm mật khẩu với **bcrypt** hash trong `auth.db` và trả `{ access_token, token_type, expires_in, user }`. Sai tên hoặc mật khẩu trả 401 `INVALID_CREDENTIALS`, không cho biết sai phần nào.
- Token ký **HS256** bằng `JWT_SECRET` (bắt buộc, ít nhất 32 byte; thiếu thì Auth, Shipment và Gateway dừng ngay khi khởi động). Claim: `sub` (id người dùng), `username`, `role`, `iat`, `exp`; mặc định hết hạn sau 8 giờ (`JWT_TTL_SEC`).
- Mật khẩu và hash không bao giờ xuất hiện trong phản hồi API. File seed chỉ chứa hash.
- Frontend lưu token, gửi trong `Authorization: Bearer`, tự đăng xuất khi token hết hạn hoặc khi bất kỳ API nào trả 401.

### 2.2. Phân quyền theo vai trò, hai lớp

| Lớp | Kiểm gì | Mã lỗi |
|---|---|---|
| Gateway | Token hợp lệ, vai trò được vào nhóm route (bảng ở mục 1) | 401 `UNAUTHORIZED` / `INVALID_TOKEN` / `TOKEN_EXPIRED`, 403 `FORBIDDEN` |
| Service | Vai trò theo từng thao tác: chỉ Quản lý duyệt yêu cầu, xem lượt xe, xác nhận lần gán; nhân viên chỉ xem yêu cầu của mình | 403 `FORBIDDEN`, 404 khi xem yêu cầu của người khác |

Vai trò chỉ lấy từ JWT. Giao diện ẩn menu theo vai trò, nhưng sửa vai trò trong trình duyệt chỉ đổi menu: mọi API vẫn bị chặn ở server (đã kiểm bằng trình duyệt và Newman).

### 2.3. Không giả được danh tính qua header

Gateway **bỏ mọi header `X-User-*` và `X-Internal-Key` do client gửi**, rồi gắn lại `X-User-Id`, `X-User-Name`, `X-User-Role` từ JWT đã kiểm. Inventory và Request đọc người dùng từ các header này và trả 401 khi thiếu hoặc vai trò lạ; Auth và Shipment kiểm lại chính JWT. Kiểm thử: nhân viên tự gửi `X-User-Role: MANAGER` để duyệt yêu cầu vẫn nhận 403.

### 2.4. Bảo vệ API nội bộ

- `/internal/*` của Inventory cần header `X-Internal-Key` trùng `INTERNAL_API_KEY`. Khóa được kiểm **trước** khi đọc body (thiếu khóa luôn 403, không lộ cấu trúc dữ liệu qua lỗi 400) và so sánh bằng `hmac.compare_digest`.
- Thiếu `INTERNAL_API_KEY` thì Inventory, Request và Shipment dừng ngay, không có khóa mặc định trong mã nguồn.
- Gateway không chuyển tiếp `/internal`, `/metrics`, `/health` của service (trả 404, như đường dẫn không tồn tại).
- Trong Docker, chỉ Gateway (8000), Prometheus (9090), Grafana (3000) mở cổng ra máy. 4 service chỉ gọi được bên trong mạng `warehouse-net`.

### 2.5. Bí mật và dữ liệu đầu vào

- `.env.example` chỉ có giá trị trống và lệnh tạo khóa ngẫu nhiên; `.env` không được commit. Compose dừng ngay với thông báo rõ nếu thiếu `JWT_SECRET`, `INTERNAL_API_KEY` hoặc `GRAFANA_ADMIN_PASSWORD`.
- Dữ liệu sai trả 400 `VALIDATION_ERROR` kèm danh sách trường lỗi; body quá 1 MB trả 413. Mọi lỗi có chung dạng `{ code, message, details }`.

---

## 3. TRIỂN KHAI

![Triển khai](system/img/deployment-compose.png)

### 3.1. Docker Compose

`docker-compose.yml` ở thư mục gốc dựng 8 container trên mạng `warehouse-net`:

| Container | Image | Ghi chú |
|---|---|---|
| gateway | build 2 bước: Node 20 build frontend, rồi Python 3.12 chạy Gateway kèm bản build | cổng 8000 |
| auth, inventory, shipment, request | `python:3.12-slim`, mỗi service một Dockerfile | không mở cổng ra máy |
| prometheus | `prom/prometheus:v2.53.0` | cổng 9090 |
| grafana | `grafana/grafana:11.1.0` | cổng 3000, volume `grafana-data` |
| ngrok | `ngrok/ngrok` | chỉ chạy khi `COMPOSE_PROFILES=ngrok` |

- **Thứ tự khởi động theo healthcheck:** mỗi service có `/health`; Shipment và Request chờ Inventory healthy, Gateway chờ cả 4 service, Prometheus chờ Gateway, Grafana chờ Prometheus.
- **Dữ liệu:** `/data` của từng service là tmpfs (trong RAM), nên mỗi lần container dừng hoặc khởi động lại, CSDL bị xóa và hệ thống quay về trạng thái ban đầu. `backend/seed/seed.json` gắn chỉ đọc; mỗi service nạp seed khi CSDL còn trống.
- **Biến môi trường:** một file `.env` ở thư mục gốc cho cả hệ thống (khóa bí mật, mật khẩu Grafana, token ngrok, các hạn thời gian). Hướng dẫn chạy: [README gốc](../README.md).

### 3.2. Đưa ra Internet bằng ngrok

Container `ngrok` chạy `http gateway:8000` với `NGROK_AUTHTOKEN`, cho một địa chỉ HTTPS công khai trỏ vào Gateway. Vì frontend chỉ gọi `/api` cùng địa chỉ, giao diện chạy qua ngrok không cần sửa gì. Địa chỉ xem ở `docker compose logs ngrok` hoặc http://localhost:4040.

### 3.3. Chịu lỗi khi một service dừng

![SD-B](system/img/sequence-02-service-down.png)

- Gateway kết nối service trong tối đa 2 giây (`CONNECT_TIMEOUT_SEC`) và giới hạn cả lời gọi trong 10 giây (`HTTP_TIMEOUT_SEC`), sớm hơn hạn chờ 15 giây của frontend.
- Service không kết nối được: trả 502 `UPSTREAM_ERROR`; trong 10 giây sau đó (`UPSTREAM_COOLDOWN_SEC`) trả 502 ngay mà không gọi lại. Lý do: container đã dừng làm DNS của Docker mất khoảng 8 giây mới báo lỗi, và các lần tra tên dở dang làm nghẽn lời gọi tới service khác. Đo trên Docker: lỗi đầu tiên sau 2 giây, các lỗi sau tức thì, service khác vẫn trả lời trong 0,1 giây.
- Service trả lời chậm: 504 `UPSTREAM_TIMEOUT`, không gửi lại vì service có thể đã xử lý.

---

## 4. GIÁM SÁT

### 4.1. Thu thập số liệu

Prometheus lấy `/metrics` của Gateway và 4 service mỗi 5 giây. Gateway, Auth và Shipment dùng `prometheus-fastapi-instrumentator`; Inventory và Request dùng `prometheus_client`.

| Metric | Nguồn | Ý nghĩa |
|---|---|---|
| `gateway_upstream_request_duration_seconds{target, status}` | Gateway | Thời gian và số request chuyển tới từng service, theo nhóm mã (2xx, 4xx, 5xx) |
| `inter_service_errors_total{target}` | Gateway, Shipment, Request | Lỗi khi gọi service khác: phản hồi 5xx, quá hạn, không gọi được |
| `gateway_rejected_total{reason}` | Gateway | Request bị chặn: thiếu / sai token, sai vai trò, đường dẫn bị chặn, body quá lớn |
| `login_attempts_total{result}` | Auth | Đăng nhập thành công / thất bại |
| `vehicles_by_status{status}`, `assignments_total{status}` | Shipment | Xe theo trạng thái, lần gán theo trạng thái |
| `stock_on_hand{category}`, `reservation_failures_total` | Inventory | Tồn thực tế theo danh mục, giữ chỗ thất bại do thiếu hàng |
| `requests_by_status{status}`, `requests_auto_rejected_total` | Request | Yêu cầu theo trạng thái, số yêu cầu bị tự động từ chối |

### 4.2. Grafana

Datasource Prometheus và 3 dashboard được nạp tự động từ `backend/monitoring/grafana/` khi Grafana khởi động:

1. **Tổng quan dịch vụ:** service nào đang chạy, request/giây, tỉ lệ lỗi và độ trễ p95 theo service.
2. **Nghiệp vụ kho:** xe theo trạng thái, tồn theo danh mục, lần gán theo trạng thái, giữ chỗ thất bại, yêu cầu theo trạng thái, số yêu cầu tự động từ chối.
3. **Sức khỏe liên service:** lỗi khi service gọi nhau, request bị Gateway chặn, lịch sử lên / xuống của từng service.

**Cách đo:** lưu lượng, tỉ lệ lỗi và p95 được đo tại Gateway, vì Inventory và Request không có histogram thời gian; như vậy cả 4 service được đo cùng một cách. Tỉ lệ lỗi tính cả lời gọi không có phản hồi (service dừng): lỗi / (phản hồi + lỗi − phản hồi 5xx). Mọi câu truy vấn của dashboard đã được chạy thử trên Prometheus với dữ liệu thật trước khi lưu. Chi tiết: [backend/monitoring/README.md](../backend/monitoring/README.md).

---

## 5. KIỂM THỬ

| Phần | Công cụ | Số kiểm thử |
|---|---|---|
| Auth | pytest | 43 |
| API Gateway | pytest (service giả bằng `httpx.MockTransport`) | 95 |
| Inventory, Request (phần sửa bảo mật và dạng lỗi) | pytest | 67, 36 (toàn bộ test của 2 service) |
| Shipment (Bính) | pytest | 218 |
| Liên service, qua Gateway trên Docker thật | Newman / Postman CLI | 45 khẳng định |

Kịch bản Newman (`tests/newman/`) chạy đúng kịch bản demo: Quản lý xem lượt xe và 3 nhóm xe; xe thả hàng xong làm tăng tồn; Quản lý gán và xác nhận trong hạn; NV có thẩm quyền gán trùng hàng nhận 409 kèm dòng thiếu; không ai duyệt thì tự động chấp thuận; yêu cầu Treo quá hạn bị tự động từ chối; 401 / 403 / 404 / 400; và khi dừng Inventory thì Gateway trả 502 còn Shipment vẫn chạy. Script `run.ps1` rút ngắn các hạn (5, 8, 10 giây) cho lần chạy rồi trả lại giá trị trong `.env`.
