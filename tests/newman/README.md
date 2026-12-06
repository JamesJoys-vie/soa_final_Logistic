# Kiểm thử liên service (Newman / Postman CLI)

Kịch bản demo (mục 7 của kế hoạch) chạy qua API Gateway trên hệ thống Docker Compose thật.

```powershell
.\tests\newman\run.ps1 -ResetData
```

`-ResetData` chạy `docker compose down` trước để mọi service bắt đầu lại từ dữ liệu seed. Bỏ cờ này thì kịch bản dùng dữ liệu của các container đang chạy: nó tự chọn xe và mặt hàng phù hợp, nhưng mỗi lần chạy dùng hết 2 xe đang trống và gần hết một mặt hàng, nên sau vài lần sẽ báo thiếu và nhắc chạy lại với `-ResetData`. Dùng Postman CLI thay Newman: thêm `-Runner postman`.

Script làm các bước sau:

1. Rút ngắn các hạn cho lần chạy: xác nhận 5 giây, duyệt 8 giây, Treo 10 giây (biến của shell ghi đè `.env`).
2. `docker compose up -d --build --wait gateway` (Gateway và 4 service).
3. Chạy thư mục **Kịch bản demo**.
4. Dừng container `inventory`, chạy thư mục **Inventory dừng**, rồi bật lại (Inventory quay về seed).
5. Trả các hạn về giá trị trong `.env` (Shipment và Request được tạo lại nên cũng quay về seed).

Kết quả JUnit nằm trong `tests/newman/results/` (không commit). Script trả mã thoát khác 0 khi có kiểm thử không đạt.

## Kịch bản

| Thư mục | Kiểm tra |
|---|---|
| 1. Quản lý xem lượt xe và 3 nhóm xe | Đăng nhập Quản lý và NV có thẩm quyền; lượt đến / đi; xe có đủ 3 nhóm |
| 2. Xe thả hàng xong | Chuyển một xe lượt đến tới Đang trống; tồn thực tế mỗi dòng hàng tăng đúng số thùng, hàng chờ nhập giảm; lượt đến đóng |
| 3. Quản lý gán và xác nhận trong hạn | Giữ gần hết một mặt hàng (chừa 3 thùng), xác nhận ngay; Quản lý chịu trách nhiệm; xe sang Chờ lên hàng; có lượt đi mới |
| 4. Gán trùng hàng | NV có thẩm quyền xin 5 thùng khi chỉ còn 3: 409 `STOCK_INSUFFICIENT` kèm dòng thiếu; xe không bị khóa; không giữ chỗ một phần |
| 5. Không ai duyệt | Lần gán của NV có thẩm quyền tự chấp thuận sau 8 giây, `approval_type` TIMEOUT, NV có thẩm quyền chịu trách nhiệm |
| 6. Treo quá hạn | Yêu cầu bị Treo tự động từ chối với lý do mặc định, `decided_by` SYSTEM |
| 7. Bảo mật | Không token / token giả: 401; NV gọi API của Quản lý: 403; tự gắn `X-User-Role: MANAGER`: vẫn 403; `/internal` qua Gateway: 404; thiếu chỉ dẫn: 400 |
| Inventory dừng | Gateway trả 502 hoặc 504 theo dạng lỗi chung; Shipment vẫn trả lời |

Các bước có hạn (5, 6) hỏi lại mỗi giây thay vì chờ cố định, nên không phụ thuộc tốc độ máy.

`local.postman_environment.json` chứa địa chỉ Gateway và tài khoản demo trong `backend/services/auth/README.md`. Có thể mở cả hai file trong Postman để chạy từng request.
