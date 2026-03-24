$ErrorActionPreference = "Stop"

$binDir = Join-Path $PSScriptRoot "bin"
$modelDir = Join-Path $PSScriptRoot "models"
$logDir = Join-Path $PSScriptRoot "logs"
$runtimeDir = Join-Path $PSScriptRoot "runtime"
$pidFile = Join-Path $runtimeDir "llama-server.pid"
$serverExe = Join-Path $binDir "llama-server.exe"
$modelPath = Join-Path $modelDir "qwen2.5-coder-7b-instruct-q4_k_m.gguf"
$stdoutLogPath = Join-Path $logDir "llama-server.out.log"
$stderrLogPath = Join-Path $logDir "llama-server.err.log"

New-Item -ItemType Directory -Force -Path $binDir | Out-Null
New-Item -ItemType Directory -Force -Path $modelDir | Out-Null
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
New-Item -ItemType Directory -Force -Path $runtimeDir | Out-Null

if (-not (Test-Path $serverExe)) {
  throw "Missing runtime: $serverExe"
}

if (-not (Test-Path $modelPath)) {
  throw "Missing model: $modelPath"
}

if (Test-Path $pidFile) {
  $existingPid = Get-Content $pidFile -ErrorAction SilentlyContinue
  if ($existingPid) {
    $existingProcess = Get-Process -Id $existingPid -ErrorAction SilentlyContinue
    if ($existingProcess) {
      Write-Host "Workspace AI is already running on PID $existingPid"
      exit 0
    }
  }
}

$arguments = @(
  "-m", $modelPath,
  "--host", "127.0.0.1",
  "--port", "11435",
  "-c", "4096",
  "-np", "1",
  "-b", "256",
  "-ub", "256",
  "-n", "512",
  "--no-warmup",
  "-ngl", "0"
)

$process = Start-Process -FilePath $serverExe -ArgumentList $arguments -WorkingDirectory $PSScriptRoot -RedirectStandardOutput $stdoutLogPath -RedirectStandardError $stderrLogPath -PassThru
$process.Id | Set-Content $pidFile

Write-Host "Workspace AI started on http://127.0.0.1:11435"
Write-Host "PID: $($process.Id)"
Write-Host "Logs: $stdoutLogPath and $stderrLogPath"
