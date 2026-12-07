# Phân hệ Quản lý Kho vận theo Kiến trúc Microservices

**Đồ án cuối kỳ, môn Kiến trúc Hướng Dịch vụ (SOA), mã môn 504070, học kỳ 1 năm học 2026–2027**

---

## Tóm tắt

Đồ án xây dựng phân hệ quản lý kho vận (logistics warehouse) theo kiến trúc microservices. Hệ thống gồm bốn service nghiệp vụ độc lập: xác thực, tồn kho, xe và gán hàng, yêu cầu xử lý. Bốn service đứng sau một API Gateway duy nhất. Mỗi service sở hữu một cơ sở dữ liệu SQLite riêng, và các service giao tiếp với nhau bằng REST đồng bộ. Gateway kiểm tra JWT và vai trò của người dùng trước khi chuyển tiếp yêu cầu. Toàn bộ hệ thống được đóng gói bằng Docker Compose, được giám sát bằng Prometheus và Grafana, và có thể mở ra Internet qua ngrok. Tài liệu này mô tả kiến trúc, cách cài đặt và chạy hệ thống lần đầu, cách cấu hình, kiểm thử và các tài liệu đi kèm.

**Từ khóa:** microservices, API Gateway, database per service, JWT, FastAPI, React, Docker Compose, Prometheus, Grafana.

---

## Mục lục

