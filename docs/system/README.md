# Hạ tầng và kiến trúc tổng thể

Người thực hiện: Trần Hồng Nhật Duy. Mã nguồn: [Auth](../../backend/services/auth/README.md), [API Gateway](../../backend/gateway/README.md), [giám sát](../../backend/monitoring/README.md), [kiểm thử liên service](../../tests/newman/README.md), [docker-compose.yml](../../docker-compose.yml).

| Tài liệu | Nội dung |
|---|---|
| [BAO_CAO_HA_TANG_DUY.md](../BAO_CAO_HA_TANG_DUY.md) | Báo cáo: kiến trúc, bảo mật, triển khai, giám sát, kiểm thử |
| [architecture.md](architecture.md) | Sơ đồ thành phần, triển khai Docker Compose, 2 sơ đồ tuần tự |
| [erd.md](erd.md) | ERD tổng thể 4 CSDL (15 bảng), liên kết giữa các service |
| [use-case.md](use-case.md) | Use Case của 3 vai trò (bản nháp, chờ nhóm thống nhất) |
| [openapi-gateway.json](openapi-gateway.json) | Mọi API frontend gọi, tại `/api/...` của Gateway, kèm vai trò và lỗi |
| [../auth](../auth/README.md) | Tài liệu riêng của Auth Service: ERD `auth.db`, OpenAPI |
| `diagrams/`, `img/` | Nguồn PlantUML và ảnh xuất ra |

Danh mục mọi sơ đồ của repo: [docs/README.md](../README.md).

## Xuất lại

Ảnh, trong thư mục `diagrams` (cần [PlantUML](https://github.com/plantuml/plantuml/releases) và Java, giống Shipment):

```powershell
java -jar plantuml.jar -charset UTF-8 -Playout=smetana -Sdpi=110 -tpng -o ../img *.puml
```

ERD được sinh từ `init.sql` của các service (ghi `erd-system.puml` ở đây, và `erd-auth.puml`, `erd-inventory.puml`, `erd-request.puml` vào `docs/<service>/diagrams`); chạy ở thư mục gốc trước khi xuất ảnh ở các thư mục đó:

```powershell
python docs/system/diagrams/erd_from_schema.py
```

OpenAPI (ghi `openapi-gateway.json` ở đây và `docs/auth/openapi.json`), ở `backend/gateway`, với Python đã cài requirements của Gateway và 4 service:

```powershell
python -m dev.export_openapi
```
