@echo off
cd /d "%~dp0"
call pm2 stop lurnelly
call pm2 save
