@echo off
setlocal
cd /d "%~dp0"
title DRIFTX - Laptop Sync
py -3 -V >nul 2>&1
if errorlevel 1 (
  python -I -u sync.py
) else (
  py -3 -I -u sync.py
)
pause
