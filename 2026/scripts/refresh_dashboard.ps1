$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

python "$PSScriptRoot\build_dashboard.py"
Write-Host "Dashboard data refreshed."
