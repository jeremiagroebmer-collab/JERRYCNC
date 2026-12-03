# Kundenportal: Einrichtung und Freigabe

Öffentliche Kundenseite: `/kunden/`. Interner Ablauf: CNC OS → **Aufträge → Online-Anfragen**. Beide Ansichten bleiben im gleichen Projekt und können unter derselben Domain betrieben werden. Die Vorschau im Repository ist absichtlich nicht zum Versand freigeschaltet.

## Vor dem Start

1. Geschäftlichen Auftritt und Kontakt bestätigen: Name/Firma, geschäftliche E-Mail und Telefonnummer, Impressum und Datenschutzhinweise für das tatsächliche Angebot erstellen und prüfen lassen. Datenschutz für Uploads, eingesetzte Dienstleister, Aufbewahrung/Löschung und Zugriffsrechte klären. Keine privaten Daten oder fremden Referenzfotos ohne Freigabe veröffentlichen.
2. Einen Hoster mit HTTPS und passenden Bedingungen für die geschäftliche Seite verwenden. GitHub bleibt das Code-Repository. Prüfen, ob der interne CNC-OS-Login und die Offline-App auf der gewählten Domain wie erwartet funktionieren.
3. In **einem Testprojekt** das vorhandene Supabase-Basisschema einrichten und danach `supabase/customer-inquiries.sql` anwenden. Zielorganisation anhand des bestehenden Arbeitsbereichs prüfen, und nur den benötigten Teamkonten Zugriff geben. Bei einem bestehenden Projekt zuerst sichern und die Migration im Testprojekt prüfen, nie das Basisschema erneut blind ausführen.
4. Eine Turnstile-Site für die freigegebene Domain anlegen; nur den Site Key im Frontend setzen. Supabase-Servergeheimnisse `CNC_INQUIRY_ORG` (Ziel-UUID), `CNC_TURNSTILE_SECRET` (privat) und `CNC_PORTAL_ORIGINS` (exakte HTTPS-Ursprünge, kommagetrennt, ohne Pfad) setzen. Supabase stellt `SUPABASE_URL` und `SUPABASE_SERVICE_ROLE_KEY` serverseitig bereit. Nie einen Server-Key im Repo, im Browser oder im Chat hinterlegen.
5. Die Funktion `customer-inquiry` als öffentlichen Eingang deployen (`supabase functions deploy customer-inquiry --no-verify-jwt`). Die Funktion prüft die Aktion und den Hostnamen des Spamschutz-Tokens serverseitig. Andere Funktionen nicht anonym freischalten. Danach `kunden/portal-config.js` mit der HTTPS-Funktions-URL, dem öffentlichen Site Key, Rechtstext-Links und freigegebenen Kontaktdaten befüllen.
6. Im Testsystem mit Beispieldaten prüfen: abgesendete Anfrage kommt am zweiten Gerät an; Wiederholung erzeugt keine zweite Anfrage; anonyme und fremde Firmenkonten können weder Einträge noch Anhänge lesen; Anhang kann nur aus dem richtigen Firmenkonto geladen werden; Berechtigungen nach Abmeldung und Refresh erneut prüfen. Backup- und Löschprozess für **Datenbank und private Dateien** einrichten. Nicht mit echten Kunden testen, solange diese Checks offen sind.

## Betrieb und Grenzen

- Der Kunde sieht nach erfolgreicher Speicherung eine eindeutige Eingangsnummer auf der Website. Es wird keine automatische E-Mail versendet. Angebot, Angebotsversand und Freigabe laufen über den bestehenden internen Ablauf. Es werden weder Zahlungen ausgelöst noch verbindliche Angebote automatisch erstellt.
- Anhänge werden privat gespeichert und als Download angeboten, nicht als HTML angezeigt. Dateigröße und Dateityp sind begrenzt; das ist kein Virenscan. Unbekannte Dateien nur mit den im Betrieb vorgesehenen Schutzmaßnahmen öffnen.
- Das Team übernimmt eine Anfrage erst nach Prüfung in die Kalkulation. Die Übernahme nutzt eine feste ID, bleibt im bestehenden CNC-OS-Arbeitsbereich und funktioniert ohne erneute Eingabe. Übernommene Daten werden dort wie andere CNC-OS-Daten lokal gespeichert bzw. über den eingerichteten Abgleich synchronisiert. Die Datei selbst bleibt im privaten Portal-Speicher. CNC OS nur auf vertrauenswürdigen Geräten betreiben; die Browserdaten bestehender Aufträge werden durch Abmelden nicht automatisch gelöscht. Sicherungsexporte enthalten keinen Dateiinhalt.
- CAD und CNC gehen in den CNC-Bereich, Druckaufträge in den 3D-Druck-Bereich. Telefon- und E-Mail-Anfragen bleiben über **Neue Anfrage** manuell erfassbar.
- Die Website-Anfrage bleibt auch nach der Übernahme im Eingang erhalten. Vor Kundeneinsatz eine Aufbewahrungsregel und einen verantwortlichen Prozess für Löschung von Eingangsdatensatz, Anhang und ggf. übernommener Arbeitskopie festlegen. Bei unklarer Netzstörung kann ein unzugeordneter Upload entstehen; nur nach Abgleich mit den gespeicherten Dateipfaden und ausreichender Wartezeit bereinigen.

Herstellerdokumentation: [Supabase Funktionskonfiguration](https://supabase.com/docs/guides/functions/function-configuration) · [Turnstile serverseitig prüfen](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).

## 3D-Druck-Material in der Kundenauswahl

Nach Freigabe `CNC_PUBLIC_PRINT_CATALOG=1` am Server setzen und die Materialstammdaten des richtigen Firmenkontos synchronisieren. Der Katalog wird aus dessen gespeichertem CNC-OS-Stand erzeugt. Er liefert nur freigegebene Druckmaterial-Bezeichnungen und Datensatzschlüssel, keine Mengen, Reservierungen, Preise oder internen Lagerdaten. Kontrolliert vor Aktivierung die öffentlich sichtbaren Materialbezeichnungen, insbesondere auf Kundennamen oder interne Kennungen. Hilfsmittel sind ausgeschlossen. Die Datenbankmigration darf erneut ausgeführt werden, um Kundentyp und Materialfelder zu ergänzen.

Der Kunde kann frei schreiben. Eindeutige Katalogtreffer werden per Datensatzschlüssel übernommen. Freitext oder nicht mehr vorhandene Einträge werden als „Neues Material“ markiert, aber nicht automatisch im Lager angelegt. Erst mit erfasstem Materialbedarf ist die Aussage „Genug/Zu wenig“ möglich; leeres freies Lager bzw. unbekannter Bestand werden separat ausgewiesen. Beim tatsächlichen Verbrauch gilt weiterhin das bestehende Buchungs- und Reservierungsverfahren.

## Angaben, die vor Veröffentlichung noch fehlen
Im Kontaktbereich freigegebene Firmen-E-Mail und gegebenenfalls Telefonnummer
in `portal-config.js` ergänzen. Impressum und Datenschutzhinweise verlinken;
keine Platzhalterdaten veröffentlichen. Die zwei zugeordneten Modellfotos
bleiben als Referenzbilder gekennzeichnet; bei späterem Austausch die
Bildnachweise entsprechend aktualisieren.
