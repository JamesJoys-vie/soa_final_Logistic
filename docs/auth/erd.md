# ERD Auth

Người thực hiện: Trần Hồng Nhật Duy

Sinh từ `backend/services/auth/init.sql` bằng [`erd_from_schema.py`](../system/diagrams/erd_from_schema.py), cùng lần với [ERD tổng thể](../system/erd.md).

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
