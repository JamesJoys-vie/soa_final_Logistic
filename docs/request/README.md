# Request Service

Người thực hiện: Nguyễn Đức Hiệu. Mã nguồn: [backend/services/request](../../backend/services/request).
Mô tả nghiệp vụ và từ điển dữ liệu: [báo cáo nghiệp vụ](../BAO_CAO_NGHIEP_VU_HIEU.md), mục 2 và 3.2.

| Sơ đồ | Nguồn |
|---|---|
| [Use Case](#use-case) | [use-case-request.puml](diagrams/use-case-request.puml) |
| [Thành phần](#thành-phần) | [component-request.puml](diagrams/component-request.puml) |
| [ERD](#erd) | [erd-request.puml](diagrams/erd-request.puml) (sinh tự động) |
| [Trạng thái yêu cầu](#trạng-thái-yêu-cầu) | [state-request.puml](diagrams/state-request.puml) |
| [SD-1. Tạo, treo, chấp thuận](#sd-1-tạo-treo-chấp-thuận) | [sequence-01-handle-request.puml](diagrams/sequence-01-handle-request.puml) |
| [SD-2. Tự động từ chối khi hết hạn Treo](#sd-2-tự-động-từ-chối-khi-hết-hạn-treo) | [sequence-02-auto-reject.puml](diagrams/sequence-02-auto-reject.puml) |

## Use Case

UC-R01 đến UC-R06 giữ số của [use case tổng thể](../system/use-case.md); UC-R07, UC-R08 là mã mới.

![Use Case của Request](img/use-case-request.png)

## Thành phần

![Thành phần của Request](img/component-request.png)

## ERD

Sinh từ `init.sql` bằng [erd_from_schema.py](../system/diagrams/erd_from_schema.py), đừng sửa tay `erd-request.puml`.

![ERD request.db](img/erd-request.png)

## Trạng thái yêu cầu

![Trạng thái yêu cầu](img/state-request.png)

## SD-1. Tạo, treo, chấp thuận

![SD-1](img/sequence-01-handle-request.png)

## SD-2. Tự động từ chối khi hết hạn Treo

![SD-2](img/sequence-02-auto-reject.png)
