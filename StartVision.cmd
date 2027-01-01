@echo off
setlocal
cd /d "%~dp0"
call RunHelper.cmd --key
exit /b %errorlevel%