1. [Giới thiệu](#1-giới-thiệu)
2. [Kiến trúc hệ thống](#2-kiến-trúc-hệ-thống)
3. [Cấu trúc thư mục](#3-cấu-trúc-thư-mục)
4. [Yêu cầu môi trường](#4-yêu-cầu-môi-trường)
5. [Cài đặt và chạy lần đầu](#5-cài-đặt-và-chạy-lần-đầu)
6. [Sử dụng hệ thống](#6-sử-dụng-hệ-thống)
7. [Cấu hình](#7-cấu-hình)
8. [Phát triển trên máy (không dùng Docker)](#8-phát-triển-trên-máy-không-dùng-docker)
9. [Kiểm thử](#9-kiểm-thử)
10. [Xử lý sự cố thường gặp](#10-xử-lý-sự-cố-thường-gặp)
11. [Tài liệu dự án](#11-tài-liệu-dự-án)
12. [Nhóm thực hiện](#12-nhóm-thực-hiện)
13. [Giấy phép](#13-giấy-phép)

---

## 1. Giới thiệu

### 1.1. Bối cảnh

Một kho hàng cần theo dõi đồng thời hàng tồn, các lượt xe đến thả hàng và xe đi lấy hàng, việc gán hàng cho xe, và các yêu cầu xử lý hàng có vấn đề do nhân viên gửi lên. Nếu các chức năng này nằm trong một khối ứng dụng duy nhất, lỗi ở một chức năng có thể làm dừng cả hệ thống. Ngoài ra, các nhóm khó phát triển song song trên cùng một khối mã.

### 1.2. Mục tiêu

- Tách các nghiệp vụ thành những service độc lập, mỗi service sở hữu dữ liệu của mình.
- Có một cửa vào duy nhất (API Gateway) để xác thực và phân quyền tập trung.
- Hệ thống vẫn phục vụ được khi một service bị dừng.
- Triển khai và giám sát toàn hệ thống chỉ bằng một lệnh.

### 1.3. Phạm vi chức năng

| Service | Chức năng chính |
|---|---|
| **Auth** | Đăng nhập, cấp JWT, danh sách người dùng theo 3 vai trò: Quản lý kho, Nhân viên có thẩm quyền, Nhân viên kho |
| **Inventory** | Tồn thực tế, tồn dự đoán, giữ chỗ trọn gói khi gán hàng, nhập / xuất theo xe, cờ cảnh báo |
| **Shipment** | Xe và 7 trạng thái, lượt xe đến / đi, lần gán hàng có hạn xác nhận (30 giây) và hạn duyệt (2 phút) |
| **Request** | Yêu cầu xử lý với 4 trạng thái: Chờ xử lý, Treo (tối đa 4 giờ), Chấp thuận, Từ chối |

---

## 2. Kiến trúc hệ thống

### 2.1. Sơ đồ thành phần

![Sơ đồ thành phần](docs/system/img/component-system.png)

*Hình 1. Các thành phần của hệ thống và luồng gọi giữa chúng.*

| Thành phần | Cổng | Trách nhiệm | CSDL riêng |
|---|---|---|---|
| API Gateway | 8000 | Cửa vào duy nhất: kiểm JWT, kiểm vai trò, chuyển tiếp, phục vụ giao diện React | không |
| Auth | 8001 | Xác thực và người dùng | `auth.db` |
| Inventory | 8002 | Tồn kho và giữ chỗ | `inventory.db` |
| Shipment | 8003 | Xe, lượt xe, lần gán hàng | `shipment.db` |
| Request | 8004 | Yêu cầu xử lý | `request.db` |
| Prometheus | 9090 | Thu thập `/metrics` của 5 thành phần trên mỗi 5 giây | |
| Grafana | 3000 | 3 dashboard giám sát | |
| ngrok | 4040 (chỉ localhost) | Địa chỉ HTTPS công khai cho Gateway (tùy chọn) | |

### 2.2. Nguyên tắc thiết kế

1. **Database per service.** Mỗi service có một file SQLite riêng. Không service nào đọc CSDL của service khác, và liên kết giữa các CSDL chỉ là ID.
2. **Một cửa vào.** Frontend chỉ gọi `/api/*` của Gateway. Auth, Inventory, Shipment và Request không mở cổng ra máy; chúng chỉ nhận lời gọi trong mạng Docker `warehouse-net`.
3. **Giao tiếp đồng bộ bằng REST.** Shipment và Request gọi API nội bộ `/internal/*` của Inventory, kèm khóa dịch vụ `X-Internal-Key`. Gateway không cho phép gọi các đường dẫn này từ bên ngoài.
4. **Kiểm quyền hai lớp.** Gateway kiểm JWT và vai trò theo nhóm route. Mỗi service kiểm lại quyền theo từng thao tác.
5. **Chịu lỗi.** Khi một service dừng, Gateway trả 502 / 504 theo một dạng lỗi chung trong khoảng 2 giây. Các service còn lại vẫn trả lời bình thường.

### 2.3. Công nghệ sử dụng

| Lớp | Công nghệ |
|---|---|
| Backend | Python 3.12, FastAPI, Uvicorn, Pydantic, SQLite (WAL), APScheduler, PyJWT, bcrypt |
| Frontend | React 18, Vite 5, Ant Design 5, Axios |
| Triển khai | Docker, Docker Compose, ngrok |
| Giám sát | Prometheus, Grafana |
| Kiểm thử | pytest (từng service), Newman / Postman CLI (liên service) |

---

## 3. Cấu trúc thư mục

```
soa_final_Logistic/
├── docker-compose.yml        # toàn bộ hệ thống: 5 service, Prometheus, Grafana, ngrok
├── .env.example              # biến môi trường mẫu, sao chép thành .env
├── requirements.txt          # thư viện Python để chạy và kiểm thử trên máy
├── backend/
│   ├── gateway/              # API Gateway (cổng 8000), phục vụ luôn bản build frontend
│   ├── services/
│   │   ├── auth/             # Auth service (cổng 8001)
│   │   ├── inventory/        # Inventory service (cổng 8002)
│   │   ├── shipment/         # Shipment service (cổng 8003)
│   │   └── request/          # Request service (cổng 8004)
│   ├── monitoring/           # cấu hình Prometheus, datasource và 3 dashboard Grafana
│   └── seed/seed.json        # dữ liệu ban đầu dùng chung: người dùng, mặt hàng, xe
├── frontend/                 # React + Vite
├── tests/newman/             # kịch bản kiểm thử liên service qua Gateway
└── docs/                     # Use Case, ERD, sơ đồ, OpenAPI, báo cáo
```

---

## 4. Yêu cầu môi trường

| Phần mềm | Phiên bản | Khi nào cần |
|---|---|---|
| [Git](https://git-scm.com/) | bất kỳ | luôn cần |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | Docker Compose v2 trở lên (lệnh `docker compose`) | luôn cần, để chạy toàn hệ thống |
| [Python](https://www.python.org/downloads/) | ≥ 3.12 | chạy kiểm thử đơn vị, phát triển không dùng Docker |
| [Node.js](https://nodejs.org/) | ≥ 20 | phát triển frontend không dùng Docker |
| [Newman](https://www.npmjs.com/package/newman) hoặc [Postman CLI](https://learning.postman.com/docs/postman-cli/postman-cli-installation/) | Newman ≥ 6 | chạy kiểm thử liên service |
| Tài khoản [ngrok](https://dashboard.ngrok.com/) | gói miễn phí | chỉ khi muốn mở hệ thống ra Internet |

Các lệnh trong tài liệu này viết cho **PowerShell trên Windows**. Trên macOS hoặc Linux, dùng lệnh tương đương, ví dụ `cp` thay cho `Copy-Item`.

---

## 5. Cài đặt và chạy lần đầu

Chỉ cần Git và Docker Desktop. Docker tự build cả backend lẫn frontend, nên không phải cài Python hay Node.js cho bước này.

### Bước 1. Tải mã nguồn

```powershell
git clone https://github.com/JamesJoys-vie/soa_final_Logistic.git
```

```powershell
cd soa_final_Logistic
```

### Bước 2. Tạo file cấu hình `.env`

Sao chép file mẫu thành `.env` ở thư mục gốc, cạnh `docker-compose.yml`:

```powershell
Copy-Item .env.example .env
```

Mở `.env` và điền ba giá trị bắt buộc:

| Biến | Giá trị |
|---|---|
| `JWT_SECRET` | chuỗi ngẫu nhiên, ít nhất 32 byte |
| `INTERNAL_API_KEY` | chuỗi ngẫu nhiên |
| `GRAFANA_ADMIN_PASSWORD` | mật khẩu tùy chọn cho tài khoản `admin` của Grafana |

Tạo một chuỗi ngẫu nhiên (chạy hai lần, mỗi lần cho một biến):

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Nếu máy chưa có Python, có thể dùng PowerShell:

```powershell
$b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
```

File `.env` chứa khóa bí mật và đã có trong `.gitignore`. Không commit file này.

### Bước 3. Chọn có dùng ngrok hay không

- **Không dùng ngrok** (chỉ chạy trên máy): để trống dòng `COMPOSE_PROFILES=` trong `.env`.
- **Dùng ngrok**: điền `NGROK_AUTHTOKEN` (lấy tại [dashboard.ngrok.com](https://dashboard.ngrok.com/get-started/your-authtoken)) và giữ `COMPOSE_PROFILES=ngrok`.

### Bước 4. Build và khởi động

Mở Docker Desktop và đợi Docker sẵn sàng, rồi chạy:

```powershell
docker compose up --build -d
```

Lần đầu Docker phải tải image và cài thư viện, nên mất khoảng 3–10 phút tùy mạng. Các lần sau nhanh hơn nhiều.

### Bước 5. Kiểm tra hệ thống đã sẵn sàng

```powershell
docker compose ps
```

Mọi container phải có trạng thái `healthy`. Thứ tự khởi động theo healthcheck: Shipment và Request chờ Inventory, Gateway chờ cả 4 service, Prometheus chờ Gateway, Grafana chờ Prometheus. Nếu có container báo lỗi, xem log của nó:

```powershell
docker compose logs gateway
```

### Bước 6. Mở ứng dụng và đăng nhập

Mở http://localhost:8000 và đăng nhập bằng một trong các tài khoản demo ở [mục 6.2](#62-tài-khoản-demo), ví dụ `manager` / `Manager@2026`.

### Bước 7. Dừng hệ thống

```powershell
docker compose down
```

Dữ liệu nghiệp vụ không được giữ lại sau khi dừng (xem [mục 6.3](#63-dữ-liệu-và-khôi-phục-về-trạng-thái-ban-đầu)). Riêng Grafana giữ trạng thái của mình trong volume `grafana-data`; các dashboard luôn được nạp lại từ `backend/monitoring`.

---

## 6. Sử dụng hệ thống

### 6.1. Các địa chỉ

| Địa chỉ | Nội dung |
|---|---|
| http://localhost:8000 | Ứng dụng web |
| http://localhost:9090 | Prometheus |
| http://localhost:3000 | Grafana: tài khoản `admin`, mật khẩu là `GRAFANA_ADMIN_PASSWORD`; 3 dashboard nằm trong thư mục "Warehouse" |
| http://localhost:4040 | ngrok: địa chỉ công khai của Gateway (chỉ khi bật profile `ngrok`) |

Địa chỉ ngrok cũng được in trong `docker compose logs ngrok`. Với gói ngrok miễn phí, lần đầu mở địa chỉ công khai bằng trình duyệt sẽ gặp trang cảnh báo ERR_NGROK_6024: bấm **Visit Site** một lần là vào được ứng dụng.

### 6.2. Tài khoản demo

Các tài khoản được nạp từ `backend/seed/seed.json`. Đây là mật khẩu demo, không dùng cho hệ thống thật.

| Tên đăng nhập | Mật khẩu | Vai trò | Các trang được thấy |
|---|---|---|---|
| `manager` | `Manager@2026` | Quản lý kho | Tồn kho, Yêu cầu, Lượt xe đến / đi, Trạng thái xe, Gán hàng, Hộp thư duyệt |
| `authorized_staff` | `Staff@2026` | Nhân viên có thẩm quyền | Tồn kho, Yêu cầu, Trạng thái xe, Gán hàng, Lần gán của tôi |
| `staff` | `Employee@2026` | Nhân viên kho | Tồn kho, Yêu cầu |

### 6.3. Dữ liệu và khôi phục về trạng thái ban đầu

Thư mục `/data` chứa file SQLite của mỗi service, và trong Docker Compose nó là một tmpfs (nằm trong RAM). Vì vậy mỗi khi container dừng, dữ liệu bị xóa, và lần khởi động sau service nạp lại dữ liệu ban đầu từ `backend/seed/seed.json`. Hệ thống quay về trạng thái ban đầu sau mỗi lần:

- `docker compose restart`
- `docker compose down` rồi `docker compose up -d`
- `docker compose stop` rồi `docker compose up -d`

Khi chỉ restart một service, ví dụ `docker compose restart inventory`, chỉ service đó quay về dữ liệu ban đầu. Dữ liệu giữa các service khi đó có thể lệch nhau, nên khi cần dữ liệu nhất quán hãy restart cả hệ thống.

### 6.4. Rút ngắn các hạn thời gian khi demo

Đổi giá trị trong `.env`, ví dụ để hạn Treo là 1 phút thay vì 4 giờ:

```
REQUEST_SUSPEND_TTL_SEC=60
```

Sau đó chạy lại để Compose tạo lại các container có cấu hình thay đổi:

```powershell
docker compose up -d
```

Hạn mới áp dụng cho các lần gán và các lần Treo tạo sau đó.

---

## 7. Cấu hình

Toàn bộ hệ thống đọc một file `.env` ở thư mục gốc.

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `JWT_SECRET` | (bắt buộc) | Khóa ký JWT, ít nhất 32 byte; dùng chung cho Auth, Gateway, Shipment |
| `INTERNAL_API_KEY` | (bắt buộc) | Khóa cho API nội bộ của Inventory (`X-Internal-Key`) |
| `GRAFANA_ADMIN_PASSWORD` | (bắt buộc) | Mật khẩu tài khoản `admin` của Grafana |
| `COMPOSE_PROFILES` | `ngrok` | Để `ngrok` thì chạy cả container ngrok; để trống thì không |
| `NGROK_AUTHTOKEN` | | Token ngrok, cần khi bật profile `ngrok` |
| `JWT_TTL_SEC` | `28800` | Thời hạn đăng nhập (8 giờ) |
| `ASSIGN_CONFIRM_TTL_SEC` | `30` | Hạn Quản lý xác nhận lần gán của chính mình |
| `ASSIGN_APPROVAL_TTL_SEC` | `120` | Hạn Quản lý duyệt lần gán của Nhân viên có thẩm quyền; quá hạn thì tự chấp thuận |
| `REQUEST_SUSPEND_TTL_SEC` | `14400` | Hạn Treo yêu cầu xử lý (4 giờ); quá hạn thì tự từ chối |
| `GRAFANA_PORT` | `3000` | Cổng Grafana trên máy (trùng cổng của Vite dev server) |

Gateway còn có các biến `HTTP_TIMEOUT_SEC`, `CONNECT_TIMEOUT_SEC`, `UPSTREAM_COOLDOWN_SEC`. Giá trị mặc định đã phù hợp; chi tiết xem [README của Gateway](backend/gateway/README.md).

---

## 8. Phát triển trên máy (không dùng Docker)

Cách này dùng khi sửa mã và muốn chạy nhanh từng phần.

### 8.1. Môi trường Python

Ở thư mục gốc:

```powershell
python -m venv .venv
```

```powershell
.\.venv\Scripts\python -m pip install -r requirements.txt
```

`requirements.txt` ở thư mục gốc gồm thư viện của Gateway, 4 service, pytest và ruff. Mỗi Docker image chỉ cài file `requirements.txt` riêng của service đó.

### 8.2. Chạy các service

Mỗi service có hướng dẫn riêng:

- [Auth](backend/services/auth/README.md)
- [API Gateway](backend/gateway/README.md)
- [Shipment](backend/services/shipment/HUONG_DAN_CHAY.md)
- [Inventory và Request](docs/BAO_CAO_NGHIEP_VU_HIEU.md), mục 6.2

Auth, Gateway và Shipment phải dùng cùng một `JWT_SECRET`. Inventory, Shipment và Request phải dùng cùng một `INTERNAL_API_KEY`. Inventory và Request đọc các khóa này từ `backend/.env`, là một bản sao của `.env.example`.

### 8.3. Chạy frontend

```powershell
cd frontend
```

```powershell
npm ci
```

```powershell
npm run dev
```

Vite chạy ở http://localhost:3000 và chuyển các lời gọi `/api` tới Gateway ở cổng 8000. Nếu Grafana trong Docker đang chiếm cổng 3000, hãy đổi `GRAFANA_PORT` trong `.env`.

---

## 9. Kiểm thử

### 9.1. Kiểm thử đơn vị và tích hợp của từng service

Cần môi trường Python ở [mục 8.1](#81-môi-trường-python). Chạy từ thư mục gốc:

```powershell
$py = (Resolve-Path .venv\Scripts\python.exe).Path; foreach ($d in 'backend\gateway','backend\services\auth','backend\services\inventory','backend\services\request','backend\services\shipment') { Push-Location $d; & $py -m pytest -q; Pop-Location }
```

Hoặc chạy từng service, đứng trong thư mục của service đó:

```powershell
python -m pytest
```

### 9.2. Kiểm thử liên service

Kịch bản demo chạy qua Gateway trên hệ thống Docker thật (cần Newman hoặc Postman CLI):

```powershell
.\tests\newman\run.ps1 -ResetData
```

Script tự rút ngắn các hạn thời gian trong lúc chạy, thử cả trường hợp Inventory bị dừng, rồi trả lại giá trị trong `.env` khi xong. Kết quả JUnit nằm trong `tests/newman/results/`. Chi tiết kịch bản xem [tests/newman/README.md](tests/newman/README.md). Dùng Postman CLI thay Newman bằng cách thêm `-Runner postman`.

---

## 10. Xử lý sự cố thường gặp

| Hiện tượng | Nguyên nhân và cách khắc phục |
|---|---|
| `Set JWT_SECRET in .env ...` khi chạy `docker compose` | Chưa tạo `.env` hoặc chưa điền biến bắt buộc. Làm lại [bước 2](#bước-2-tạo-file-cấu-hình-env). |
| `error during connect` / `cannot find the file specified` | Docker Desktop chưa chạy. Mở Docker Desktop và đợi trạng thái "Engine running". |
| `port is already allocated` (8000, 9090 hoặc 3000) | Có chương trình khác đang dùng cổng đó. Tắt chương trình đó, hoặc đổi `GRAFANA_PORT` nếu xung đột ở cổng 3000. |
| Container ngrok khởi động lại liên tục | `NGROK_AUTHTOKEN` sai hoặc trống. Điền token đúng, hoặc để trống `COMPOSE_PROFILES`. |
| Trang ERR_NGROK_6024 khi mở địa chỉ ngrok | Trang cảnh báo của gói miễn phí. Bấm **Visit Site**. |
| Đăng nhập được nhưng dữ liệu giữa các trang không khớp | Một service vừa được restart riêng. Chạy `docker compose restart` để đưa cả hệ thống về dữ liệu ban đầu. |
| Ký tự lạ như `Γöö` khi chạy kiểm thử trong Windows PowerShell 5.1 | Console đang dùng code page cũ. `run.ps1` đã tự xử lý; với lệnh khác, chạy `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8`. |

---

## 11. Tài liệu dự án

| Tài liệu | Nội dung |
|---|---|
| [docs/BAO_CAO_HA_TANG_DUY.md](docs/BAO_CAO_HA_TANG_DUY.md) | Báo cáo hạ tầng: kiến trúc, bảo mật, triển khai, giám sát, kiểm thử |
| [docs](docs/README.md) | Quy ước đặt tên và danh mục mọi sơ đồ, theo từng service |
| [docs/system](docs/system/README.md) | Kiến trúc tổng thể, ERD 4 CSDL, Use Case tổng thể, OpenAPI của Gateway |
| [docs/gateway](docs/gateway/README.md) | API Gateway: Use Case, thành phần, hoạt động chuyển tiếp, trạng thái service phía sau |
| [docs/auth](docs/auth/README.md) | Auth Service: Use Case, thành phần, ERD, tuần tự đăng nhập, OpenAPI |
| [docs/inventory](docs/inventory/README.md) | Inventory Service: Use Case, thành phần, ERD, trạng thái giữ chỗ, sơ đồ tuần tự |
| [docs/request](docs/request/README.md) | Request Service: Use Case, thành phần, ERD, trạng thái yêu cầu, sơ đồ tuần tự |
| [docs/shipment](docs/shipment/README.md) | Phân tích và thiết kế Shipment: Use Case, ERD, máy trạng thái, sơ đồ tuần tự, sơ đồ lớp, OpenAPI |
| [docs/BAO_CAO_NGHIEP_VU_HIEU.md](docs/BAO_CAO_NGHIEP_VU_HIEU.md) | Báo cáo nghiệp vụ Inventory và Request |
| [docs/wireframes](docs/wireframes/README.md) | Wireframe giao diện |
| [backend/monitoring](backend/monitoring/README.md) | Prometheus, Grafana và 3 dashboard |
| [tests/newman](tests/newman/README.md) | Kịch bản kiểm thử liên service |

---

## 12. Nhóm thực hiện

| Thành viên | Phụ trách |
|---|---|
| Trần Hồng Nhật Duy | Hạ tầng: Auth Service, API Gateway, khung frontend, Docker Compose, ngrok, Prometheus, Grafana, kiểm thử liên service |
| Phan Huy Bính (524H0081) | Shipment Service: xe, lượt xe, gán hàng và giao diện tương ứng |
| Hiệu | Inventory Service và Request Service, giao diện Tồn kho và Yêu cầu xử lý |

---

## 13. Giấy phép

Phát hành theo giấy phép MIT. Xem file [LICENSE](LICENSE).
