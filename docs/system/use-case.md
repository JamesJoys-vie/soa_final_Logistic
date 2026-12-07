# Use Case tổng thể (bản nháp)

Người thực hiện: Trần Hồng Nhật Duy. **Bản nháp, chờ cả nhóm thống nhất.**

![Use Case tổng thể](img/use-case-system.png)

Sơ đồ gộp use case của 4 service ở mức người dùng. Đặc tả chi tiết từng service:
[Shipment](../shipment/use-case.md) (Bính), [Inventory](../inventory/README.md#use-case), [Request](../request/README.md#use-case) và [báo cáo](../BAO_CAO_NGHIEP_VU_HIEU.md) mục 2 (Hiệu), [Gateway](../gateway/README.md#use-case), [Auth](../auth/README.md#use-case) (Duy). Mã UC-S giữ nguyên số của Bính; sơ đồ từng service giữ số ở đây và chỉ thêm mã mới.

## Tác nhân

| Tác nhân | Vai trò trong JWT | Ghi chú |
|---|---|---|
| Nhân viên kho | `STAFF` | Xem tồn kho, tạo và theo dõi yêu cầu xử lý của mình |
| Nhân viên có thẩm quyền | `AUTHORIZED_STAFF` | Có mọi quyền của Nhân viên kho, thêm cập nhật trạng thái xe và gán hàng (chờ Quản lý duyệt) |
| Quản lý kho | `MANAGER` | Xem tất cả, xác nhận / duyệt lần gán, xử lý yêu cầu, xem người dùng |
| Thời gian | (hệ thống) | Hết hạn lần gán (30 giây / 2 phút) và hết hạn Treo (4 giờ) |

Seed có một tài khoản cho mỗi vai trò: `manager`, `authorized_staff`, `staff` ([README của Auth](../../backend/services/auth/README.md)).

## Use case

| Mã | Use case | Ai | Service |
|---|---|---|---|
| UC-A01 | Đăng nhập | mọi người | Auth |
| UC-A02 | Xem danh sách người dùng | Quản lý | Auth |
| UC-I01 | Xem tồn kho, tồn dự đoán, tồn khả dụng | mọi người | Inventory |
| UC-I02 | Xem lịch sử nhập / xuất và cờ cảnh báo | Quản lý | Inventory |
| UC-I03 | Giữ chỗ hàng trọn gói | (gồm trong UC-S06) | Inventory |
| UC-I04 | Cập nhật tồn khi xe thả hàng / rời kho | (mở rộng UC-S02) | Inventory |
| UC-I05 | Điều chỉnh tồn, cắm cờ | (gồm trong UC-R04) | Inventory |
| UC-S01 | Xem lượt xe đến / đi | Quản lý | Shipment |
| UC-S02 | Xem và cập nhật trạng thái xe | Quản lý, NV có thẩm quyền | Shipment |
| UC-S06 | Gán hàng cho xe trống | Quản lý (xác nhận trong 30 giây), NV có thẩm quyền (chờ duyệt 2 phút) | Shipment |
| UC-S08 | Duyệt lần gán của NV có thẩm quyền | Quản lý | Shipment |
| UC-S09 | Theo dõi, rút lần gán của mình | NV có thẩm quyền | Shipment |
| UC-S11 | Xử lý lần gán quá hạn | Thời gian | Shipment |
| UC-R01 | Tạo yêu cầu xử lý | Nhân viên kho, NV có thẩm quyền | Request |
| UC-R02 | Xem yêu cầu và lịch sử | Nhân viên (của mình), Quản lý (tất cả) | Request |
| UC-R03 | Treo yêu cầu (hạn 4 giờ) | Quản lý | Request |
| UC-R04 | Chấp thuận (bắt buộc kèm chỉ dẫn) | Quản lý | Request |
| UC-R05 | Từ chối (bắt buộc kèm lý do) | Quản lý | Request |
| UC-R06 | Tự động từ chối khi hết hạn Treo | Thời gian | Request |

## Cần nhóm thống nhất

1. ~~Nhân viên kho (`STAFF`) chưa có tài khoản trong seed.~~ Đã thêm tài khoản `staff` (id 3) để demo menu của Nhân viên.
2. UC-I02 (lịch sử nhập / xuất, cờ cảnh báo): hiện API cho mọi người đã đăng nhập xem, sơ đồ ghi chỉ Quản lý theo báo cáo của Hiệu. Chọn một.
3. Quản lý có được tạo yêu cầu xử lý (UC-R01) không? API hiện cho phép mọi vai trò tạo.
