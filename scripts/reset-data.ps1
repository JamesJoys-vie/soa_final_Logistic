# Reset to seed data: stop Compose and delete every service's SQLite file in backend/data/.
# On the next `docker compose up` each service recreates its DB from backend/seed/seed.json.
# Grafana (own volume) and .env are left alone.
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
