@echo off
setlocal
cd /d "%~dp0"

call "%~dp0uninstall-service.bat"
set "exit_code=%ERRORLEVEL%"

pause
exit /b %exit_code%
