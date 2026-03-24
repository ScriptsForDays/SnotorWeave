$ErrorActionPreference = "Stop"

$runtimeDir = Join-Path $PSScriptRoot "runtime"
$pidFile = Join-Path $runtimeDir "llama-server.pid"

if (-not (Test-Path $pidFile)) {
  Write-Host "No workspace AI PID file found."
  exit 0
}

$pid = Get-Content $pidFile -ErrorAction SilentlyContinue

if ($pid) {
  $process = Get-Process -Id $pid -ErrorAction SilentlyContinue
  if ($process) {
    Stop-Process -Id $pid -Force
    Write-Host "Stopped workspace AI process $pid"
  } else {
    Write-Host "PID file exists, but process $pid is not running."
  }
}

Remove-Item $pidFile -ErrorAction SilentlyContinue
