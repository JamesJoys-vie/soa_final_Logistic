# ERD tổng thể

Người thực hiện: Trần Hồng Nhật Duy

Sơ đồ được sinh từ `init.sql` của từng service bằng [`diagrams/erd_from_schema.py`](diagrams/erd_from_schema.py), nên luôn khớp với mã nguồn. Sửa schema thì chạy lại script (ở thư mục gốc) rồi xuất lại ảnh:

```powershell
python docs/infra/diagrams/erd_from_schema.py
```

## 4 CSDL, 15 bảng

![ERD tổng thể](img/erd-overall.png)

- **Nét liền:** khóa ngoại trong cùng một CSDL.
- **Nét đứt:** một ID trỏ sang CSDL của service khác. Không có khóa ngoại giữa hai file SQLite: mỗi service chỉ lưu ID, và lấy thông tin còn lại qua API khi cần.

| CSDL | Service | Bảng | Thiết kế chi tiết |
|---|---|---|---|
| `auth.db` | Auth | `users` | mục [CSDL Auth](#csdl-auth) bên dưới |
| `inventory.db` | Inventory | `items`, `stock`, `reservations`, `reservation_lines`, `stock_movements`, `item_flags` | [báo cáo của Hiệu](../BAO_CAO_NGHIEP_VU_HIEU.md), mục 3.1 |
| `shipment.db` | Shipment | `vehicles`, `vehicle_status_history`, `trips`, `trip_lines`, `assignments`, `assignment_lines` | [erd.md của Bính](../shipment/erd.md) |
| `request.db` | Request | `requests`, `request_history` | [báo cáo của Hiệu](../BAO_CAO_NGHIEP_VU_HIEU.md), mục 3.2 |

## Liên kết giữa các service (chỉ bằng ID)

| Cột | Trỏ tới | Ghi chú |
|---|---|---|
| `shipment.assignment_lines.item_id`, `shipment.trip_lines.item_id` | `inventory.items.id` | Shipment chỉ lưu mã hàng; tên hàng lấy từ `GET /api/inventory/items` |
| `request.requests.item_id` | `inventory.items.id` | |
| `inventory.reservations.assignment_id` (TEXT) | `shipment.assignments.id` | Khóa chung của một lần giữ chỗ; xóa dữ liệu thì xóa cả hai CSDL |
| `inventory.item_flags.request_id` | `request.requests.id` | Cờ được gắn khi yêu cầu được chấp thuận |
| `inventory.stock_movements.ref_type`, `ref_id` | lượt xe, lần gán (Shipment) hoặc yêu cầu (Request) | Tham chiếu theo `ref_type` |
| `shipment.assignments.created_by`, `decided_by`, `responsible_user`; `shipment.vehicle_status_history.changed_by` | `auth.users.id` | Shipment lấy `sub` của JWT |
| `request.requests.created_by`, `decided_by`; `request.request_history.changed_by` | `auth.users.username` | Request lấy header `X-User-Name` do Gateway gắn |

Shipment ghi người dùng bằng `id`, Request ghi bằng `username`. Cả hai đều đúng vì `username` là duy nhất và không đổi, nhưng khi ghép dữ liệu hai service cần nhớ điểm này.

## CSDL Auth

![ERD Auth](img/erd-auth.png)

| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | INTEGER | khóa chính | Mã người dùng; là `sub` trong JWT |
| `username` | TEXT | NOT NULL, duy nhất | Tên đăng nhập |
| `password_hash` | TEXT | NOT NULL | Băm bcrypt; không bao giờ có trong phản hồi API |
| `full_name` | TEXT | NOT NULL | Tên hiển thị |
| `role` | TEXT | NOT NULL, `MANAGER`, `STAFF` hoặc `AUTHORIZED_STAFF` | Vai trò; nằm trong JWT |
| `created_at` | TEXT | NOT NULL, mặc định giờ UTC lúc tạo | |

Người dùng được nạp từ mảng `users` trong `backend/seed/seed.json` một lần, khi bảng còn trống. File seed chỉ chứa bcrypt hash. Tài khoản demo: [README của Auth](../../backend/services/auth/README.md).
