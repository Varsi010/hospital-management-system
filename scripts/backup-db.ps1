<#
.SYNOPSIS
  Backs up the HMS MySQL database (and optionally the private uploads folder).

.DESCRIPTION
  Reads DB_* settings from server/.env, runs mysqldump with a consistent
  snapshot (--single-transaction) and writes a timestamped .sql file to
  backups/. Old backups beyond -KeepDays are deleted.

  Schedule it with Windows Task Scheduler for daily backups, and run it with
  -IncludeUploads weekly for a "full" backup (database + documents).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\backup-db.ps1
  powershell -ExecutionPolicy Bypass -File scripts\backup-db.ps1 -IncludeUploads -KeepDays 60
  powershell -ExecutionPolicy Bypass -File scripts\backup-db.ps1 -MysqlBin "C:\Program Files\MySQL\MySQL Server 8.0\bin"
#>
param(
  [string]$EnvFile = (Join-Path $PSScriptRoot '..\server\.env'),
  [string]$OutDir = (Join-Path $PSScriptRoot '..\backups'),
  [string]$MysqlBin = '',
  [int]$KeepDays = 30,
  [switch]$IncludeUploads
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path $EnvFile)) { throw "Environment file not found: $EnvFile" }

$cfg = @{}
foreach ($line in Get-Content $EnvFile) {
  if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') { $cfg[$Matches[1]] = $Matches[2].Trim() }
}
$dbHost = if ($cfg['DB_HOST']) { $cfg['DB_HOST'] } else { 'localhost' }
$dbPort = if ($cfg['DB_PORT']) { $cfg['DB_PORT'] } else { '3306' }
$dbUser = $cfg['DB_USER']
$dbName = $cfg['DB_NAME']
if (-not $dbUser -or -not $dbName) { throw 'DB_USER and DB_NAME must be set in server/.env' }

$mysqldump = if ($MysqlBin) { Join-Path $MysqlBin 'mysqldump.exe' } else { 'mysqldump' }
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$outFile = Join-Path $OutDir "$($dbName)_$stamp.sql"

# Pass the password through a temporary option file (not on the command line).
$optFile = [System.IO.Path]::GetTempFileName()
try {
  Set-Content -Path $optFile -Encoding ascii -Value "[client]`npassword=`"$($cfg['DB_PASSWORD'])`""
  & $mysqldump "--defaults-extra-file=$optFile" "--host=$dbHost" "--port=$dbPort" "--user=$dbUser" `
    --single-transaction --routines --triggers --default-character-set=utf8mb4 `
    --databases $dbName "--result-file=$outFile"
  if ($LASTEXITCODE -ne 0) { throw "mysqldump failed with exit code $LASTEXITCODE" }
} finally {
  Remove-Item $optFile -Force -ErrorAction SilentlyContinue
}
Write-Host "Database backup written to $outFile"

if ($IncludeUploads) {
  $uploads = Join-Path $PSScriptRoot '..\server\uploads'
  if (Test-Path $uploads) {
    $zip = Join-Path $OutDir "uploads_$stamp.zip"
    Compress-Archive -Path (Join-Path $uploads '*') -DestinationPath $zip -Force
    Write-Host "Uploads archived to $zip"
  }
}

# Retention
Get-ChildItem $OutDir -File | Where-Object { ($_.Extension -in '.sql', '.zip') -and $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) } |
  ForEach-Object { Remove-Item $_.FullName -Force; Write-Host "Removed old backup $($_.Name)" }
