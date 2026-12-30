# Werkstatt-Brücke für den ESP32 (Testphase)

Ein ESP32 liest die Drucker im Werkstatt-WLAN und meldet sie an Rohling, im selben Format wie die Brücke für den Raspberry Pi (`../bruecke.js`). Rohling merkt keinen Unterschied. Die Brücke liest nur und steuert nichts.

**Anleitung Schritt für Schritt, mit Knopf zum Aufspielen:**
https://jeremiagroebmer-collab.github.io/JERRYCNC/werkstatt-bruecke/esp32/installieren/

## Was es kann

- Bambu Lab P1S, P1P, X1, A1 über MQTT im Heimnetz (Port 8883, LAN-Zugangscode): Zustand, Fortschritt, Restzeit, Schicht, Auftrag, AMS-Filament, Fehlercode
- Klipper-Drucker über Moonraker (Port 7125), z. B. Snapmaker U1
- bis zu 4 Drucker
- Meldung an Rohling alle 20 Sekunden über `werkstatt_melden` (wie `../supabase/werkstatt.sql`)
- eigene Statusseite im WLAN: `http://rohling-werkstatt.local`, dazu `/status.json`
- Einrichtung am Handy über ein eigenes WLAN „Rohling-Werkstatt-XXXX“ (Passwort `rohling123`), Einstellungen geschützt mit einem Seiten-Passwort (Benutzer `admin`)
- Update ohne Kabel über die Einstellungsseite
- Zurücksetzen: im Betrieb die Taste BOOT 10 Sekunden halten

- Kamerabilder der Bambu P1S/P1P/A1 an Rohling: jede Minute beim Drucken, sonst alle 10 Minuten. Braucht ein Board mit PSRAM (z. B. Freenove ESP32-S3 N8R8). Ohne PSRAM meldet der ESP32 nur den Zustand. Am Drucker muss „LAN Only Liveview“ an sein.

Nicht dabei (dafür kommt der Raspberry Pi): mehr als 4 Drucker, Kameras mit RTSP (X1) und eigene Netzwerkkameras.

## Ordner

| Datei | Inhalt |
|---|---|
| `rohling_werkstatt_esp32/rohling_werkstatt_esp32.ino` | das Programm (Arduino) |
| `installieren/index.html` | Anleitung und Aufspielen im Browser (Chrome oder Edge) |
| `installieren/firmware/*-erstinstallation.bin` | zum ersten Aufspielen (Adresse 0x0) |
| `installieren/firmware/*-update.bin` | für das Update über die Einstellungsseite |
| `installieren/vendor/esp-web-tools/` | ESP Web Tools 10.5.2 (Apache-2.0), damit die Seite nichts von fremden Servern lädt |

## Sicherheit

- Im Programm stehen keine Passwörter. Nur die öffentliche Supabase-Adresse und der öffentliche Schlüssel, die auch in der App stehen.
- WLAN-Passwort, Zugangscodes und das Passwort des Brücken-Kontos speichert der ESP32 nur bei sich (NVS). Die Einstellungsseite zeigt sie nie wieder an.
- Die Verbindung zu Rohling prüft das Zertifikat. Die Verbindung zu den Druckern bleibt im Heimnetz (die Drucker haben eigene Zertifikate, die nicht geprüft werden können).
- Für die Brücke ein eigenes Rohling-Konto mit der Berechtigung „Mitarbeiter“ verwenden, nicht das eigene.

## Selbst übersetzen (nur wenn nötig)

Arduino IDE 2 mit dem Boardpaket **esp32 von Espressif, Version 4.0.0** und den Bibliotheken **PubSubClient 2.8** und **ArduinoJson 7**.
Einstellungen: Board „ESP32 Dev Module“ (oder „ESP32S3 Dev Module“, dann *USB CDC On Boot: Enabled* und *PSRAM: OPI PSRAM*), *Partition Scheme: Minimal SPIFFS (1.9MB APP with OTA)*.
Mit älteren Boardpaketen (3.x) läuft es auch, die Verbindung zu Rohling wird dann aber ohne Zertifikatsprüfung aufgebaut.

Die fertigen Dateien entstehen mit `arduino-cli compile --fqbn esp32:esp32:esp32:PartitionScheme=min_spiffs` (S3: `esp32:esp32:esp32s3:PartitionScheme=min_spiffs,CDCOnBoot=cdc,PSRAM=opi`) und `esptool merge-bin` (Bootloader 0x1000 bzw. 0x0 beim S3, Partitionen 0x8000, boot_app0 0xe000, Programm 0x10000).
