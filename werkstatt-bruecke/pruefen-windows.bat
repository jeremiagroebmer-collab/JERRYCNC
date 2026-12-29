@echo off
chcp 65001 >nul
title Rohling Werkstatt-Bruecke pruefen
cd /d "%~dp0"
where node >nul 2>nul || (
  echo Node.js fehlt. Bitte zuerst von nodejs.org die Version "LTS" installieren.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Einmalige Einrichtung, bitte kurz warten ...
  call npm install --no-fund --no-audit
)
if not exist config.json (
  echo config.json fehlt. Bitte zuerst start-windows.bat starten, dann wird sie angelegt.
  pause
  exit /b 1
)
node bruecke.js --pruefen
echo.
pause
