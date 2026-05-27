param(
  [string]$ApiUrl = ""
)

$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$MobileDir = Join-Path $Root "apps\mobile"

function Require-Command($Name, $InstallHint) {
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    Write-Host ""
    Write-Host "Missing: $Name" -ForegroundColor Red
    Write-Host $InstallHint -ForegroundColor Yellow
    exit 1
  }
}

Require-Command "npm" "Install Node.js LTS from https://nodejs.org/ then reopen PowerShell."

if (-not (Get-Command "eas" -ErrorAction SilentlyContinue)) {
  Write-Host "Installing Expo EAS CLI..." -ForegroundColor Cyan
  npm install -g eas-cli
}

if ([string]::IsNullOrWhiteSpace($ApiUrl)) {
  $candidateIp = Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object {
      $_.IPAddress -notlike "127.*" -and
      $_.IPAddress -notlike "169.254.*" -and
      $_.PrefixOrigin -ne "WellKnown"
    } |
    Select-Object -First 1 -ExpandProperty IPAddress

  Write-Host ""
  Write-Host "This APK needs your backend API address." -ForegroundColor Cyan
  Write-Host "For local Wi-Fi testing, use your laptop IP. Detected: $candidateIp"
  $enteredIp = Read-Host "Press Enter to use $candidateIp, or type another IP/domain"

  if ([string]::IsNullOrWhiteSpace($enteredIp)) {
    $enteredIp = $candidateIp
  }

  if ($enteredIp.StartsWith("http")) {
    $ApiUrl = $enteredIp.TrimEnd("/")
  } else {
    $ApiUrl = "http://$enteredIp`:4000/api"
  }
}

Write-Host ""
Write-Host "Using API URL: $ApiUrl" -ForegroundColor Green
Write-Host ""
Write-Host "Going to mobile app folder..."
Set-Location $MobileDir

Write-Host ""
Write-Host "If this is your first time, Expo may ask you to log in or initialize the project." -ForegroundColor Yellow
Write-Host ""

eas whoami
if ($LASTEXITCODE -ne 0) {
  eas login
}

if (-not (Test-Path ".eas")) {
  eas init
}

eas env:create --name EXPO_PUBLIC_API_URL --value $ApiUrl --environment preview --visibility plaintext --force
eas build --platform android --profile preview

Write-Host ""
Write-Host "Done. Open the Expo build link on your phone and tap Download APK." -ForegroundColor Green

