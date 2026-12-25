@echo off
setlocal
cd /d "%~dp0"
title AlphaRush
where node.exe >nul 2>&1 || goto failed
if not exist node_modules\three\build\three.module.js (
  call npm.cmd ci
  if errorlevel 1 goto failed
)
set "PORT=3000"
echo Opening AlphaRush on http://localhost:3000
echo Keep this window open. Press Ctrl+C to stop.
start "" /b powershell.exe -NoProfile -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:3000'"
node.exe server.js
if errorlevel 1 goto failed
exit /b 0
:failed
echo Check Node.js 24, the internet connection, and whether port 3000 is free.
pause
exit /b 1
