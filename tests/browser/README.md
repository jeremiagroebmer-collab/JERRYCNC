# Werkzeugmontage im Browser prüfen

1. Python Playwright mit Chromium installieren: `python -m pip install playwright`, dann `python -m playwright install chromium`.
2. Im Repository: `python tests/browser/werkzeugmontage.py`. Optional mit `CHROMIUM_PATH` auf ein vorhandenes Chromium zeigen.
3. Ergänzend: `node --test tests/*.test.cjs`.

Der Browser-Test liefert die Dateien direkt aus dem Checkout und blockiert externe Zugriffe. Er nutzt nur erfundene Datensätze und prüft bei 320, 390 und 1280 Pixeln: grafische Werkzeuganlage, gefilterte Montage, freie/gesperrte Teile, QR-Link und QR-Bild, Ausspannmaß und 3D, Maschinen- und Auftragszuordnung, Neuladen und Ausbau. Der Test deckt außerdem die fest sichtbare Zeichnung auf einem kleinen Touch-Viewport, L1 per Tipp und Tastatur, Eckenfase mit Komma, unzulässige Maße und die getrennten Felder für Gesamt- und Montagelänge am ER32-Halter ab. Kamera-Hardware, externe Synchronisierung und reale Vermessung sind nicht Teil des Tests.
