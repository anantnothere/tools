$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

if (-not (Get-Command "docker" -ErrorAction SilentlyContinue)) {
  Write-Host "Missing Docker Desktop." -ForegroundColor Red
  Write-Host "Install it from https://www.docker.com/products/docker-desktop/ then reopen PowerShell." -ForegroundColor Yellow
  exit 1
}

docker compose up --build

