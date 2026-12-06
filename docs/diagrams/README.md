# Tổng Hợp Toàn Bộ Sơ Đồ Phân Tích & Thiết Kế Hệ Thống

Thư mục này là trung tâm lưu trữ **toàn bộ hệ thống sơ đồ kiến trúc và thiết kế chuẩn hóa** cho báo cáo cuối kỳ môn **Kiến Trúc Hướng Dịch Vụ (SOA - 504070)** — Đề tài: **Hệ thống Logistics kho cấp quận/phường (Microservices)**.

Toàn bộ sơ đồ được đối chiếu trực tiếp với mã nguồn thực tế trong `backend/` (`gateway`, `auth`, `inventory`, `shipment`, `request`), `frontend/`, `docker-compose.yml` và `backend/monitoring/`.

---

## Danh mục tài liệu sơ đồ (Mermaid trực quan)

| STT | Tài liệu | Số lượng sơ đồ | Nội dung chi tiết |
| :---: | :--- | :---: | :--- |
| **1** | **[01-use-case-diagrams.md](01-use-case-diagrams.md)** | **6 sơ đồ** | **1 Use Case tổng thể** + **5 Use Case riêng cho từng service** (`Gateway`, `Auth`, `Inventory`, `Shipment`, `Request`), liệt kê đầy đủ 10 tác nhân (Con người, Thời gian/Workers, Prometheus/Docker và Liên service) kèm bảng ánh xạ Endpoint & RBAC. |
| **2** | **[02-erd-diagrams.md](02-erd-diagrams.md)** | **5 sơ đồ** | **1 ERD tổng thể (4 CSDL SQLite, 15 bảng)** phân biệt rõ khóa ngoại vật lý (nét liền) và tham chiếu ID liên service (nét đứt) + **4 ERD chi tiết từng CSDL** (`auth.db`, `inventory.db`, `shipment.db`, `request.db`). |
| **3** | **[03-architecture-diagrams.md](03-architecture-diagrams.md)** | **3 sơ đồ** | **Kiến trúc thành phần Microservices**, **Kiến trúc triển khai Docker Compose (8 containers trên `warehouse-net` + thứ tự `service_healthy`)**, và **Kiến trúc bảo mật phân quyền 2 lớp & chống giả mạo Header**. |
| **4** | **[04-sequence-diagrams.md](04-sequence-diagrams.md)** | **6 sơ đồ** | **SD-01** Đăng nhập & Bảo mật 2 lớp; **SD-02** Xe thả hàng & rời kho cập nhật tồn; **SD-03** Quản lý gán hàng & hạn 30s; **SD-04** NV có thẩm quyền gán 2p, Race Condition 409 & Tự duyệt; **SD-05** Yêu cầu xử lý, Treo 4h & Duyệt trừ tồn; **SD-06** Chịu lỗi liên service (Cooldown 502, Rollback 504 & `DecisionRetryWorker`). |

---

## Mã nguồn PlantUML (`.puml`) tương ứng

Bên cạnh các sơ đồ Mermaid hiển thị trực tiếp trên GitHub / VS Code / Markdown, thư mục [`src/`](src/) cung cấp các tệp nguồn PlantUML chuẩn UML 2.5 (cùng quy ước giao diện với [`docs/infra/diagrams/`](../infra/diagrams/) và [`docs/shipment/diagrams/`](../shipment/diagrams/)):

- [`src/uc-01-gateway.puml`](src/uc-01-gateway.puml) — Use Case riêng của API Gateway (`:8000`)
- [`src/uc-02-auth.puml`](src/uc-02-auth.puml) — Use Case riêng của Auth Service (`:8001`)
- [`src/uc-03-inventory.puml`](src/uc-03-inventory.puml) — Use Case riêng của Inventory Service (`:8002`)
- [`src/uc-04-shipment.puml`](src/uc-04-shipment.puml) — Use Case riêng của Shipment Service (`:8003`)
- [`src/uc-05-request.puml`](src/uc-05-request.puml) — Use Case riêng của Request Service (`:8004`)
- [`src/erd-inventory-request.puml`](src/erd-inventory-request.puml) — ERD chi tiết `inventory.db` & `request.db`
- [`src/seq-05-request-lifecycle.puml`](src/seq-05-request-lifecycle.puml) — Sequence Diagram vòng đời Yêu cầu xử lý & tích hợp Inventory

### Lệnh kết xuất ảnh PNG từ PlantUML (nếu cần chèn file Word / Slide)
```powershell
cd docs/diagrams/src
java -jar plantuml.jar -charset UTF-8 -Playout=smetana -Sdpi=150 -tpng -o ../img *.puml
```

---

## Liên kết với tài liệu chuyên sâu từng thành viên
- **Thành viên A (Trần Hồng Nhật Duy — Hạ tầng, Gateway, Auth):** [`docs/infra/README.md`](../infra/README.md)
- **Thành viên B (Phan Huy Bính — Shipment, State Machine, OOP):** [`docs/shipment/README.md`](../shipment/README.md)
- **Thành viên C (Nguyễn Đức Hiệu — Inventory & Request):** [`docs/BAO_CAO_NGHIEP_VU_HIEU.md`](../BAO_CAO_NGHIEP_VU_HIEU.md)
