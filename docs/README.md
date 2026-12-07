# Tài liệu và sơ đồ

## Quy ước

- Mỗi phần có một thư mục `docs/<phần>/`: trang `.md`, nguồn PlantUML trong `diagrams/`, ảnh PNG cùng tên trong `img/`.
- Tên sơ đồ: `<loại>-<chủ đề>`, cũng là tên sau `@startuml` (PlantUML đặt tên ảnh theo tên này).
  Loại: `use-case`, `component`, `class`, `erd`, `state`, `sequence-NN` (đánh số theo thứ tự đọc), `activity`, `deployment`.
- Sơ đồ phạm vi toàn hệ thống mang chủ đề `system`, ví dụ `erd-system`, `component-system`.
- Xuất lại ảnh, trong thư mục `diagrams` của phần đó:
  `java -jar plantuml.jar -charset UTF-8 -Playout=smetana -Sdpi=110 -tpng -o ../img *.puml`

| Thư mục | Nội dung |
|---|---|
| [system](system/README.md) | Kiến trúc, triển khai, ERD 4 CSDL, Use Case tổng thể, OpenAPI của Gateway |
| [gateway](gateway/README.md) | API Gateway |
| [auth](auth/README.md) | Auth Service |
| [inventory](inventory/README.md) | Inventory Service |
| [shipment](shipment/README.md) | Shipment Service |
| [request](request/README.md) | Request Service |
| [BAO_CAO_NGHIEP_VU_HIEU.md](BAO_CAO_NGHIEP_VU_HIEU.md) | Báo cáo nghiệp vụ Inventory và Request: đặc tả, từ điển dữ liệu (sơ đồ Mermaid) |
| [wireframes](wireframes/README.md) | Wireframe giao diện |

## Danh mục sơ đồ

| Phần | Use Case | Thành phần / lớp | ERD | Trạng thái | Tuần tự / hoạt động |
|---|---|---|---|---|---|
| [Toàn hệ thống](system/README.md) | [use-case-system](system/img/use-case-system.png) | [component-system](system/img/component-system.png), [deployment-compose](system/img/deployment-compose.png) | [erd-system](system/img/erd-system.png) | | [sequence-01-login-and-call](system/img/sequence-01-login-and-call.png), [sequence-02-service-down](system/img/sequence-02-service-down.png) |
| [API Gateway](gateway/README.md) | [use-case-gateway](gateway/img/use-case-gateway.png) | [component-gateway](gateway/img/component-gateway.png) | không có CSDL | [state-upstream](gateway/img/state-upstream.png) | [activity-proxy](gateway/img/activity-proxy.png); dùng chung 2 sơ đồ tuần tự của hệ thống |
| [Auth](auth/README.md) | [use-case-auth](auth/img/use-case-auth.png) | [component-auth](auth/img/component-auth.png) | [erd-auth](auth/img/erd-auth.png) | không có (tài khoản không đổi trạng thái) | [sequence-01-login](auth/img/sequence-01-login.png) |
| [Inventory](inventory/README.md) | [use-case-inventory](inventory/img/use-case-inventory.png) | [component-inventory](inventory/img/component-inventory.png) | [erd-inventory](inventory/img/erd-inventory.png) | [state-reservation](inventory/img/state-reservation.png) | [sequence-01-reservation](inventory/img/sequence-01-reservation.png), [sequence-02-stock-events](inventory/img/sequence-02-stock-events.png) |
| [Request](request/README.md) | [use-case-request](request/img/use-case-request.png) | [component-request](request/img/component-request.png) | [erd-request](request/img/erd-request.png) | [state-request](request/img/state-request.png) | [sequence-01-handle-request](request/img/sequence-01-handle-request.png), [sequence-02-auto-reject](request/img/sequence-02-auto-reject.png) |
| [Shipment](shipment/README.md) | [use-case-shipment](shipment/img/use-case-shipment.png) | [component-shipment](shipment/img/component-shipment.png), [class-domain](shipment/img/class-domain.png), [class-layers](shipment/img/class-layers.png) | [erd-shipment](shipment/img/erd-shipment.png) | [state-vehicle](shipment/img/state-vehicle.png), [state-assignment](shipment/img/state-assignment.png) | [sequence-01-manager](shipment/img/sequence-01-manager.png), [sequence-02-race](shipment/img/sequence-02-race.png), [sequence-03-vehicle](shipment/img/sequence-03-vehicle.png), [sequence-04-inventory-down](shipment/img/sequence-04-inventory-down.png), [activity-assign](shipment/img/activity-assign.png) |
