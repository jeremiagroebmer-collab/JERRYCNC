# Werkzeuggalerie im ER-Futter-Stil

Die Fotovorlagen liefern Silhouette und Proportionen. In `linien.py` sind Schneiden, Nuten, Ringe und Materialflächen als individuell gesetzte Kurven beschrieben. Die Galerie verwendet keine Bildfilter, Rasterbilder, Farbverläufe oder generischen Innenformen. Der freigegebene ER-Halter und der Gewindebohrer bleiben unverändert.

Reproduktion aus dem Repository-Stamm:
```sh
git show ca547eb0711b072914d9b3ef95f527261fd4735c:werkzeugkonturen.js > /tmp/rohling-foto-umrisse.js
python3 tools/werkzeugbilder/linien.py /tmp/rohling-foto-umrisse.js /tmp/rohling-illustrationen
```
`fototrace.py` und `zeichnen.py` sind frühere Entwurfswerkzeuge, nicht die Quelle der neuen Innenflächen. Technische Maßskizzen und Montagegeometrie bleiben getrennt. Beim Austausch der Katalogdatei die Versionsnummer in `index.html` und `sw.js` gemeinsam aktualisieren.
