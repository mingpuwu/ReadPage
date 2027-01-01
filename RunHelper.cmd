@echo off
setlocal
cd /d "%~dp0"
if not exist "bootstrap.py" goto missing
set "UV_PYTHON_EXE="
for /f "delims=" %%P in ('uv python find --managed-python --system --no-python-downloads 3.12 2^>nul') do set "UV_PYTHON_EXE=%%P"
if not defined UV_PYTHON_EXE set "UV_PYTHON_EXE=%APPDATA%\uv\python\cpython-3.12.10-windows-x86_64-none\python.exe"
if exist "%UV_PYTHON_EXE%" goto uvpython
py -3 -c "import sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
if not errorlevel 1 goto launcher
python -c "import sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
if not errorlevel 1 goto regular
echo The Chrome extension works with local voices without Python.
echo No compatible Python found. Check uv Python 3.12, py or python ^(3.10+^).
echo https://www.python.org/downloads/windows/
pause
exit /b 1
:uvpython
"%UV_PYTHON_EXE%" -B -X utf8 bootstrap.py %*
goto finish
:launcher
py -3 -B -X utf8 bootstrap.py %*
goto finish
:regular
python -B -X utf8 bootstrap.py %*
:finish
if errorlevel 1 goto failed
exit /b 0
:missing
echo Extract the entire ZIP before starting the helper.
:failed
pause
exit /b 1
