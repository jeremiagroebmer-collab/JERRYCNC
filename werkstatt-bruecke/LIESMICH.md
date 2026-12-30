# Werkstatt-Brücke

> **Testphase mit dem ESP32 statt Raspberry Pi:** siehe Ordner `esp32` und die Anleitung mit Knopf zum Aufspielen: https://jeremiagroebmer-collab.github.io/JERRYCNC/werkstatt-bruecke/esp32/installieren/ – gleiche Daten an Rohling, später ohne Aufwand auf den Pi umsteigen.
>
> **ESP32 und PC zusammen:** Meldet der ESP32 den Zustand, in `config.json` oben `"nur_bilder": true,` eintragen. Dann schickt dieser PC nur noch die Kamerabilder, mit denselben Maschinennummern. So springt die Anzeige nicht hin und her.
>
> **Noch kein ESP32 da?** Test am Windows-PC mit Doppelklick auf `start-windows.bat` und `pruefen-windows.bat`: https://jeremiagroebmer-collab.github.io/JERRYCNC/werkstatt-bruecke/esp32/installieren/pc.html

Ein kleines Programm für einen Raspberry Pi oder einen alten PC in der Werkstatt. Es liest

- **Bambu-Lab-Drucker** (P1S, P1P, X1, A1): Status, Fortschritt, Restzeit, Schicht, Filament im AMS, Kamerabild
- **Klipper-Drucker über Moonraker** (Snapmaker U1 und andere): Status, Fortschritt, Restzeit, Schicht
- **Kameras**: IP-Kameras mit Standbild-Adresse oder RTSP, z. B. eine Kamera an der Fräse

und zeigt alles

1. auf einer eigenen Seite im Werkstatt-Netz: `http://werkstatt.local:8787` (Handy, Tablet an der Wand, PC),
2. auf Wunsch in Rohling direkt an der Maschine („An der Maschine“, Abschnitt „Live aus der Werkstatt“).

Die Brücke **liest nur**. Sie startet, stoppt oder ändert keinen Druck.

---

## Was ihr braucht

| Was | Wofür | ca. Preis |
|---|---|---|
| Raspberry Pi 4 oder 5 (2 GB oder mehr) mit Netzteil, Gehäuse und microSD-Karte (32 GB) | läuft rund um die Uhr in der Werkstatt | ca. 80–130 € zusammen |
| *oder* ein alter PC/Laptop, der eingeschaltet bleibt | statt Raspberry Pi | 0 € |
| WLAN oder LAN in der Werkstatt, in dem Drucker und Pi sind | alle Geräte im selben Netz | vorhanden |
| IP-Kamera mit **RTSP** oder Standbild-Adresse (z. B. Tapo C200/C210, Reolink E1) | Kamera für Fräse oder Drucker ohne Kamera | ca. 25–45 € je Kamera |
| Halter für die Kamera (Magnet- oder Schwanenhalsfuß) | gute Sicht auf den Arbeitsraum | ca. 10 € |

Preise sind grobe Richtwerte, bitte beim Kauf vergleichen. Wichtig bei Kameras: In der Beschreibung muss **RTSP** oder **ONVIF** stehen. Reine Cloud-Kameras ohne RTSP gehen nicht.

Die Kamera im Bambu P1S ist schon eingebaut, dafür braucht ihr nichts.

---

## Schritt 1: Drucker vorbereiten

**Feste IP-Adressen:** Im Router für jeden Drucker und jede Kamera „IP-Adresse immer gleich vergeben“ (DHCP-Reservierung) einstellen. Sonst ändert sich die Adresse nach einem Neustart und die Brücke findet das Gerät nicht mehr.

**Bambu Lab P1S**

