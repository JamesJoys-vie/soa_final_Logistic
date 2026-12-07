# Inventory Service

Người thực hiện: Nguyễn Đức Hiệu. Mã nguồn: [backend/services/inventory](../../backend/services/inventory).
Mô tả nghiệp vụ và từ điển dữ liệu: [báo cáo nghiệp vụ](../BAO_CAO_NGHIEP_VU_HIEU.md), mục 2 và 3.1.

| Sơ đồ | Nguồn |
|---|---|
| [Use Case](#use-case) | [use-case-inventory.puml](diagrams/use-case-inventory.puml) |
| [Thành phần](#thành-phần) | [component-inventory.puml](diagrams/component-inventory.puml) |
| [ERD](#erd) | [erd-inventory.puml](diagrams/erd-inventory.puml) (sinh tự động) |
| [Trạng thái giữ chỗ](#trạng-thái-giữ-chỗ) | [state-reservation.puml](diagrams/state-reservation.puml) |
| [SD-1. Giữ chỗ, chốt, nhả](#sd-1-giữ-chỗ-chốt-nhả) | [sequence-01-reservation.puml](diagrams/sequence-01-reservation.puml) |
| [SD-2. Tồn kho đổi theo sự kiện](#sd-2-tồn-kho-đổi-theo-sự-kiện) | [sequence-02-stock-events.puml](diagrams/sequence-02-stock-events.puml) |

## Use Case

UC-I01 đến UC-I05 giữ số của [use case tổng thể](../system/use-case.md); UC-I03a, UC-I06, UC-I07 là mã mới.

![Use Case của Inventory](img/use-case-inventory.png)

## Thành phần

![Thành phần của Inventory](img/component-inventory.png)

## ERD

Sinh từ `init.sql` bằng [erd_from_schema.py](../system/diagrams/erd_from_schema.py), đừng sửa tay `erd-inventory.puml`.

![ERD inventory.db](img/erd-inventory.png)

## Trạng thái giữ chỗ

Tồn khả dụng = `on_hand - allocated - reserved`. Giữ chỗ trọn gói: thiếu một dòng thì không giữ dòng nào.

![Trạng thái giữ chỗ](img/state-reservation.png)

## SD-1. Giữ chỗ, chốt, nhả

![SD-1](img/sequence-01-reservation.png)

## SD-2. Tồn kho đổi theo sự kiện

![SD-2](img/sequence-02-stock-events.png)
