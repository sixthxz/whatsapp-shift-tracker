@echo off
setlocal
cd /d "%~dp0"

echo [lurnelly] Removing old tray startup shortcut if present...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$p = Join-Path ([Environment]::GetFolderPath('Startup')) 'Six Bot Tray.lnk'; if (Test-Path $p) { Remove-Item -LiteralPath $p -Force }"

echo [lurnelly] Removing PM2 app...
call pm2 delete lurnelly >nul 2>nul
call pm2 delete six-bot >nul 2>nul
call pm2 save

echo.
echo [lurnelly] App removed from PM2.
echo [lurnelly] To remove PM2 Windows startup integration, run: pm2-startup uninstall
exit /b 0
