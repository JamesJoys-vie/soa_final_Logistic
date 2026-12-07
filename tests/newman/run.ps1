# Run the demo scenario through the API Gateway with Newman (or Postman CLI).
#   .\tests\newman\run.ps1                 use the current data
#   .\tests\newman\run.ps1 -ResetData      remove the containers first so every service starts from the seed (best for repeated runs)
#   .\tests\newman\run.ps1 -Runner postman use Postman CLI instead of Newman
#
# Shortens the deadlines (confirm 5s, approval 8s, suspend 10s), runs the "Demo scenario" folder,
# stops the inventory container to run "Inventory down" (502 / 504), then restarts inventory
# and restores the .env deadlines. JUnit results go to tests/newman/results/.
param(
    [switch]$ResetData,
    [ValidateSet('newman', 'postman')][string]$Runner = 'newman',
    # Compose env file; defaults to .env in the repo root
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
elseif (-not (Test-Path (Join-Path $root '.env'))) { throw 'Missing .env: copy .env.example to .env and fill in the secrets' }

function Invoke-Compose {
    # Docker and Newman write progress to stderr, which 'Stop' treats as an error in Windows PowerShell 5.1
    # when output is redirected. Rely on the exit code instead.
    $ErrorActionPreference = 'Continue'
    & docker @compose @args | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "docker compose $args failed" }
}

function Invoke-Collection([string]$folder, [string]$report) {
    $ErrorActionPreference = 'Continue'
    # Out-Host: print output without mixing it into the return value
    if ($Runner -eq 'newman') {
        & newman run $collection -e $environment --folder $folder --reporters 'cli,junit' --reporter-junit-export (Join-Path $results $report) | Out-Host
    } else {
        & postman collection run $collection -e $environment -i $folder --reporters 'cli,junit' --reporter-junit-export (Join-Path $results $report) | Out-Host
    }
    return $LASTEXITCODE
}

# Short deadlines for this run: shell variables override .env
$ttl = @{ ASSIGN_CONFIRM_TTL_SEC = '5'; ASSIGN_APPROVAL_TTL_SEC = '8'; REQUEST_SUSPEND_TTL_SEC = '10' }

# Newman prints UTF-8 (box drawing, check marks); Windows PowerShell 5.1 decodes piped native output
# with the console code page (e.g. CP437), which shows them as "Γöö". Decode as UTF-8 for this run.
$previousEncoding = [Console]::OutputEncoding
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Push-Location $root
$demoExit = 1
$downExit = 1
try {
    New-Item -ItemType Directory -Force $results | Out-Null
    if ($ResetData) {
        # Each service's /data is a tmpfs: removing the containers drops all data
        Invoke-Compose down
        Write-Host 'Removed the containers: running from seed data'
    }
    foreach ($name in $ttl.Keys) { Set-Item "env:$name" $ttl[$name] }
    # Only the Gateway and its 4 services are needed (Compose starts its dependencies)
    Invoke-Compose up -d --build --wait gateway

    $demoExit = Invoke-Collection 'Demo scenario' 'demo.xml'

    Invoke-Compose stop inventory
    try {
        $downExit = Invoke-Collection 'Inventory down' 'inventory-down.xml'
    } finally {
        Invoke-Compose start inventory
    }
} finally {
    foreach ($name in $ttl.Keys) { Remove-Item "env:$name" -ErrorAction SilentlyContinue }
    # Restore the .env deadlines (recreates shipment and request)
    try { Invoke-Compose up -d --wait gateway } catch { Write-Warning "Could not restore the .env deadlines: $_" }
    Pop-Location
    [Console]::OutputEncoding = $previousEncoding
}

if ($demoExit -eq 0 -and $downExit -eq 0) {
    Write-Host 'All tests passed' -ForegroundColor Green
    exit 0
}
Write-Host "Some tests failed (demo scenario: $demoExit, inventory down: $downExit)" -ForegroundColor Red
exit 1
