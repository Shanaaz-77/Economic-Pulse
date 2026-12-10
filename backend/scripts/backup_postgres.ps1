<#
.SYNOPSIS
  Safe, credential-protected PostgreSQL custom-format backup helper for Economic Pulse.
  Resolves pg_dump/pg_restore across PATH and PostgreSQL install directories, passes
  credentials cleanly via PGPASSWORD (never on CLI argv), verifies archive TOC integrity,
  and enforces bounded local retention.
#>
param(
  [string]$BackupDir = "C:\Users\Sasi-Arc\Downloads\Economic-Pulse-Git\backend\backups",
  [int]$KeepLast = 7
)

$ErrorActionPreference = "Stop"
if (-not (Test-Path $BackupDir)) {
  New-Item -ItemType Directory -Path $BackupDir | Out-Null
}

function Resolve-PgBinary([string]$ToolName) {
  $Cmd = Get-Command $ToolName -ErrorAction SilentlyContinue
  if ($Cmd) { return $Cmd.Source }
  $Candidate = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\$ToolName.exe" -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
  if ($Candidate) { return $Candidate }
  throw "Required PostgreSQL binary '$ToolName' not found on PATH or C:\Program Files\PostgreSQL\*\bin."
}

$BackendDir = Split-Path -Parent $PSScriptRoot
$PgDumpExe = Resolve-PgBinary "pg_dump"
$PgRestoreExe = Resolve-PgBinary "pg_restore"
$PythonExe = Join-Path $BackendDir ".venv\Scripts\python.exe"

Push-Location $BackendDir
try {
  $ConnJson = & $PythonExe -B -c "import json, sys, urllib.parse; sys.path.insert(0, '.'); from app.core.config import get_settings; u=urllib.parse.urlparse(get_settings().DATABASE_URL.replace('postgresql+psycopg://','postgresql://',1)); print(json.dumps({'host':u.hostname or '127.0.0.1','port':str(u.port or 5432),'user':urllib.parse.unquote(u.username or ''),'password':urllib.parse.unquote(u.password or ''),'dbname':u.path.lstrip('/')}))"
  if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($ConnJson)) {
    throw "Failed to parse DATABASE_URL safely."
  }
}
finally {
  Pop-Location
}
$Conn = $ConnJson | ConvertFrom-Json
$DbHost = [string]$Conn.host
$DbPort = [string]$Conn.port
$DbUser = [string]$Conn.user
$DbName = [string]$Conn.dbname

$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$OutFile = Join-Path $BackupDir "${DbName}_${Timestamp}.dump"

Write-Host "Starting PostgreSQL custom-format backup ($DbName@${DbHost}:${DbPort}) -> $OutFile"
$PrevPwd = $env:PGPASSWORD
try {
  $env:PGPASSWORD = [string]$Conn.password
  & $PgDumpExe --host $DbHost --port $DbPort --username $DbUser --format=custom --no-owner --file $OutFile $DbName
  if ($LASTEXITCODE -ne 0) {
    throw "pg_dump exited with status $LASTEXITCODE"
  }
  $Toc = & $PgRestoreExe --list $OutFile
  if ($LASTEXITCODE -ne 0 -or -not $Toc) {
    throw "pg_restore --list integrity verification failed for $OutFile"
  }
  Write-Host "Archive TOC verified ($($Toc.Count) entries)."
}
finally {
  if ($null -eq $PrevPwd) {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  } else {
    $env:PGPASSWORD = $PrevPwd
  }
}

if ($KeepLast -gt 0) {
  $OldBackups = Get-ChildItem -Path $BackupDir -Filter "*.dump" | Sort-Object LastWriteTime -Descending | Select-Object -Skip $KeepLast
  foreach ($Old in $OldBackups) {
    Remove-Item -Path $Old.FullName -Force
  }
}

Get-Item $OutFile | Select-Object Name, Length, LastWriteTime
