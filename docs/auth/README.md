# Auth Service

Người thực hiện: Trần Hồng Nhật Duy. Mã nguồn: [backend/services/auth](../../backend/services/auth/README.md).

| Tài liệu | Nội dung |
|---|---|
| [erd.md](erd.md) | ERD `auth.db` (bảng `users`), từ điển dữ liệu |
| [openapi.json](openapi.json) | Hợp đồng API của Auth Service |
| `diagrams/`, `img/` | Nguồn PlantUML và ảnh xuất ra |

| Sơ đồ | Nguồn |
|---|---|
| [Use Case](#use-case) | [use-case-auth.puml](diagrams/use-case-auth.puml) |
| [Thành phần](#thành-phần) | [component-auth.puml](diagrams/component-auth.puml) |
| [ERD](erd.md) | [erd-auth.puml](diagrams/erd-auth.puml) (sinh tự động) |
| [SD-1. Đăng nhập và đọc thông tin tài khoản](#sd-1-đăng-nhập-và-đọc-thông-tin-tài-khoản) | [sequence-01-login.puml](diagrams/sequence-01-login.puml) |

Sơ đồ dùng chung có Auth: [use case tổng thể](../system/use-case.md), [đăng nhập rồi gọi một service](../system/architecture.md#một-lời-gọi-đi-qua-hệ-thống).

`erd-auth.puml` và `openapi.json` được sinh tự động, đừng sửa tay: xem [docs/system/README.md](../system/README.md#xuất-lại).

## Use Case

UC-A01, UC-A02 giữ số của [use case tổng thể](../system/use-case.md); UC-A01a, UC-A03 đến UC-A05 là mã mới.

![Use Case của Auth](img/use-case-auth.png)

## Thành phần

![Thành phần của Auth](img/component-auth.png)

## SD-1. Đăng nhập và đọc thông tin tài khoản

![SD-1](img/sequence-01-login.png)
