# API Gateway

Người thực hiện: Trần Hồng Nhật Duy. Mã nguồn: [backend/gateway](../../backend/gateway/README.md).
Gateway không có CSDL nên không có ERD. Bảng định tuyến và phân quyền: [kiến trúc hệ thống](../system/architecture.md). Hợp đồng API: [openapi-gateway.json](../system/openapi-gateway.json).

| Sơ đồ | Nguồn |
|---|---|
| [Use Case](#use-case) | [use-case-gateway.puml](diagrams/use-case-gateway.puml) |
| [Thành phần](#thành-phần) | [component-gateway.puml](diagrams/component-gateway.puml) |
| [Hoạt động: chuyển tiếp một yêu cầu](#hoạt-động-chuyển-tiếp-một-yêu-cầu) | [activity-proxy.puml](diagrams/activity-proxy.puml) |
| [Trạng thái của một service phía sau](#trạng-thái-của-một-service-phía-sau) | [state-upstream.puml](diagrams/state-upstream.puml) |

Sơ đồ tuần tự dùng chung: [đăng nhập rồi gọi một service](../system/img/sequence-01-login-and-call.png), [một service ngừng hoạt động](../system/img/sequence-02-service-down.png).

## Use Case

UC-G01 đến UC-G07 là mã mới, chỉ có trong sơ đồ này.

![Use Case của Gateway](img/use-case-gateway.png)

## Thành phần

![Thành phần của Gateway](img/component-gateway.png)

## Hoạt động: chuyển tiếp một yêu cầu

Thứ tự kiểm tra: tuyến (404), JWT (401), vai trò (403), kích thước body 1 MB (413), service đang trong thời gian chờ (502). Sau đó Gateway bỏ các header người dùng tự gửi, gắn `X-User-Name`, `X-User-Role` từ JWT, gọi service và thử lại một lần nếu không kết nối được.

![Hoạt động chuyển tiếp](img/activity-proxy.png)

## Trạng thái của một service phía sau

Mỗi service phía sau có một bộ đếm thời gian chờ 10 giây trong Gateway; trong thời gian đó Gateway trả 502 ngay mà không gọi.

![Trạng thái service phía sau](img/state-upstream.png)
