# Kiến trúc tổng thể

Người thực hiện: Trần Hồng Nhật Duy. Nguồn sơ đồ: `diagrams/`, ảnh: `img/`.

## Sơ đồ thành phần

![Kiến trúc tổng thể](img/component-system.png)

| Thành phần | Cổng | Trách nhiệm | CSDL riêng |
|---|---|---|---|
| API Gateway | 8000 | Cửa vào duy nhất: kiểm JWT, kiểm vai trò theo nhóm route, chuyển tiếp, phục vụ bản build frontend | không |
| Auth | 8001 | Đăng nhập, cấp JWT, danh sách người dùng | `auth.db` |
| Inventory | 8002 | Tồn kho, giữ chỗ trọn gói, nhập / xuất theo xe, điều chỉnh | `inventory.db` |
| Shipment | 8003 | Xe và 7 trạng thái, lượt xe đến / đi, lần gán hàng | `shipment.db` |
| Request | 8004 | Yêu cầu xử lý: Chờ xử lý, Treo 4 giờ, Chấp thuận, Từ chối | `request.db` |
| Prometheus | 9090 | Lấy `/metrics` của 5 thành phần trên mỗi 5 giây | |
| Grafana | 3000 | 3 dashboard, xem [backend/monitoring](../../backend/monitoring/README.md) | |
| ngrok | 4040 (chỉ localhost) | Địa chỉ HTTPS công khai cho Gateway | |

Nguyên tắc:

- **Mỗi service sở hữu dữ liệu của mình.** Không service nào đọc CSDL của service khác; liên kết giữa các CSDL chỉ là ID (xem [erd.md](erd.md)).
- **Giao tiếp đồng bộ bằng REST.** Frontend chỉ gọi Gateway (`/api/*`). Service gọi nhau qua API nội bộ `/internal/*` của Inventory, kèm khóa `X-Internal-Key`; Gateway không cho đi qua đường dẫn này.
- **Kiểm quyền hai lớp.** Gateway kiểm JWT và vai trò theo nhóm route; service kiểm lại theo thao tác (ví dụ chỉ Quản lý mới duyệt yêu cầu).

## Nhóm route và vai trò tại Gateway

| Đường dẫn công khai | Chuyển tới | Ai được gọi |
|---|---|---|
| `POST /api/auth/login` | Auth `/auth/login` | mọi người (không cần token) |
| `/api/auth/*` | Auth `/auth/*` | đã đăng nhập |
| `/api/users` | Auth `/users` | Quản lý |
| `/api/inventory/*` | Inventory `/*` | đã đăng nhập |
| `/api/shipment/*` | Shipment `/*` | Quản lý, NV có thẩm quyền |
| `/api/requests/*` | Request `/requests/*` | đã đăng nhập |

Các đường dẫn khác dưới `/api` trả 404. Đường dẫn nội bộ của service (`/internal`, `/metrics`, `/health`) cũng trả 404 khi gọi qua Gateway, để không lộ là chúng tồn tại.

## Triển khai bằng Docker Compose

![Triển khai](img/deployment-compose.png)

`docker-compose.yml` ở thư mục gốc dựng 8 container trên một mạng `warehouse-net`. Chi tiết chạy: [README gốc](../../README.md).

## Một lời gọi đi qua hệ thống

![SD-A](img/sequence-01-login-and-call.png)

## Khi một service bị dừng

![SD-B](img/sequence-02-service-down.png)

Lỗi của service khác không làm Gateway chậm: lời gọi đầu tiên tới service bị dừng trả 502 sau 2 giây, các lời gọi tiếp theo trong 10 giây trả 502 ngay, các service còn lại trả lời bình thường. Chi tiết: [README của Gateway](../../backend/gateway/README.md).

Thiết kế bên trong từng service: [Shipment](../shipment/README.md) (Bính), [Inventory](../inventory/README.md), [Request](../request/README.md) (Hiệu), [Gateway](../gateway/README.md), [Auth](../auth/README.md) (Duy).
