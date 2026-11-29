# Đưa hệ thống về dữ liệu seed: dừng Compose rồi xóa file SQLite của mọi service trong backend/data/.
# Lần `docker compose up` sau, mỗi service tạo lại CSDL và nạp lại backend/seed/seed.json.
# Không đụng tới Grafana (volume riêng) và .env.
#   .\scripts\reset-data.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$data = Join-Path $root 'backend\data'

Push-Location $root
try {
    docker compose down
    if ($LASTEXITCODE -ne 0) { throw 'docker compose down failed' }
    if (Test-Path $data) {
        Remove-Item -Recurse -Force $data
        Write-Host "Deleted $data"
    } else {
        Write-Host "Nothing to delete: $data does not exist"
    }
    Write-Host 'Run "docker compose up -d" to start again from the seed.'
} finally {
    Pop-Location
}
