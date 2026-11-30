<#
.SYNOPSIS
  Restores the HMS database from a backup created by backup-db.ps1.

.DESCRIPTION
  WARNING: this replaces the current contents of the database named inside
  the dump file. Stop the API server first. You will be asked to confirm.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\restore-db.ps1 -BackupFile backups\hms_db_20260101_020000.sql
#>
param(
  [Parameter(Mandatory = $true)][string]$BackupFile,
  [string]$EnvFile = (Join-Path $PSScriptRoot '..\server\.env'),
  [string]$MysqlBin = ''
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path $BackupFile)) { throw "Backup file not found: $BackupFile" }
if (-not (Test-Path $EnvFile)) { throw "Environment file not found: $EnvFile" }

$cfg = @{}
foreach ($line in Get-Content $EnvFile) {
  if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') { $cfg[$Matches[1]] = $Matches[2].Trim() }
}
$dbHost = if ($cfg['DB_HOST']) { $cfg['DB_HOST'] } else { 'localhost' }
$dbPort = if ($cfg['DB_PORT']) { $cfg['DB_PORT'] } else { '3306' }

$answer = Read-Host "This will overwrite database '$($cfg['DB_NAME'])' on $dbHost with '$BackupFile'. Type YES to continue"
if ($answer -ne 'YES') { Write-Host 'Restore cancelled.'; exit 1 }

$mysql = if ($MysqlBin) { Join-Path $MysqlBin 'mysql.exe' } else { 'mysql' }
$fullPath = (Resolve-Path $BackupFile).Path -replace '\\', '/'
$optFile = [System.IO.Path]::GetTempFileName()
try {
  Set-Content -Path $optFile -Encoding ascii -Value "[client]`npassword=`"$($cfg['DB_PASSWORD'])`""
  & $mysql "--defaults-extra-file=$optFile" "--host=$dbHost" "--port=$dbPort" "--user=$($cfg['DB_USER'])" --default-character-set=utf8mb4 "--execute=source $fullPath"
  if ($LASTEXITCODE -ne 0) { throw "mysql restore failed with exit code $LASTEXITCODE" }
} finally {
  Remove-Item $optFile -Force -ErrorAction SilentlyContinue
}
Write-Host 'Restore completed. Restart the API server.'
