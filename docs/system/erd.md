# ERD tổng thể

Người thực hiện: Trần Hồng Nhật Duy

Sơ đồ được sinh từ `init.sql` của từng service bằng [`diagrams/erd_from_schema.py`](diagrams/erd_from_schema.py), nên luôn khớp với mã nguồn. Sửa schema thì chạy lại script (ở thư mục gốc) rồi xuất lại ảnh:

```powershell
python docs/system/diagrams/erd_from_schema.py
```

## 4 CSDL, 15 bảng

![ERD tổng thể](img/erd-system.png)

- **Nét liền:** khóa ngoại trong cùng một CSDL.
- **Nét đứt:** một ID trỏ sang CSDL của service khác. Không có khóa ngoại giữa hai file SQLite: mỗi service chỉ lưu ID, và lấy thông tin còn lại qua API khi cần.

| CSDL | Service | Bảng | Thiết kế chi tiết |
|---|---|---|---|
| `auth.db` | Auth | `users` | [auth/erd.md](../auth/erd.md) |
| `inventory.db` | Inventory | `items`, `stock`, `reservations`, `reservation_lines`, `stock_movements`, `item_flags` | [inventory/README.md](../inventory/README.md#erd), [báo cáo của Hiệu](../BAO_CAO_NGHIEP_VU_HIEU.md) mục 3.1 |
| `shipment.db` | Shipment | `vehicles`, `vehicle_status_history`, `trips`, `trip_lines`, `assignments`, `assignment_lines` | [erd.md của Bính](../shipment/erd.md) |
| `request.db` | Request | `requests`, `request_history` | [request/README.md](../request/README.md#erd), [báo cáo của Hiệu](../BAO_CAO_NGHIEP_VU_HIEU.md) mục 3.2 |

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
