@echo off
chcp 65001 >nul
title Rohling Werkstatt-Bruecke pruefen
cd /d "%~dp0"
if not exist bruecke.js goto nichtentpackt
where node >nul 2>nul
if errorlevel 1 goto keinnode
if not exist node_modules\mqtt call :einrichten
if not exist config.json goto keineconfig
node bruecke.js --pruefen
echo.
pause
exit /b 0

:einrichten
echo Einmalige Einrichtung, bitte 1 bis 2 Minuten warten ...
call npm install --no-fund --no-audit
exit /b 0

:keineconfig
echo Die Datei config.json fehlt noch. Bitte zuerst start-windows.bat doppelklicken.
pause
exit /b 1

:nichtentpackt
echo Bitte zuerst die ZIP-Datei entpacken: Rechtsklick auf die ZIP-Datei, Alle extrahieren.
pause
exit /b 1

:keinnode
echo Node.js fehlt. Bitte zuerst von nodejs.org die Version LTS installieren.
pause
exit /b 1
