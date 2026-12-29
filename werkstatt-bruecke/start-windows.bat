@echo off
chcp 65001 >nul
title Rohling Werkstatt-Bruecke
cd /d "%~dp0"
if not exist bruecke.js goto nichtentpackt
where node >nul 2>nul
if errorlevel 1 goto keinnode
if not exist node_modules\mqtt call :einrichten
if not exist node_modules\mqtt goto einrichtungfehlt
if not exist config.json goto neueconfig
echo Die Bruecke laeuft, solange dieses Fenster offen ist. Minimieren ist in Ordnung.
echo Werkstatt-Seite am PC: http://localhost:8787
echo.
node bruecke.js
echo.
echo Die Bruecke wurde beendet.
pause
exit /b 0

:einrichten
echo Einmalige Einrichtung, bitte 1 bis 2 Minuten warten ...
call npm install --no-fund --no-audit
exit /b 0

:neueconfig
copy config.beispiel.json config.json >nul
echo.
echo Die Datei config.json wurde angelegt und oeffnet sich jetzt im Editor.
echo Dort die Fragezeichen durch die Werte deiner Drucker ersetzen.
echo Dann speichern mit Strg+S und den Editor schliessen.
echo Danach pruefen-windows.bat doppelklicken.
start "" notepad config.json
echo.
pause
exit /b 0

:nichtentpackt
echo Die Datei laeuft noch aus der ZIP-Datei heraus.
echo Bitte zuerst die ZIP-Datei entpacken: Rechtsklick auf die ZIP-Datei, Alle extrahieren.
echo Dann im entpackten Ordner werkstatt-bruecke die Datei start-windows.bat doppelklicken.
pause
exit /b 1

:keinnode
echo Node.js fehlt. Bitte zuerst von nodejs.org die Version LTS installieren.
echo Danach den PC einmal neu starten und diese Datei erneut doppelklicken.
pause
exit /b 1

:einrichtungfehlt
echo Die Einrichtung hat nicht geklappt. Hat der PC Internet?
echo Bitte ein Foto von diesem Fenster an Claude schicken.
pause
exit /b 1
