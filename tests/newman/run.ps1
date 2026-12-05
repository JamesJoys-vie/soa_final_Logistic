# Chạy kịch bản demo qua API Gateway bằng Newman (hoặc Postman CLI).
#   .\tests\newman\run.ps1                 dùng dữ liệu hiện có
#   .\tests\newman\run.ps1 -ResetData      xóa backend/data trước, chạy từ seed (nên dùng khi chạy nhiều lần)
#   .\tests\newman\run.ps1 -Runner postman dùng Postman CLI thay cho Newman
#
# Script rút ngắn các hạn cho lần chạy (xác nhận 5 giây, duyệt 8 giây, Treo 10 giây), chạy thư mục "Kịch bản demo",
# rồi dừng container inventory để chạy thư mục "Inventory dừng" (502 / 504), cuối cùng bật lại inventory
# và trả các hạn về giá trị trong .env. Kết quả JUnit ghi vào tests/newman/results/.
param(
    [switch]$ResetData,
    [ValidateSet('newman', 'postman')][string]$Runner = 'newman',
    # File biến môi trường cho Compose; mặc định là .env ở thư mục gốc
    [string]$EnvFile
)
$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$here = $PSScriptRoot
$collection = Join-Path $here 'warehouse.postman_collection.json'
$environment = Join-Path $here 'local.postman_environment.json'
$results = Join-Path $here 'results'

$compose = @('compose')
if ($EnvFile) { $compose += @('--env-file', (Resolve-Path $EnvFile)) }
elseif (-not (Test-Path (Join-Path $root '.env'))) { throw 'Thiếu .env: sao chép .env.example thành .env và điền khóa bí mật' }

function Invoke-Compose {
    # Docker và Newman in tiến trình ra stderr: với 'Stop', Windows PowerShell 5.1 coi đó là lỗi khi output bị chuyển hướng.
    # Ở đây chỉ dựa vào mã thoát.
    $ErrorActionPreference = 'Continue'
    & docker @compose @args | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "docker compose $args thất bại" }
}

function Invoke-Collection([string]$folder, [string]$report) {
    $ErrorActionPreference = 'Continue'
    # Out-Host: in kết quả ra màn hình, không để lẫn vào giá trị trả về của hàm
    if ($Runner -eq 'newman') {
        & newman run $collection -e $environment --folder $folder --reporters 'cli,junit' --reporter-junit-export (Join-Path $results $report) | Out-Host
    } else {
        & postman collection run $collection -e $environment -i $folder --reporters 'cli,junit' --reporter-junit-export (Join-Path $results $report) | Out-Host
    }
    return $LASTEXITCODE
}

# Các hạn ngắn cho lần chạy này: biến của shell được ưu tiên hơn giá trị trong .env
$ttl = @{ ASSIGN_CONFIRM_TTL_SEC = '5'; ASSIGN_APPROVAL_TTL_SEC = '8'; REQUEST_SUSPEND_TTL_SEC = '10' }

Push-Location $root
$demoExit = 1
$downExit = 1
try {
    New-Item -ItemType Directory -Force $results | Out-Null
    if ($ResetData) {
        Invoke-Compose down
        if (Test-Path 'backend\data') { Remove-Item -Recurse -Force 'backend\data' }
        Write-Host 'Đã xóa backend/data: chạy từ dữ liệu seed'
    }
    foreach ($name in $ttl.Keys) { Set-Item "env:$name" $ttl[$name] }
    # Chỉ cần Gateway và 4 service (Compose tự bật các service mà gateway phụ thuộc)
    Invoke-Compose up -d --build --wait gateway

    $demoExit = Invoke-Collection 'Kịch bản demo' 'demo.xml'

    Invoke-Compose stop inventory
    try {
        $downExit = Invoke-Collection 'Inventory dừng' 'inventory-down.xml'
    } finally {
        Invoke-Compose start inventory
    }
} finally {
    foreach ($name in $ttl.Keys) { Remove-Item "env:$name" -ErrorAction SilentlyContinue }
    # Trả các hạn về giá trị trong .env (tạo lại shipment và request)
    try { Invoke-Compose up -d --wait gateway } catch { Write-Warning "Không trả được các hạn về giá trị trong .env: $_" }
    Pop-Location
}

if ($demoExit -eq 0 -and $downExit -eq 0) {
    Write-Host 'Tất cả kiểm thử đều đạt' -ForegroundColor Green
    exit 0
}
Write-Host "Có kiểm thử không đạt (kịch bản demo: $demoExit, Inventory dừng: $downExit)" -ForegroundColor Red
exit 1