1. Am Druckerdisplay: *Einstellungen → WLAN*. Dort stehen die **IP-Adresse** und der **Zugangscode** (Access Code, 8 Zeichen).
2. Die **Seriennummer** steht am Display unter *Einstellungen → Gerät* (oder in Bambu Studio unter *Gerät*).
3. Für die Kamera: *LAN-Liveview* einschalten, falls es diesen Schalter gibt.
4. Zuerst ohne weitere Änderung testen (Schritt 5). Die Brücke liest nur, das geht bei vielen Firmware-Ständen ohne Umstellung.
5. Nur falls der Test „Zugangscode falsch oder LAN-Zugriff aus“ meldet, obwohl der Code stimmt: am Drucker *LAN-Only-Modus* einschalten. Achtung: Dann geht die Bambu-Handy-App unterwegs nicht mehr, nur noch im selben Netz. Den *Entwicklermodus* braucht die Brücke nicht.

**Snapmaker U1**

1. IP-Adresse in den Netzwerk-Einstellungen am Display ablesen.
2. Test im Browser auf einem Gerät im selben Netz: `http://IP-DES-U1:7125/printer/info`. Kommt Text mit `"state"`, passt es.
3. Falls ein API-Schlüssel verlangt wird: in config.json `"api_key": "…"` ergänzen.

**IP-Kamera (Beispiel Tapo)**

1. Kamera mit der Hersteller-App einrichten.
2. In der App ein **Kamerakonto** anlegen (bei Tapo: *Erweiterte Einstellungen → Kamerakonto*). Das ist ein eigener Benutzer und ein eigenes Passwort nur für RTSP.
3. RTSP-Adresse notieren, bei Tapo: `rtsp://BENUTZER:PASSWORT@IP:554/stream2` (stream2 ist kleiner und reicht).

---

## Schritt 2: Raspberry Pi einrichten

1. Am PC den **Raspberry Pi Imager** installieren (raspberrypi.com/software).
2. *Raspberry Pi OS Lite (64-bit)* wählen. Über das Zahnrad: Hostname `werkstatt`, Benutzer `pi` mit Passwort, WLAN-Name und WLAN-Passwort, **SSH aktivieren**. Auf die microSD schreiben.
3. Karte in den Pi, Strom an, 2 Minuten warten.
4. Am PC ein Terminal öffnen (Windows: *PowerShell*) und verbinden:
   ```
   ssh pi@werkstatt.local
   ```
5. Programme installieren:
   ```
   sudo apt update
   sudo apt install -y nodejs npm ffmpeg
   node --version
   ```
   Es muss Version 18 oder höher dastehen.

## Schritt 3: Brücke auf den Pi kopieren

Den Ordner `werkstatt-bruecke` aus dem Repository auf den Pi kopieren, am einfachsten vom PC aus:

```
scp -r werkstatt-bruecke pi@werkstatt.local:
```

Dann auf dem Pi:

```
cd ~/werkstatt-bruecke
npm install
```

## Schritt 4: Geräte eintragen

```
cp config.beispiel.json config.json
nano config.json
```

- `nummer`: die **Maschinennummer aus Rohling** (steht auf dem QR-Etikett und oben auf der Maschinenseite, z. B. `MA-00001`). Nur so erscheint der Status an der richtigen Maschine.
- `typ`: `bambu`, `moonraker` oder `kamera`.
- Alle Fragezeichen durch die echten Werte ersetzen. Sonst meldet die Prüfung „noch nicht ausgefüllt“.
- Im Block `"supabase"` **E-Mail und Passwort erst leer lassen**. Dann läuft nur die Werkstatt-Seite. Die Verbindung zu Rohling kommt in Schritt 7.
- Speichern mit `Strg+O`, Enter, beenden mit `Strg+X`.

Die Datei `config.json` enthält Zugangscodes und Passwörter. Sie bleibt auf dem Pi und kommt nie ins Repository (steht in `.gitignore`).

## Schritt 5: Testen

```
node bruecke.js --pruefen
```

Für jedes Gerät steht dann `OK` oder `FEHLT` mit dem Grund. Am Ende: „Alles bereit“.

## Schritt 6: Dauerhaft starten (Autostart)

```
sudo cp werkstatt-bruecke.service /etc/systemd/system/
sudo systemctl enable --now werkstatt-bruecke
```

