@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "mode="
if /i "%~1"=="--mobile" set "mode=--mobile"
if not exist "serve.py" goto missing
if not exist "index.html" goto missing
for %%P in ("py -3" "python" "python3") do (
  %%~P -I -c "import sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
  if not errorlevel 1 (
    %%~P -I -u serve.py %mode%
    if errorlevel 1 goto failed
    exit /b 0
  )
)
echo No working Python 3.10+ found. Check Python installation and PATH.
goto failed
:missing
echo Extract the complete DRIFTX folder first. Missing serve.py or index.html.
:failed
pause
exit /b 1
