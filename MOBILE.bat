@echo off
setlocal
cd /d "%~dp0"
py -3 -V >nul 2>&1
if not errorlevel 1 (
  py -3 serve.py --mobile
  goto done
)
python -V >nul 2>&1
if not errorlevel 1 (
  python serve.py --mobile
  goto done
)
echo Python 3 missing. Install Python 3 and try again.
:done
pause
