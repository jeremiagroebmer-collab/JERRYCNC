# Werkzeuggalerie im ER-Futter-Stil

Die Fotovorlagen liefern Silhouette und Proportionen. In `linien.py` sind Schneiden, Nuten, Ringe und Materialflächen als individuell gesetzte Kurven beschrieben. Die Galerie verwendet keine Bildfilter, Rasterbilder, Farbverläufe oder generischen Innenformen. Der freigegebene ER-Halter und der Gewindebohrer bleiben unverändert.

Reproduktion aus dem Repository-Stamm:
```sh
git show ca547eb0711b072914d9b3ef95f527261fd4735c:werkzeugkonturen.js > /tmp/rohling-foto-umrisse.js
python3 tools/werkzeugbilder/linien.py /tmp/rohling-foto-umrisse.js /tmp/rohling-illustrationen
```
`fototrace.py` und `zeichnen.py` sind frühere Entwurfswerkzeuge, nicht die Quelle der neuen Innenflächen. Technische Maßskizzen und Montagegeometrie bleiben getrennt. Beim Austausch der Katalogdatei die Versionsnummer in `index.html` und `sw.js` gemeinsam aktualisieren.

## Kurvenkorrektur und Messerköpfe

`messer.py` enthält vier separat nach den Fotovorlagen konstruierte Fräsköpfe und eine korrigierte Wendeschneidplatte mit offener Bohrung. `kanten.py` entfernt kleine Treppen in den Konturen und ersetzt sie durch kurze Kurven; ausgeprägte Schultern und Zahnspitzen bleiben erhalten. Die oberste Konturlinie verwendet dieselbe Kurve wie die Schnittmaske, damit keine Doppelkanten entstehen.

```sh
git show 87b78d95f1d1481275633cfffdc7fedf71547d56:werkzeugkonturen.js > /tmp/rohling-klare-linien.js
python3 tools/werkzeugbilder/kanten.py /tmp/rohling-klare-linien.js /tmp/rohling-glatte-kanten
```

## Korrekturen an Scheibenfräsern, Aufnahmen und Schäften

`korrekturen/` enthält 15 überarbeitete, eigenständige Katalogvektoren nach den Originalfotos. `werkzeug_fixes.py` übernimmt diese und ersetzt beim Senker und Gewindeformer ausschließlich die Schaftseite. Die Vorderseite bleibt aus der vorherigen Ausgabe erhalten. Das freigegebene ER-Futter bleibt unverändert.

```sh
git show 0cce1e88e90c73b13a0d5244bc1e86d2872a0e10:werkzeugkonturen.js > /tmp/rohling-katalog-basis.js
python3 tools/werkzeugbilder/werkzeug_fixes.py /tmp/rohling-katalog-basis.js /tmp/rohling-katalog-neu tools/werkzeugbilder/korrekturen
```

Bohrfutter und Maul-Ringschlüssel entsprechen der freigegebenen Vergleichsvorschau. Für die Spannzange bleibt die Darstellung davor aktiv.


## Fräsdorn, Messuhr und Spindelwerkzeuge

Fräsdorn, Messuhr, Spindeltaster, Fein-Ausdrehkopf und Sonderaufnahme wurden
als eigenständige SVGs nach den Fotovorlagen neu konstruiert. Die Galerie
rendert alle 50 Abbildungen als Inline-Vektoren und nutzt auf breiten
Bildschirmen größere Zeichenflächen. Maßzeichnungen wurden nicht verändert.
