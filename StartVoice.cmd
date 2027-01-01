@echo off
setlocal
cd /d "%~dp0"
call RunHelper.cmd
exit /b %errorlevel%
