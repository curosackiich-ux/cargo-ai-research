param(
    [int]$Port = 8080
)

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$webRoot = Join-Path $root "web"

Set-Location $root
python "$PSScriptRoot\build_dashboard.py" | Out-Null

Write-Host "Serving dashboard from $webRoot on http://localhost:$Port"
python -m http.server $Port --directory $webRoot
