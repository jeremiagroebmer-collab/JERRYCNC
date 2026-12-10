# Werkzeuggalerie: fotoorientierte Vektoren

Die gesammelten Werkzeugfotos und ihre Pfadkonturen sind die festen Vorlagen für 48 Darstellungen. Die Zeichnungen verwenden deren Proportionen, Außenkanten und sichtbare Merkmale. Farbflächen und ausgewählte Detailpfade sind vereinfacht; die Herstellerfotos und Beschriftungen selbst sind nicht Teil der ausgelieferten Galerie.

Das freigegebene ER-Futter und der bestehende Gewindebohrer werden bytegleich beibehalten. `zeichnen.py` dient als frühere Stilprobe und reproduziert nur diese vorherige Generation; es wird nicht zum Erzeugen des aktuellen Katalogs verwendet. Maßskizzen und Montagegeometrie bleiben getrennt.

Regeneration aus der Projektsammlung: `python3 tools/werkzeugbilder/fototrace.py . /pfad/zur/sammlung`. Benötigt Pillow, NumPy, OpenCV und PyMuPDF sowie die zwei privaten Vorlagenarchive in `reference-out` und `reference-trace`. Ausgaben (JS, SVG und private Gegenüberstellung) liegen in `/tmp/ref-out`. Die Vorlagenarchive gehören nicht ins Repository. Vor dem Austausch die Vorschau gegen die Fotos prüfen und die Versionen in `index.html` sowie `sw.js` gemeinsam aktualisieren.
