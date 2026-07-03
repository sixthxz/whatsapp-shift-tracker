@echo off
setlocal
cd /d "%~dp0"

call "%~dp0install-service.bat"
set "exit_code=%ERRORLEVEL%"

if not "%exit_code%"=="0" (
  echo.
  echo [lurnelly] Install failed.
)

pause
exit /b %exit_code%