Ab jetzt startet die Brücke bei jedem Einschalten von selbst. Nützlich:

- Läuft sie? `systemctl status werkstatt-bruecke`
- Meldungen live ansehen: `journalctl -u werkstatt-bruecke -f`
- Nach Änderung an config.json: `sudo systemctl restart werkstatt-bruecke`

Die Werkstatt-Seite: **http://werkstatt.local:8787** auf jedem Gerät im selben WLAN öffnen. Falls `werkstatt.local` nicht geht, die IP-Adresse des Pi nehmen (`hostname -I` auf dem Pi).

## Schritt 7: Mit Rohling verbinden (optional)

Damit der Status in Rohling an der Maschine erscheint:

1. **Datenbank einmal erweitern:** die Datei `supabase/werkstatt.sql` im Supabase-SQL-Editor ausführen (nach `team.sql`). Mehrfaches Ausführen schadet nicht.
2. **Eigenes Konto für die Brücke:** in Rohling ein neues Teammitglied einladen, z. B. „Werkstatt-Brücke“, mit einer eigenen E-Mail-Adresse und Berechtigung **Mitarbeiter** (nicht „Nur lesen“). Mit dem Einladungscode registrieren.
3. In `config.json` den Block `"supabase"` ausfüllen:
   - `url` und `key` stehen schon drin: dieselbe Adresse und derselbe öffentliche Schlüssel, die auch die Rohling-Seite benutzt.
   - `email` und `passwort`: das Konto aus Punkt 2.
4. `node bruecke.js --pruefen`, dann `sudo systemctl restart werkstatt-bruecke`.
5. In Rohling die Maschine öffnen: „Live aus der Werkstatt“ zeigt Status, Fortschritt und fertig ca., „Kamerabild ansehen“ das letzte Bild.

Kamerabilder werden während eines Drucks alle 60 Sekunden, sonst alle 10 Minuten geschickt (einstellbar mit `bild_sekunden` und `bild_sekunden_leerlauf`). Es wird immer nur das letzte Bild gespeichert.

---

## Wenn etwas nicht geht

| Meldung | Was tun |
|---|---|
| Zugangscode falsch oder LAN-Zugriff aus | Code am Druckerdisplay neu ablesen (er ändert sich, wenn man ihn erneuert). Sonst LAN-Only-Modus einschalten (Schritt 1). |
| Kamera antwortet nicht (Port 6000) | LAN-Liveview am Drucker einschalten, Drucker neu starten. |
| nicht erreichbar unter http://… | Drucker an? IP richtig? Pi im selben Netz (nicht im Gast-WLAN)? |
| Moonraker verlangt einen API-Schlüssel | `"api_key"` in config.json eintragen. |
| ffmpeg fehlt | `sudo apt install -y ffmpeg` |
| RTSP-Bild fehlgeschlagen | RTSP-Adresse und Kamerakonto prüfen, `stream2` statt `stream1` versuchen. |
| Bild zu groß für Rohling | Kleineren Stream nehmen (stream2). Auf der Werkstatt-Seite erscheint es trotzdem. |
| Anmeldung bei Rohling fehlgeschlagen | E-Mail und Passwort des Brücken-Kontos prüfen, Einladung angenommen? |
| supabase/werkstatt.sql ist noch nicht eingespielt | Schritt 7, Punkt 1. |
| In Rohling steht „Keine Meldung“ | Pi läuft nicht oder hat kein Internet. `systemctl status werkstatt-bruecke`. |

## Sicherheit

- Die Brücke liest nur und kann keinen Druck starten oder stoppen.
- Die Werkstatt-Seite ist für alle im selben Netz sichtbar. Kunden und Gäste ins **Gast-WLAN**. Port 8787 **nie** im Router ins Internet freigeben. Wer die Seite nur am Pi selbst braucht: `"nur_dieses_geraet": true` in config.json.
- Für unterwegs ist der Weg über Rohling gedacht (Schritt 7), nicht über eine Portfreigabe.
