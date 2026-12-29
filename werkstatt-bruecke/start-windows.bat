@echo off
chcp 65001 >nul
title Rohling Werkstatt-Bruecke
cd /d "%~dp0"
where node >nul 2>nul || (
  echo Node.js fehlt. Bitte zuerst von nodejs.org die Version "LTS" installieren, dann diese Datei erneut starten.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Einmalige Einrichtung, bitte kurz warten ...
  call npm install --no-fund --no-audit
)
if not exist config.json (
  copy config.beispiel.json config.json >nul
  echo.
  echo Die Datei config.json wurde angelegt und oeffnet sich jetzt im Editor.
  echo Drucker eintragen, alle Fragezeichen ersetzen, speichern (Strg+S), Editor schliessen.
  echo Danach zuerst pruefen-windows.bat starten.
  start "" notepad config.json
  pause
  exit /b 0
)
echo Die Bruecke laeuft, solange dieses Fenster offen ist. Minimieren ist in Ordnung.
echo Werkstatt-Seite am PC: http://localhost:8787
echo.
node bruecke.js
echo.
echo Die Bruecke wurde beendet.
pause
