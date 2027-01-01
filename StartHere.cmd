@echo off
setlocal
cd /d "%~dp0"
if not exist "extension\manifest.json" goto missing
if not exist "bootstrap.py" goto missing
echo WebVoice - Load this folder in Chrome:
echo "%CD%\extension"
start "" explorer.exe /select,"%CD%\extension"
start "" chrome.exe "chrome://extensions/"
call RunHelper.cmd --setup
exit /b %errorlevel%
:missing
echo Extract the entire ZIP before running StartHere.cmd.
pause
exit /b 1
