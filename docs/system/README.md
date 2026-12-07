# Hạ tầng và kiến trúc tổng thể

Người thực hiện: Trần Hồng Nhật Duy. Mã nguồn: [Auth](../../backend/services/auth/README.md), [API Gateway](../../backend/gateway/README.md), [giám sát](../../backend/monitoring/README.md), [kiểm thử liên service](../../tests/newman/README.md), [docker-compose.yml](../../docker-compose.yml).

| Tài liệu | Nội dung |
|---|---|
| [BAO_CAO_HA_TANG_DUY.md](../BAO_CAO_HA_TANG_DUY.md) | Báo cáo: kiến trúc, bảo mật, triển khai, giám sát, kiểm thử |
| [architecture.md](architecture.md) | Sơ đồ thành phần, triển khai Docker Compose, 2 sơ đồ tuần tự |
| [erd.md](erd.md) | ERD tổng thể 4 CSDL (15 bảng), liên kết giữa các service, CSDL Auth |
| [use-case.md](use-case.md) | Use Case của 3 vai trò (bản nháp, chờ nhóm thống nhất) |
| [openapi-gateway.json](openapi-gateway.json) | Mọi API frontend gọi, tại `/api/...` của Gateway, kèm vai trò và lỗi |
| [openapi-auth.json](openapi-auth.json) | Hợp đồng API của Auth Service |
| `diagrams/`, `img/` | Nguồn PlantUML và ảnh xuất ra |

## Xuất lại

Ảnh, trong thư mục `diagrams` (cần [PlantUML](https://github.com/plantuml/plantuml/releases) và Java, giống Shipment):

```powershell
java -jar plantuml.jar -charset UTF-8 -Playout=smetana -Sdpi=110 -tpng -o ../img *.puml
```

ERD được sinh từ `init.sql` của các service; chạy ở thư mục gốc trước khi xuất ảnh:

```powershell
python docs/infra/diagrams/erd_from_schema.py
```

OpenAPI, ở `backend/gateway`, với Python đã cài requirements của Gateway và 4 service:

```powershell
python -m dev.export_openapi
```
