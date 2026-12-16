param(
    [string]$PhpFolder = "$env:USERPROFILE\Downloads\php-8.6.0-nts-Win32-vs18-x64",
    [int]$Port = 8000
)

$ErrorActionPreference = 'Stop'
$phpExe = Join-Path $PhpFolder 'php.exe'
$phpIni = Join-Path $PhpFolder 'php.ini'
$projectRoot = Split-Path -Parent $PSScriptRoot
$publicFolder = Join-Path $projectRoot 'public'
$routerFile = Join-Path $projectRoot 'tools\dev-router.php'
$migrationFile = Join-Path $projectRoot 'tools\migrate-database.php'

if (!(Test-Path -LiteralPath $phpExe) -or !(Test-Path -LiteralPath $phpIni)) {
    throw 'PHP executable or php.ini not found. Pass -PhpFolder with your extracted PHP folder.'
}
if ($Port -lt 1024 -or $Port -gt 65535) {
    throw 'Choose a local port from 1024 to 65535.'
}

$previousPassword = [Environment]::GetEnvironmentVariable('F1_DB_PASSWORD', 'Process')
$dbPassword = Read-Host 'PostgreSQL password for your database user (default: postgres)' -AsSecureString
try {
    $env:F1_DB_PASSWORD = [System.Net.NetworkCredential]::new('', $dbPassword).Password
    & $phpExe -c $phpIni -d display_errors=0 -d log_errors=1 $migrationFile
    if ($LASTEXITCODE -ne 0) {
        throw 'Startup database checks failed. See docs/final-bug-fixes.md before starting the server.'
    }
    Write-Host "Open http://127.0.0.1:$Port in your browser."
    Write-Host 'Keep this terminal open. Press Ctrl+C to stop the local server.'
    & $phpExe -c $phpIni -d display_errors=0 -d log_errors=1 -S "127.0.0.1:$Port" -t $publicFolder $routerFile
} finally {
    [Environment]::SetEnvironmentVariable('F1_DB_PASSWORD', $previousPassword, 'Process')
}
