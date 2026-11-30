<#
.SYNOPSIS
  Creates/repairs the HMS MySQL user and resets the MySQL root password
  WITHOUT knowing the old root password (MySQL --init-file method).

.DESCRIPTION
  Run ONCE from an *Administrator* PowerShell:
      powershell -ExecutionPolicy Bypass -File scripts\reset-mysql-access.ps1

  - Reads DB_USER / DB_PASSWORD / DB_NAME / DB_NAME_TEST / DB_PORT from server\.env
  - Asks you for a NEW root password (typed hidden, never stored)
  - Stops the MySQL service, starts mysqld once with a temporary init file that
    creates the app user + grants and sets the root password, shuts it down
    cleanly, deletes the init file and starts the service again.
#>
param(
  [string]$ServiceName = 'MySQL80',
  [string]$MysqlBin    = 'C:\Program Files\MySQL\MySQL Server 8.0\bin',
  [string]$MyIni       = 'C:\ProgramData\MySQL\MySQL Server 8.0\my.ini'
)

$ErrorActionPreference = 'Stop'

# ---- Admin check ----
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
  [Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) { throw 'Please run this script from an Administrator PowerShell window.' }

# ---- Read server\.env ----
$envFile = Join-Path $PSScriptRoot '..\server\.env'
if (-not (Test-Path $envFile)) { throw "server\.env not found at $envFile" }
$cfg = @{}
foreach ($line in Get-Content $envFile) {
  if ($line -match '^\s*([A-Z0-9_]+)\s*=\s*(.*)$') { $cfg[$Matches[1]] = $Matches[2].Trim() }
}
$dbUser = $cfg['DB_USER']; $dbPass = $cfg['DB_PASSWORD']
$dbName = $cfg['DB_NAME']; $dbTest = $cfg['DB_NAME_TEST']
$port   = if ($cfg['DB_PORT']) { $cfg['DB_PORT'] } else { '3306' }
if (-not $dbUser -or -not $dbPass -or -not $dbName) { throw 'DB_USER, DB_PASSWORD and DB_NAME must be set in server\.env' }
if (-not $dbTest) { $dbTest = "${dbName}_test" }
foreach ($n in @($dbUser, $dbName, $dbTest)) {
  if ($n -notmatch '^[A-Za-z0-9_]+$') { throw "Invalid name '$n' (letters, numbers, underscore only)." }
}

# ---- New root password ----
$s1 = Read-Host 'Choose a NEW MySQL root password' -AsSecureString
$s2 = Read-Host 'Type it again' -AsSecureString
$toPlain = { param($s) [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)) }
$rootPass = & $toPlain $s1
if ($rootPass -ne (& $toPlain $s2)) { throw 'Passwords do not match.' }
if ($rootPass.Length -lt 6) { throw 'Use at least 6 characters.' }

function Sql-Quote([string]$v) { "'" + ($v -replace '\\', '\\\\' -replace "'", "''") + "'" }

$sql = @"
CREATE USER IF NOT EXISTS '$dbUser'@'localhost' IDENTIFIED BY $(Sql-Quote $dbPass);
ALTER USER '$dbUser'@'localhost' IDENTIFIED BY $(Sql-Quote $dbPass);
GRANT ALL PRIVILEGES ON ``$dbName``.* TO '$dbUser'@'localhost';
GRANT ALL PRIVILEGES ON ``$dbTest``.* TO '$dbUser'@'localhost';
ALTER USER 'root'@'localhost' IDENTIFIED BY $(Sql-Quote $rootPass);
FLUSH PRIVILEGES;
"@

$initFile = Join-Path (Split-Path $MyIni) 'hms-init.sql'
$mysqld = Join-Path $MysqlBin 'mysqld.exe'
$mysqladmin = Join-Path $MysqlBin 'mysqladmin.exe'

try {
  [IO.File]::WriteAllText($initFile, $sql, (New-Object Text.UTF8Encoding $false))

  Write-Host "Stopping service $ServiceName ..."
  Stop-Service $ServiceName -Force
  (Get-Service $ServiceName).WaitForStatus('Stopped', '00:01:00')

  Write-Host 'Starting MySQL once with the init file ...'
  $proc = Start-Process -FilePath $mysqld -ArgumentList "--defaults-file=`"$MyIni`"", "--init-file=`"$initFile`"" -PassThru -WindowStyle Hidden

  # Wait until root can log in with the new password (proves the init file ran).
  $env:MYSQL_PWD = $rootPass
  $ready = $false
  for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 2
    & $mysqladmin --protocol=TCP -h 127.0.0.1 -P $port -u root ping 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    if ($proc.HasExited) { break }
  }
  if (-not $ready) { throw 'MySQL did not start with the init file. See the .err file in the MySQL Data folder.' }

  Write-Host 'Init file applied. Shutting down the temporary instance ...'
  & $mysqladmin --protocol=TCP -h 127.0.0.1 -P $port -u root shutdown
  $proc.WaitForExit(60000) | Out-Null
  if (-not $proc.HasExited) { Stop-Process -Id $proc.Id -Force }
}
finally {
  Remove-Item Env:\MYSQL_PWD -ErrorAction SilentlyContinue
  if (Test-Path $initFile) { Remove-Item $initFile -Force }
  Write-Host "Starting service $ServiceName ..."
  Start-Service $ServiceName
}

Write-Host ''
Write-Host "Done. MySQL user '$dbUser' is ready (password = DB_PASSWORD in server\.env)." -ForegroundColor Green
Write-Host 'Your MySQL root password is the NEW one you just typed - keep it safe.' -ForegroundColor Green
