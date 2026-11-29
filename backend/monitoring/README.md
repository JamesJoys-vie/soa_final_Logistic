# Giám sát: Prometheus và Grafana

Chạy cùng `docker compose up`. Prometheus: http://localhost:9090. Grafana: http://localhost:3000 (tài khoản `admin`, mật khẩu là `GRAFANA_ADMIN_PASSWORD` trong `.env`).

```
prometheus/prometheus.yml            lấy /metrics của 5 service mỗi 5 giây
grafana/provisioning/datasources/    Prometheus là datasource mặc định (uid "prometheus")
grafana/provisioning/dashboards/     nạp mọi file trong grafana/dashboards/ vào thư mục "Warehouse"
grafana/dashboards/*.json            3 dashboard
```

Dashboard được nạp từ file JSON khi Grafana khởi động (và mỗi 30 giây). Sửa trên giao diện Grafana sẽ không được lưu: muốn đổi thì sửa file JSON trong repo.

## 3 dashboard

| Dashboard | Nội dung | Metric |
|---|---|---|
| 1. Tổng quan dịch vụ | Request/giây, tỉ lệ lỗi và độ trễ p95 theo service; service nào đang UP | `gateway_upstream_request_duration_seconds`, `inter_service_errors_total{job="gateway"}`, `gateway_rejected_total`, `up` |
| 2. Nghiệp vụ kho | Xe theo trạng thái, tồn theo danh mục, lần gán theo trạng thái, giữ chỗ thất bại, yêu cầu theo trạng thái, tự động từ chối | `vehicles_by_status`, `stock_on_hand`, `assignments_total`, `reservation_failures_total`, `requests_by_status`, `requests_auto_rejected_total` |
| 3. Sức khỏe liên service | Lỗi khi service gọi nhau, request bị Gateway chặn, lịch sử lên/xuống | `inter_service_errors_total`, `gateway_rejected_total`, `up` |

## Ghi chú về cách đo

- **Lưu lượng, lỗi và p95 đo tại Gateway.** Inventory và Request chỉ đếm request (`http_requests_total`), không có histogram thời gian, nên không tính được p95 từ chính service. Gateway ghi `gateway_upstream_request_duration_seconds{target, status}` cho mọi request chuyển tới từng service, nên cả 4 service được đo cùng một cách.
- **Tỉ lệ lỗi tính cả lời gọi không có phản hồi.** Histogram chỉ ghi khi service trả lời. Khi service quá hạn hoặc không gọi được (Gateway trả 502/504), chỉ `inter_service_errors_total{job="gateway"}` tăng. Vì vậy tỉ lệ lỗi = lỗi / (phản hồi + lỗi − phản hồi 5xx).
- **Counter tính từ lúc service khởi động.** `assignments_total`, `reservation_failures_total`, `requests_auto_rejected_total` và `inter_service_errors_total` về 0 khi container khởi động lại.
- **Series chỉ xuất hiện sau lỗi đầu tiên.** Gateway tạo sẵn `inter_service_errors_total` ở 0 cho cả 4 service; Shipment và Request chỉ có series này sau khi gọi Inventory lỗi lần đầu.
- `stock_on_hand` và `requests_by_status` được cập nhật mỗi lần `/health` chạy (Docker gọi mỗi 10 giây).
