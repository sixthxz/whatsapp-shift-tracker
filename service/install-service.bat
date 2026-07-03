@echo off
setlocal
cd /d "%~dp0"

set "npm_config_cache=%CD%\.npm-cache"
set "TMP=%CD%\.npm-tmp"
set "TEMP=%CD%\.npm-tmp"
set "PUPPETEER_CACHE_DIR=%CD%\.puppeteer-cache"
set "npm_config_update_notifier=false"
set "npm_config_fund=false"
set "npm_config_audit=false"
set "npm_config_offline=false"
set "npm_config_prefer_offline=false"

if not exist "%npm_config_cache%" mkdir "%npm_config_cache%"
if not exist "%TMP%" mkdir "%TMP%"
if not exist "%PUPPETEER_CACHE_DIR%" mkdir "%PUPPETEER_CACHE_DIR%"

set "SETUP_NONINTERACTIVE="
set "SETUP_TOKEN_FILE="
set "INSTALL_START=1"
if /I "%~1"=="--wizard" (
  set "SETUP_NONINTERACTIVE=-NonInteractive"
  set "SETUP_TOKEN_FILE=%~2"
  if /I "%~3"=="--no-start" set "INSTALL_START=0"
)

echo [lurnelly] Checking Node.js...
where node >nul 2>nul
if errorlevel 1 (
  echo [lurnelly] Node.js is required. Install Node.js LTS first.
  exit /b 1
)

echo [lurnelly] Running setup...
if defined SETUP_TOKEN_FILE (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup-env.ps1" %SETUP_NONINTERACTIVE% -TokenFile "%SETUP_TOKEN_FILE%"
) else (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup-env.ps1" %SETUP_NONINTERACTIVE%
)
if errorlevel 1 (
  echo [lurnelly] Setup cancelled or failed.
  exit /b 1
)

echo [lurnelly] Installing dependencies...
call npm.cmd ci --omit=dev --no-audit --no-fund --offline=false --prefer-offline=false
if errorlevel 1 (
  echo [lurnelly] Dependency install failed.
  echo [lurnelly] Try running install.bat as Administrator or check antivirus restrictions.
  exit /b 1
)

echo [lurnelly] Installing PM2 command...
call npm.cmd install -g pm2 --no-audit --no-fund --offline=false --prefer-offline=false
if errorlevel 1 (
  echo [lurnelly] PM2 install failed. Try running install.bat as Administrator.
  exit /b 1
)

if "%INSTALL_START%"=="0" (
  echo.
  echo [lurnelly] Installed. Use start.bat to run Lurnelly.
  exit /b 0
)

echo [lurnelly] Installing PM2 startup command...
call npm.cmd install -g pm2-windows-startup --no-audit --no-fund --offline=false --prefer-offline=false
if errorlevel 1 (
  echo [lurnelly] PM2 startup command install failed. Try running install.bat as Administrator.
  exit /b 1
)

echo [lurnelly] Removing old tray startup shortcut if present...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$p = Join-Path ([Environment]::GetFolderPath('Startup')) 'Six Bot Tray.lnk'; if (Test-Path $p) { Remove-Item -LiteralPath $p -Force }"

echo [lurnelly] Removing old PM2 process if present...
call pm2 delete six-bot >nul 2>nul
call pm2 delete lurnelly >nul 2>nul

echo [lurnelly] Starting PM2 app...
call pm2 start ecosystem.config.cjs
if errorlevel 1 exit /b 1
call pm2 save

echo [lurnelly] Installing PM2 Windows startup service...
call pm2-startup install
if errorlevel 1 (
  echo [lurnelly] PM2 Windows startup install failed.
  exit /b 1
)

echo.
echo [lurnelly] Installed. Use logs.bat, restart.bat, or stop.bat.
echo [lurnelly] Local control panel: http://localhost:3001
echo [lurnelly] If you changed BOT_PORT, open the port shown by setup.
exit /b 0
