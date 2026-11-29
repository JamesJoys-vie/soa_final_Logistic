# soa_final_Logistic
A Final project that represent a Logistic Management subsystem applying Microservices Architecture

## Cấu trúc thư mục

```
soa_final_Logistic/
├── backend/
│   ├── services/
│   │   ├── inventory/     # Inventory service (FastAPI, cổng 8002)
│   │   ├── shipment/      # Shipment service (FastAPI, cổng 8003)
│   │   ├── request/       # Request service (FastAPI, cổng 8004)
│   │   └── conftest.py    # pytest dùng chung khi chạy test nhiều service một lúc
│   ├── seed/seed.json     # dữ liệu seed dùng chung cho Inventory và Shipment
│   └── .env.example       # biến môi trường mẫu của backend
├── frontend/              # React (JavaScript) + Vite
└── docs/                  # Use Case, ERD, sơ đồ, OpenAPI, báo cáo
```

File SQLite của từng service được tạo trong `backend/data/<service>/` khi chạy trên máy (không commit).
