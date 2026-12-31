@echo off
setlocal
cd /d "%~dp0"
where npm >nul 2>&1 || (echo Install Node.js 20 or newer first. & pause & exit /b 1)
if not exist "node_modules\socket.io\package.json" (
  call npm ci
  if errorlevel 1 (pause & exit /b 1)
)
echo Friends on the same private Wi-Fi can open one of the following addresses in a browser.
node -e "for (const group of Object.values(require('node:os').networkInterfaces())) for (const n of group) if(n.family==='IPv4' && !n.internal) console.log('http://'+n.address+':3000/')"
echo Open http://localhost:3000 on this PC. Keep this window open.
call npm start
pause
