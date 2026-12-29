/* Rohling Vorhaben & Aufgaben: wer macht was bis wann, als Zeitstrahl.
   Vorhaben (Projekte) mit Aufgaben, Personen oder „Gemeinsam“, Fristen, Status, Erinnerungen,
   Vorlagen für künftige Vorhaben und Kalenderdatei (.ics) mit Erinnerung fürs Handy.
   Reine Funktionen ohne Oberfläche. Gespeichert als eine Zeile in db.settings (wie das Gesellschafter-Konto),
   damit Sicherung und Team-Abgleich ohne Änderung mitlaufen. */
(function(root){
'use strict';
const ID='cncos-vorhaben';
const ALLE='alle';
const STATUS={offen:'Offen',laeuft:'In Arbeit',erledigt:'Erledigt'};
const NEXT={offen:'laeuft',laeuft:'erledigt',erledigt:'offen'};
const PRIO={normal:'Normal',hoch:'Wichtig'};
const MONTHS=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const list=v=>Array.isArray(v)?v:[];
const clean=(v,max)=>String(v===undefined||v===null?'':v).replace(/\s+/g,' ').trim().slice(0,max);
const note=(v,max)=>String(v===undefined||v===null?'':v).replace(/\r/g,'').replace(/[^\S\n]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim().slice(0,max);
const isDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d||''))&&!Number.isNaN(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const uid=p=>p+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);
function addDays(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+Math.round(n));return d.toISOString().slice(0,10)}
function diffDays(a,b){return Math.round((Date.parse(a+'T12:00:00Z')-Date.parse(b+'T12:00:00Z'))/86400000)}

function row(db){return list(db&&db.settings).find(x=>x&&x.id===ID)||null}
function get(db){const r=row(db)||{};return {people:list(r.people),projects:list(r.projects),tasks:list(r.tasks),templates:list(r.templates)}}
function ensure(db){db.settings=list(db.settings);let r=row(db);if(!r){r={id:ID,number:'VORHABEN',title:'Vorhaben & Aufgaben',people:[],projects:[],tasks:[],templates:[]};db.settings.push(r)}
 for(const k of['people','projects','tasks','templates'])r[k]=list(r[k]);return r}

// ---------- Personen ----------
// Ohne gespeicherte Personen schlägt die Oberfläche Namen vor (Gesellschafter, Mitarbeiter); hier nur speichern.
function setPeople(db,names){
 const want=[];for(const n of list(names)){const x=clean(n,40);if(x&&!want.some(w=>w.toLowerCase()===x.toLowerCase()))want.push(x)}
 if(want.length>12)throw Error('Höchstens 12 Personen.');
 if(want.some(n=>n.toLowerCase()==='gemeinsam'))throw Error('„Gemeinsam“ gibt es schon von selbst.');
 const r=ensure(db),old=r.people;
 r.people=want.map(n=>old.find(p=>p.name.toLowerCase()===n.toLowerCase())||{id:uid('per'),name:n});
 const ids=new Set(r.people.map(p=>p.id));for(const t of r.tasks)if(t.who!==ALLE&&!ids.has(t.who))t.who=ALLE;
 return r.people}
function personName(db,id){if(id===ALLE)return 'Gemeinsam';const p=get(db).people.find(x=>x.id===id);return p?p.name:'Gemeinsam'}

// ---------- Vorhaben ----------
function addProject(db,{title,start,note:noteText}={}){
 const t=clean(title,80);if(!t)throw Error('Bitte einen Namen für das Vorhaben eingeben.');
 if(start&&!isDay(start))throw Error('Bitte ein gültiges Startdatum wählen.');
 const r=ensure(db);if(r.projects.some(p=>p.title.toLowerCase()===t.toLowerCase()))throw Error('Ein Vorhaben mit diesem Namen gibt es schon.');
 const p={id:uid('vh'),title:t,start:start||'',note:note(noteText,400)};r.projects.push(p);return p}
function updateProject(db,id,patch={}){const r=ensure(db),p=r.projects.find(x=>x.id===id);if(!p)throw Error('Vorhaben nicht gefunden.');
 if('title' in patch){const t=clean(patch.title,80);if(!t)throw Error('Bitte einen Namen für das Vorhaben eingeben.');if(r.projects.some(x=>x!==p&&x.title.toLowerCase()===t.toLowerCase()))throw Error('Ein Vorhaben mit diesem Namen gibt es schon.');p.title=t}
 if('start' in patch){if(patch.start&&!isDay(patch.start))throw Error('Bitte ein gültiges Startdatum wählen.');p.start=patch.start||''}
 if('note' in patch)p.note=note(patch.note,400);return p}
function removeProject(db,id){const r=ensure(db),i=r.projects.findIndex(p=>p.id===id);if(i<0)throw Error('Vorhaben nicht gefunden.');const removed=r.tasks.filter(t=>t.project===id);r.tasks=r.tasks.filter(t=>t.project!==id);const [p]=r.projects.splice(i,1);return {project:p,tasks:removed}}
function progress(db,id){const ts=get(db).tasks.filter(t=>t.project===id);const done=ts.filter(t=>t.status==='erledigt').length;
 const dues=ts.map(t=>t.due).filter(Boolean).sort();return {total:ts.length,done,pct:ts.length?Math.round(done/ts.length*100):0,first:dues[0]||'',last:dues[dues.length-1]||''}}

// ---------- Aufgaben ----------
function checkTask(r,x){
 const title=clean(x.title,140);if(!title)throw Error('Bitte beschreiben, was zu tun ist.');
 if(!r.projects.some(p=>p.id===x.project))throw Error('Bitte ein Vorhaben wählen.');
 const who=x.who||ALLE;if(who!==ALLE&&!r.people.some(p=>p.id===who))throw Error('Diese Person gibt es nicht.');
 if(x.due&&!isDay(x.due))throw Error('Bitte eine gültige Frist wählen.');
 const status=x.status||'offen';if(!STATUS[status])throw Error('Unbekannter Status.');
 const prio=x.prio||'normal';if(!PRIO[prio])throw Error('Unbekannte Wichtigkeit.');
 const remind=x.remind===undefined||x.remind===null||x.remind===''?3:Number(x.remind);if(!Number.isInteger(remind)||remind<0||remind>60)throw Error('Erinnerung: 0 bis 60 Tage vorher.');
 return {title,project:x.project,who,due:x.due||'',status,prio,remind,cat:clean(x.cat,30),note:note(x.note,600)}}
function addTask(db,x={},now){const r=ensure(db),t={id:uid('auf'),...checkTask(r,x),created:now||new Date().toISOString()};if(t.status==='erledigt')t.doneAt=t.created;r.tasks.push(t);return t}
function updateTask(db,id,patch={},now){const r=ensure(db),t=r.tasks.find(x=>x.id===id);if(!t)throw Error('Aufgabe nicht gefunden.');
 const next=checkTask(r,{...t,...patch});const was=t.status;Object.assign(t,next);
 if(t.status==='erledigt'&&was!=='erledigt')t.doneAt=now||new Date().toISOString();if(t.status!=='erledigt')delete t.doneAt;return t}
function cycleStatus(db,id,now){const t=get(db).tasks.find(x=>x.id===id);if(!t)throw Error('Aufgabe nicht gefunden.');return updateTask(db,id,{status:NEXT[t.status]||'offen'},now)}
function removeTask(db,id){const r=ensure(db),i=r.tasks.findIndex(t=>t.id===id);if(i<0)throw Error('Aufgabe nicht gefunden.');return r.tasks.splice(i,1)[0]}

// Dringlichkeit relativ zu heute
function urgency(t,today){if(t.status==='erledigt')return 'erledigt';if(!t.due)return 'ohne';const n=diffDays(t.due,today);
 if(n<0)return 'ueberfaellig';if(n===0)return 'heute';if(n<=Math.max(3,Number(t.remind)||0))return 'bald';return 'spaeter'}
function sortTasks(a,b){return (a.due||'9999-99-99').localeCompare(b.due||'9999-99-99')||(a.prio==='hoch'?-1:0)-(b.prio==='hoch'?-1:0)||a.title.localeCompare(b.title,'de')}
function matches(t,{person,project}={}){if(project&&t.project!==project)return false;if(person==='alle')return t.who===ALLE;if(person)return t.who===person||t.who===ALLE;return true}

// Zeitstrahl: Überfälliges zuerst, dann je Monat, dann ohne Frist; Erledigtes auf Wunsch am Ende
function timeline(db,{today,person,project,showDone}={}){
 const all=get(db).tasks.filter(t=>matches(t,{person,project})).sort(sortTasks);
 const open=all.filter(t=>t.status!=='erledigt'),out={overdue:[],months:[],noDue:[],done:[],today};
 for(const t of open){if(!t.due){out.noDue.push(t);continue}if(t.due<today){out.overdue.push(t);continue}
  const key=t.due.slice(0,7);let g=out.months.find(m=>m.key===key);if(!g){const [y,m]=key.split('-').map(Number);g={key,label:MONTHS[m-1]+' '+y,tasks:[]};out.months.push(g)}g.tasks.push(t)}
 if(showDone)out.done=all.filter(t=>t.status==='erledigt').sort((a,b)=>String(b.doneAt||'').localeCompare(String(a.doneAt||'')));
 out.count={open:open.length,done:all.length-open.length,overdue:out.overdue.length};return out}

// Erinnerungen: offen und überfällig oder innerhalb der Vorwarnzeit der Aufgabe
function reminders(db,today,{person}={}){return get(db).tasks.filter(t=>t.status!=='erledigt'&&t.due&&matches(t,{person})&&diffDays(t.due,today)<=(Number.isFinite(Number(t.remind))?Number(t.remind):3)).sort(sortTasks)}

// Wer hat wie viel offen
function load(db,today){const g=get(db),rows=[...g.people.map(p=>({id:p.id,name:p.name})),{id:ALLE,name:'Gemeinsam'}];
 return rows.map(p=>{const ts=g.tasks.filter(t=>t.who===p.id&&t.status!=='erledigt').sort(sortTasks);return {...p,open:ts.length,overdue:ts.filter(t=>t.due&&t.due<today).length,doing:ts.filter(t=>t.status==='laeuft').length,next:ts.find(t=>t.due)||null}})}

// ---------- Vorlagen ----------
// who: 'A','B','C' … steht für die 1., 2., 3. Person; 'alle' für gemeinsam. d: Tage ab Start, null = ohne Frist.
const T=(t,who,d,cat,note,prio)=>({t,who,d,cat,note:note||'',prio:prio||'normal'});
const TEMPLATES=[
 {id:'aufbau-rohling',title:'Aufbauplan Rohling 2027',builtin:true,
  short:'Von der Gründung bis zur Werkstatt, nach dem Plan aus der Simulation. Erst INPS und Steuern klären, dann gründen, von zu Hause verkaufen, die Werkstatt erst ab drei Monaten über 1.000 € Umsatz.',
  roles:{A:'Termine, Gespräche, Kunden, Papierkram',B:'Technik: Drucker, CNC, Kundenseite, Rohling, Werkstatt'},
  description:'Alles, was für Rohling ansteht, nach dem Plan aus der Simulation: erst INPS und Steuern klären, dann gründen, von zu Hause verkaufen und die Werkstatt erst mieten, wenn der Umsatz drei Monate in Folge über 1.000 € liegt. Dazu Kundenseite, wiederkehrende Einnahmen, CNC und alle Ideen aus dem Strategie-Dokument. Die Fristen sind ein Vorschlag, bitte anpassen.',
  tasks:[
   T('Lagerbestand und Preise für ASA, ABS und TPU nachtragen','B',14,'Werkstatt'),
   T('Steuerberater: INPS-Pflicht neben dem Vollzeitjob, IRAP und OHG gegen zwei Einzelfirmen schriftlich klären','A',14,'Gründung','Vor dem Notar. Größter Hebel der Simulation: Müsst ihr den INPS-Festbeitrag zahlen, kostet das 8.921 € im Jahr und 2028 wird ein Verlustjahr. Als OHG-Gesellschafter ist das Pauschalsystem ausgeschlossen.','hoch'),
   T('Beide Arbeitsverträge prüfen: Nebentätigkeit melden, kein Wettbewerb zum Arbeitgeber','alle',14,'Gründung','Treuepflicht nach Art. 2105 Codice civile: keine Geschäfte, die dem Arbeitgeber Konkurrenz machen.'),
   T('Notar-Angebot für die OHG-Gründung einholen','A',14,'Gründung','Richtwert 1.700–3.000 € mit Steuern und Gebühren. Im Plan-Rechner sind 2.500 € angesetzt.'),
   T('Versicherung fragen: Drucker zu Hause gewerblich nutzen (Hausrat, Brand)','A',28,'Recht','Hausratversicherungen zahlen bei gewerblicher Nutzung oft nicht.'),
   T('Plan-Rechner mit den echten Angeboten neu rechnen (Steuerberater, Notar, Versicherung)','B',30,'Geld','Die Zahlen kommen aus den Gesprächen mit Steuerberater, Notar und Versicherung. Rohling → Geld & Firma → Plan-Rechner.'),
   T('Entscheidung Rechtsform: OHG, GmbH oder zwei Einzelfirmen','alle',28,'Gründung','Schwelle 1 im Fahrplan: der Vergleich muss für die OHG sprechen.','hoch'),
   T('Gesellschaftsvertrag vorbereiten: Zweck, Einlagen, Gewinnverteilung, Entnahmen, Unterschriften, Ausstieg, Streit','alle',35,'Gründung','Checkliste im Reiter „OHG & Gründung“.'),
   T('Je Drucker festlegen: Sacheinlage mit Wert oder Vermietung an die OHG','alle',35,'Gründung'),
   T('Einlage einzahlen: je 2.250 €, zusammen 4.500 €','alle',42,'Geld','Laut Simulation reichen 3.000 € nicht: Notar und Kammer sind sofort fällig. 4.500 € halten die Kasse in 9 von 10 Verläufen im Plus.','hoch'),
   T('Termin beim Notar vereinbaren, Gesellschaftsvertrag vorab schicken','A',42,'Gründung'),
   T('Notartermin: Gesellschaftsvertrag unterschreiben','alle',49,'Gründung','Beide müssen persönlich dabei sein.','hoch'),
   T('Eintragung im Handelsregister der Handelskammer Bozen, Partita IVA','A',56,'Gründung'),
   T('Handwerksverzeichnis und INPS: nur anmelden, wenn der Steuerberater es verlangt','A',63,'Gründung','Mindestbeitrag 2025: 4.460,64 € je Gesellschafter, der gewohnheitsmäßig und überwiegend in der Firma arbeitet. Neben einem Vollzeitjob meist nicht.'),
   T('Geschäftskonto eröffnen','A',63,'Geld'),
   T('Betriebs- und Produkthaftpflicht abschließen','A',70,'Recht','Vor dem ersten echten Auftrag: in der OHG haftet jeder privat.','hoch'),
   T('Gesellschafter-Konto in Rohling einrichten (Anteile, Stundensatz, Rücklage)','B',70,'Geld'),
   T('Drucker zu Hause sicher aufstellen: Rauchmelder, Feuerlöscher, feuerfeste Unterlage','B',75,'Werkstatt','Bis zur Werkstatt-Schwelle wird zu Hause gefertigt, ohne Miete.'),
   T('Werkstatt einrichten: Strom, WLAN, Rauchmelder, Feuerlöscher, Drucker aufstellen','B',445,'Werkstatt','Ab hier hängen alle Werkstatt-Aufgaben daran. Kommt die Werkstatt früher oder später: beim Vorhaben „Fristen verschieben“ ab diesem Datum.','hoch'),
   T('Konto für die Werkstatt-Brücke registrieren (Einladungscode, Berechtigung Mitarbeiter)','B',448,'Werkstatt-Brücke','Den Code erst kurz vorher unter Einstellungen → Team erzeugen, er gilt höchstens 30 Tage. Eigene E-Mail nur für die Brücke.'),
   T('Raspberry Pi oder alten Laptop für die Werkstatt-Brücke besorgen','B',448,'Werkstatt-Brücke','Ca. 80–130 €. Ein Gerät reicht für alle Drucker und Kameras.'),
   T('NFC-Aufkleber (NTAG215) kaufen und an jede Maschine kleben','B',450,'Werkstatt','In Rohling: Maschine öffnen, „Auf NFC-Aufkleber schreiben“.'),
   T('Werkstatt-Brücke an P1S und U1 einrichten und testen','B',455,'Werkstatt-Brücke','Alle Einzelschritte: „Aus Vorlage“ → „Werkstatt-Brücke einrichten“. Anleitung: werkstatt-bruecke/LIESMICH.md'),
   T('Optional: IP-Kamera für die Fräse oder Drucker ohne Kamera','B',460,'Werkstatt-Brücke','Muss RTSP können, z. B. Tapo C200 oder C210, ca. 25–45 €.'),
   T('Steuertermine (und INPS-Raten, falls fällig) in Rohling unter Fristen eintragen','A',77,'Geld'),
   T('Pflichtangaben auf der Kundenseite: Partita IVA, Impressum, Datenschutz','B',88,'Kundenseite','Die Partita IVA kommt nach der Eintragung im Handelsregister.'),
   T('Herstellerangabe auf Produkten für Privatkunden (EU-Produktsicherheitsverordnung)','B',92,'Recht'),
   T('Kundenseite live schalten, Testversion beenden','B',95,'Kundenseite','','hoch'),
   T('Musterbox für Konstrukteure bauen (PLA, PETG, ASA, TPU, Harz, Aluminium)','B',100,'Vertrieb'),
   T('Brenner-Brücke: zweisprachiges Angebot, 10 Betriebe in Nordtirol und Bayern anschreiben','A',110,'Vertrieb'),
   T('Die ersten 5 echten Aufträge abwickeln und nachkalkulieren','alle',120,'Aufträge'),
   T('Prototypen-Partner: NOI Techpark und Uni Bozen (Ingenieurwesen) ansprechen','A',125,'Vertrieb'),
   T('Werkstatt-Ordnung: Schubladen-Einsatz als Muster bauen und fotografieren','B',130,'Vertrieb'),
   T('Schubladen-Muster drei Betrieben zeigen und nach Bedarf fragen','A',137,'Vertrieb'),
   T('Teile-Tresor: drei Betriebe im Wipptal fragen, welche Teile Stillstand verursachen','A',140,'Vertrieb'),
   T('Preise nachrechnen: decken sie alle Kosten?','alle',150,'Geld','Schwelle 2 im Fahrplan. Echte Zeiten und Kosten aus den ersten Aufträgen nehmen.','hoch'),
   T('Halbjahres-Check im Plan-Rechner: echte Aufträge, Wert je Auftrag und Stunden eintragen','alle',182,'Geld','Plan realistisch: rund 5.000 € Umsatz 2027 und 16.000 € 2028. Liegt ihr darunter, Szenario „Vorsichtig“ wählen und neu planen.','hoch'),
   T('Steuerrücklage: jeder legt 35–40 % seines Gewinnanteils privat zur Seite','alle',190,'Geld','Der OHG-Gewinn wird euch zugerechnet, auch ohne Entnahme. Die Einkommensteuer kommt im Folgejahr.'),
   T('Vereinskalender sammeln und Vereins-Jahrespakete anbieten','A',185,'Vertrieb'),
   T('Teile-Tresor für Betriebe starten (Monatsgebühr plus Stückpreis)','alle',200,'Angebot'),
   T('Hotel-Gästegeschenk als Muster drucken','B',203,'Vertrieb'),
   T('Drei Hotels im Wipptal das Gästegeschenk-Muster bringen','A',210,'Vertrieb'),
   T('Stillstand-Notdienst anbieten, sobald Teile im Teile-Tresor liegen','alle',240,'Angebot'),
   T('CNC über Partnerbetrieb: zwei Fräsereien in Sterzing oder Brixen ansprechen','A',275,'CNC'),
   T('Schwelle prüfen: 10 ernsthafte CNC-Anfragen in 3 Monaten? Dann eigene Fräse planen','alle',300,'CNC','Schwelle 3 im Fahrplan. Rechnen unter „Maschinen planen“.'),
   T('Kurs prüfen: Ende 2027 unter 400 € Umsatz im Monat? Dann Preise, Angebot oder Kundschaft ändern','alle',330,'Geld','Das entspricht dem vorsichtigen Szenario im Plan-Rechner.','hoch'),
   T('Schwelle Werkstatt prüfen: drei Monate in Folge über 1.000 € Umsatz?','alle',330,'Werkstatt','Erst dann mieten. Sonst alle drei Monate neu prüfen und mit „Fristen verschieben“ die Werkstatt-Aufgaben nach hinten schieben. Miete und Nebenkosten von 500 € brauchen rund 11 Aufträge zusätzlich im Monat.','hoch'),
   T('Jahresabschluss mit dem Steuerberater vorbereiten','A',345,'Geld'),
   T('Plan für 2028 machen (dieses Vorhaben als Vorlage speichern)','alle',350,'Planung'),
   T('Werkstatt-Raum suchen und Besichtigungen ausmachen','A',400,'Werkstatt','Nur wenn die Schwelle erreicht ist. Ein geteilter Raum oder eine Untermiete bei einem Betrieb senkt das Risiko.'),
   T('Werkstatt-Raum technisch prüfen: Strom, Internet, Brandschutz, Platz für Drucker und Fräse','B',410,'Werkstatt'),
   T('Mietvertrag für die Werkstatt auf die OHG abschließen','alle',430,'Werkstatt','','hoch'),
   T('Idee: Architekturmodelle für Büros in Sterzing und Brixen','alle',null,'Idee'),
   T('Idee: Workshops „Bau dein eigenes Teil“ für Schulen und Ferienprogramme','alle',null,'Idee'),
   T('Idee: Nachbau zum Festpreis (vermessen oder 3D-scannen)','alle',null,'Idee','Braucht einen 3D-Scanner.'),
   T('Idee: Fertigung für andere Marken in Kleinserie','alle',null,'Idee'),
   T('Idee: Messen am Foto mit 2-Euro-Münze auf der Kundenseite','alle',null,'Idee'),
   T('Idee: Abholbox in Sterzing (ab 20 Abholungen im Monat)','alle',null,'Idee'),
   T('Idee: Souvenirs „Gemacht im Wipptal“','alle',null,'Idee'),
   T('Idee: Offene Ersatzteil-Bibliothek','alle',null,'Idee','Keine Markenlogos oder geschützten Designs.'),
   T('Idee: Druckfarm über Nacht (Brandschutz und Rauchmelder zuerst)','alle',null,'Idee'),
   T('Idee: CNC-Fräse mit einem anderen Betrieb teilen','alle',null,'Idee','Braucht einen sehr klaren Vertrag.')
  ]},
 {id:'kundenprojekt',title:'Kundenprojekt',builtin:true,roles:{A:'Kunde und Angebot',B:'Konstruktion und Fertigung'},
  description:'Ein typischer Auftrag von der Anfrage bis zur Nachfrage beim Kunden.',
  tasks:[T('Anfrage prüfen und Rückfragen klären','A',0,'Angebot'),T('Zeichnung oder CAD klären','B',2,'Konstruktion'),T('Angebot schicken','A',3,'Angebot'),
   T('Material bestellen oder reservieren','alle',5,'Material'),T('Fertigen','B',10,'Fertigung'),T('Prüfen und verpacken','B',12,'Qualität'),
   T('Liefern und Rechnung stellen','A',14,'Abschluss'),T('Beim Kunden nachfragen, ob alles passt','A',21,'Abschluss')]},
 {id:'werkstatt-bruecke',title:'Werkstatt-Brücke einrichten',builtin:true,roles:{A:'Richtet die Brücke ein'},
  description:'Erst wenn die Werkstatt steht: als Start den Tag wählen, an dem Strom, WLAN und Drucker da sind. Schritt für Schritt, bis Rohling an der Maschine live zeigt, was die Drucker machen.',
  tasks:[T('Konto für die Brücke registrieren: privates Fenster, eigene E-Mail, Einladungscode','A',0,'Konto','Eigene E-Mail nur für die Brücke, z. B. eure Gmail-Adresse mit +werkstatt vor dem @. Den Einladungscode erzeugt der Chef kurz vorher unter Einstellungen → Team (Berechtigung Mitarbeiter, gilt höchstens 30 Tage). Das Passwort kommt nur auf den Raspberry Pi.','hoch'),
   T('Prüfen: „Werkstatt-Brücke“ steht unter Einstellungen → Team als Mitarbeiter','A',1,'Konto'),
   T('Raspberry Pi 4 oder 5 kaufen (Netzteil, Gehäuse, microSD 32 GB) oder alten Laptop nehmen','A',3,'Einkauf','Ca. 80–130 €. Ein Gerät reicht für alle Drucker und Kameras.'),
   T('Am Bambu P1S IP-Adresse, Zugangscode und Seriennummer aufschreiben','A',4,'Drucker','Display: Einstellungen → WLAN (IP und Zugangscode), Einstellungen → Gerät (Seriennummer). LAN-Liveview einschalten, falls es den Schalter gibt.'),
   T('Am Snapmaker U1 die IP-Adresse aufschreiben und im Browser testen','A',4,'Drucker','http://IP-DES-U1:7125/printer/info muss Text mit "state" zeigen.'),
   T('Raspberry Pi einrichten: Imager, Hostname werkstatt, SSH an','A',7,'Einrichten','Anleitung Schritt 2.'),
   T('Brücke auf den Pi kopieren und die Drucker in config.json eintragen','A',8,'Einrichten','Anleitung Schritt 3 und 4.'),
   T('Testen mit node bruecke.js --pruefen','A',8,'Einrichten','Anleitung Schritt 5. Meldet ein Drucker „Zugangscode falsch“: Abschnitt „Wenn etwas nicht geht“.'),
   T('Autostart einrichten und werkstatt.local:8787 auf dem Handy öffnen','A',9,'Einrichten','Anleitung Schritt 6.'),
   T('Mit Rohling verbinden: E-Mail und Passwort des Brücken-Kontos in config.json eintragen','A',10,'Einrichten','Anleitung Schritt 7, Block "supabase". url und key sind dieselben wie in Rohling.'),
   T('In Rohling prüfen: Maschine öffnen, „Live aus der Werkstatt“ zeigt den Status','A',10,'Einrichten'),
   T('Optional: IP-Kamera mit RTSP für die Fräse kaufen und eintragen','A',21,'Kamera','Z. B. Tapo C200 oder C210, ca. 25–45 €. In der Hersteller-App ein Kamerakonto anlegen.')]},
 {id:'maschine',title:'Neue Maschine einführen',builtin:true,roles:{A:'Einkauf und Preise',B:'Aufstellen und Einfahren'},
  description:'Von der Auswahl bis die Maschine auf der Kundenseite steht.',
  tasks:[T('Angebote vergleichen, unter „Maschinen planen“ durchrechnen','A',0,'Einkauf'),T('Kaufen oder leasen','alle',7,'Einkauf'),
   T('Aufstellen, anschließen, Sicherheit prüfen','B',21,'Werkstatt'),T('Kalibrieren und Testteile fertigen','B',24,'Werkstatt'),
   T('In Rohling anlegen: Stundensatz, Wartung, NFC-Aufkleber','B',26,'App'),T('Preise und Sofortpreis anpassen','A',28,'Preise'),T('Auf der Kundenseite zeigen','A',30,'Kundenseite')]},
 {id:'server-technik',title:'Server & Werkstatt-Technik',builtin:true,startToday:true,
  short:'Technik in drei Stufen: ESP32 jetzt (erledigt), Raspberry Pi mit Kameras nach der Gründung, wenn es sich lohnt, stärkerer Server und CNC-Anbindung auf Abruf ohne Datum. Mit Einkaufsliste.',
  roles:{B:'Technik: Drucker, CNC, Kundenseite, Rohling, Werkstatt'},
  description:'Technik-Fahrplan in drei Stufen. Stufe 1 jetzt: ESP32 liest die Drucker. Stufe 2 nach der Gründung, wenn es sich lohnt: Raspberry Pi mit Kameras, gleiche Daten an Rohling. Stufe 3 auf Abruf ohne Datum: stärkerer Server oder CNC-Anbindung. Die Einkaufsliste steht in den Notizen der Aufgaben.',
  tasks:[
   {...T('Stufe 1: ESP32-Testbrücke für die Drucker einrichten','B',0,'Server','Liest beide P1S und den Snapmaker U1 im WLAN und zeigt sie in Rohling an der Maschine („Live aus der Werkstatt“). Anleitung mit Knopf zum Aufspielen: werkstatt-bruecke/esp32/installieren auf der Rohling-Seite. Grenze: bis zu 4 Drucker je ESP32, keine Kamerabilder. Mehrere ESP32 gehen, jeder mit eigenen Druckern.'),s:'erledigt'},
   {...T('Stufe 2 prüfen: Lohnt sich jetzt der Raspberry Pi?','B',30,'Server','Frist: einen Monat nach der Eintragung der Firma. Ja, wenn eins davon zutrifft: Kamerabilder in Rohling gewünscht, mehr als 4 Drucker, der ESP32 läuft nicht stabil, ein alter Drucker soll per USB dazu (Anycubic), ihr wollt ein eigenes Netzlaufwerk für CAD-Dateien. Sonst bleibt der ESP32 und diese Aufgabe wird um 3 Monate verschoben.','hoch'),anchor:'Handelsregister',fallback:60},
   {...T('Einkauf Pi: Rechner, Strom, Speicher (abhaken, was schon da ist)','B',37,'Server','Rechner: Raspberry Pi 5 mit 2 GB (reicht für Brücke und Kameras, günstigste Wahl) oder 4 GB (mehr Reserve, z. B. für Netzlaufwerk oder Nextcloud). Ein vorhandener Pi 4 mit 4 GB geht auch. Strom: offizielles 27-W-Netzteil mit USB-C. Kühlung: Active Cooler oder Gehäuse mit Lüfter. Speicher fürs System: microSD 32 bis 64 GB (A2, für Dauerbetrieb) oder besser eine NVMe-SSD ab 256 GB mit M.2-HAT+. Für Netzlaufwerk oder Aufnahmen: USB-3-SSD mit 1 bis 2 TB.'),anchor:'Handelsregister',fallback:60},
   {...T('Einkauf Pi: Kameras auswählen','B',37,'Server','Wichtig: Das Bild muss im Netz abrufbar sein (RTSP oder Standbild-Adresse, beim Kauf auf RTSP oder ONVIF achten), ohne Cloud-Zwang. Gut geeignet: Reolink (z. B. E1 Pro im WLAN, RLC-510A oder RLC-520A mit PoE) und TP-Link Tapo C100, C200 oder C210 (günstig, WLAN, RTSP mit eigenem Kamerakonto). Die Kamera im P1S ist schon eingebaut. Nicht geeignet: Blink (nur Cloud). USB-Webcam oder Pi-Kamera direkt am Pi brauchen einen kleinen Zusatz in der Brücke.'),anchor:'Handelsregister',fallback:60},
   {...T('Einkauf Pi: Kabel und Adapter','B',37,'Server','LAN-Kabel (Cat 6) zum Router, der Pi läuft besser per Kabel als im WLAN. microSD-Kartenleser für den PC, falls keiner da ist. Micro-HDMI-auf-HDMI-Kabel nur, wenn du den Pi am Bildschirm einrichten willst. PoE-Kameras: PoE-Switch oder PoE-Injektor. Vorhandene 2,5-Zoll-SSD: USB-3-SATA-Adapter. Pi-Kamera am Pi 5: Kamerakabel 22 auf 15 Pin. Anycubic: USB-Kabel zum Drucker. Optional: kleine USV gegen Stromausfall.'),anchor:'Handelsregister',fallback:60},
   {...T('Raspberry Pi einrichten: Werkstatt-Brücke wie beim ESP32, dann ESP32 abstecken','B',44,'Server','Anleitung im Projekt: werkstatt-bruecke/LIESMICH.md. Gleiche Maschinennummern und gleiches Brücken-Konto, dann merkt Rohling den Wechsel nicht. Nicht beide gleichzeitig melden lassen. Sicherheit: eigenes starkes Passwort, regelmäßig Updates, Zugangscodes bleiben nur auf dem Pi. Am Router nichts freigeben: Der Pi sendet nur nach außen.'),anchor:'Handelsregister',fallback:60},
   {...T('Kameras in der Brücke eintragen und in Rohling prüfen','B',51,'Server','Feste IP für jede Kamera im Router. Bilder kommen beim Drucken jede Minute, sonst alle 10 Minuten, gespeichert wird nur das letzte.'),anchor:'Handelsregister',fallback:60},
   T('Optional: Netzlaufwerk auf dem Pi und Zugriff von unterwegs','B',null,'Server','Wie der Ordner „S:“ in Firmen: Die Dateien liegen auf dem Pi, PC und Handy zeigen sie als Ordner. Samba für den PC, Nextcloud, wenn ihr eine App fürs Handy wollt. Unterwegs: Tailscale auf Pi, Laptop und Handy, für kleine Teams kostenlos, am Router wird nichts geöffnet. Unterwegs nur so schnell wie der Upload der Werkstatt. Backup nicht vergessen: zweite Platte oder Cloud.'),
   T('Stufe 3 auf Abruf: stärkerer Server, wenn der Pi nicht mehr reicht','B',null,'Server','Erst nötig bei vielen Maschinen, Kamera-Aufnahmen über Tage oder vielen großen Dateien. Ein Server ist nur ein Rechner, der immer läuft. Vorschlag: Mini-PC mit Intel N100 (sparsam, etwa 150 bis 300 €) oder ein NAS (z. B. Synology) mit viel Speicher für Kameras. Mehrere Pis zusammenschließen lohnt sich nicht, lieber jedem Gerät eine Aufgabe geben. Firmendaten (Rohling) bleiben in der Cloud mit Backups, selbst betrieben werden nur Maschinen-Sachen.'),
   T('Stufe 3 auf Abruf: CNC-Maschinen und Laser anbinden','B',null,'Server','Viele Industriesteuerungen haben offene Schnittstellen: Haas, Okuma, Hurco und DMG Mori oft MTConnect, DMG Mori, Grob und Trumpf OPC UA (umati). Pi oder Mini-PC fragen Status, Laufzeit und Alarme ab und melden sie an Rohling. Wichtig beim Kauf: Die Schnittstelle ist oft eine bezahlte Option, gleich mitbestellen. Kleine Fräsen mit GRBL oder FluidNC gehen über USB oder WLAN.')]}
];
function templates(db){return [...TEMPLATES,...get(db).templates]}
function roleLetters(tpl){const set=new Set(list(tpl.tasks).map(t=>t.who).filter(w=>w&&w!==ALLE));return [...set].sort()}
// map: {A:personId,B:personId} – nicht zugeordnete Rollen werden „Gemeinsam“
function applyTemplate(db,tplId,{title,start,map}={},now){
 const tpl=templates(db).find(t=>t.id===tplId);if(!tpl)throw Error('Vorlage nicht gefunden.');
 if(!isDay(start))throw Error('Bitte ein Startdatum wählen.');
 const r=ensure(db),m=map||{};for(const v of Object.values(m))if(v&&v!==ALLE&&!r.people.some(p=>p.id===v))throw Error('Diese Person gibt es nicht.');
 const p=addProject(db,{title:clean(title,80)||tpl.title,start,note:tpl.description||''});
 // Rolle aus der Vorlage bei der Person merken (z. B. „Termine, Gespräche …“), falls sie noch keine hat
 for(const [l,pid] of Object.entries(m)){const per=r.people.find(x=>x.id===pid);if(per&&!per.role&&tpl.roles&&tpl.roles[l])per.role=clean(tpl.roles[l],80)}
 // anchor: Frist ab einer schon geplanten Aufgabe (z. B. Eintragung der Firma), sonst ab Start + fallback Tagen
 const anchorDay=a=>{let re;try{re=new RegExp(a,'i')}catch(e){return ''}const hit=r.tasks.filter(x=>x.due&&x.project!==p.id&&re.test(x.title)).sort((x,y)=>x.due.localeCompare(y.due))[0];return hit?hit.due:''};
 const dueOf=t=>t.d===null||t.d===undefined?'':t.anchor?addDays(anchorDay(t.anchor)||addDays(start,t.fallback||0),t.d):addDays(start,t.d);
 for(const t of list(tpl.tasks))addTask(db,{project:p.id,title:t.t,who:t.who===ALLE?ALLE:(m[t.who]||ALLE),due:dueOf(t),cat:t.cat,note:t.note,prio:t.prio,status:STATUS[t.s]?t.s:'offen'},now);
 return p}
// Eigenes Vorhaben als Vorlage: Fristen werden zu Tagen ab Start, Personen zu Rollen A, B, C … in Reihenfolge der Personenliste
function saveTemplate(db,projectId,{title}={}){
 const r=ensure(db),p=r.projects.find(x=>x.id===projectId);if(!p)throw Error('Vorhaben nicht gefunden.');
 const ts=r.tasks.filter(t=>t.project===projectId).sort(sortTasks);if(!ts.length)throw Error('Das Vorhaben hat noch keine Aufgaben.');
 const start=p.start||ts.map(t=>t.due).filter(Boolean).sort()[0]||'';const name=clean(title,80)||p.title;
 if(templates(db).some(t=>t.title.toLowerCase()===name.toLowerCase()))throw Error('Eine Vorlage mit diesem Namen gibt es schon.');
 const letter=id=>{const i=r.people.findIndex(x=>x.id===id);return i<0?ALLE:String.fromCharCode(65+i)};
 const roles={};for(const t of ts)if(t.who!==ALLE){const l=letter(t.who);if(l!==ALLE)roles[l]=personName(db,t.who)}
 const tpl={id:uid('vorlage'),title:name,description:p.note||'',roles,tasks:ts.map(t=>T(t.title,t.who===ALLE?ALLE:letter(t.who),t.due&&start?diffDays(t.due,start):null,t.cat,t.note,t.prio))};
 r.templates.push(tpl);return tpl}
function removeTemplate(db,id){const r=ensure(db),i=r.templates.findIndex(t=>t.id===id);if(i<0)throw Error('Nur eigene Vorlagen lassen sich löschen.');return r.templates.splice(i,1)[0]}
// Vorhaben kopieren, alle Fristen um den Abstand der Startdaten verschoben, Status zurück auf offen
function duplicateProject(db,id,{title,start}={},now){
 const r=ensure(db),src=r.projects.find(x=>x.id===id);if(!src)throw Error('Vorhaben nicht gefunden.');
 if(!isDay(start))throw Error('Bitte ein Startdatum wählen.');
 const base=src.start||r.tasks.filter(t=>t.project===id).map(t=>t.due).filter(Boolean).sort()[0]||start,shift=diffDays(start,base);
 const p=addProject(db,{title:clean(title,80)||src.title+' (Kopie)',start,note:src.note});
 for(const t of r.tasks.filter(x=>x.project===id))addTask(db,{project:p.id,title:t.title,who:t.who,due:t.due?addDays(t.due,shift):'',cat:t.cat,note:t.note,prio:t.prio,remind:t.remind},now);
 return p}

// Offene Aufgaben ab einem Datum verschieben, z. B. wenn die Werkstatt später kommt. Erledigtes und Aufgaben ohne Frist bleiben.
function shiftTasks(db,projectId,{from,days,cat}={}){
 const r=ensure(db);if(!r.projects.some(p=>p.id===projectId))throw Error('Vorhaben nicht gefunden.');
 if(!isDay(from))throw Error('Bitte ein Datum wählen, ab dem verschoben wird.');
 const n=Number(days);if(!Number.isInteger(n)||n===0||Math.abs(n)>365)throw Error('Bitte 1 bis 365 Tage eingeben (minus für früher).');
 const hit=r.tasks.filter(t=>t.project===projectId&&t.status!=='erledigt'&&t.due&&t.due>=from&&(!cat||t.cat===cat));
 for(const t of hit)t.due=addDays(t.due,n);return hit.length}

// ---------- Kalenderdatei (.ics) mit Erinnerung ----------
function icsText(s){return String(s||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n')}
function fold(line){const out=[];let cur='';for(const ch of line){if(utf8Len(cur+ch)>74){out.push(cur);cur=' '+ch}else cur+=ch}out.push(cur);return out.join('\r\n')}
function utf8Len(s){let n=0;for(const ch of s){const c=ch.codePointAt(0);n+=c<0x80?1:c<0x800?2:c<0x10000?3:4}return n}
function ics(db,{person,project,now}={}){
 const g=get(db),stamp=(now||new Date().toISOString()).replace(/[-:]/g,'').replace(/\.\d+/,'').slice(0,15)+'Z';
 const ts=g.tasks.filter(t=>t.status!=='erledigt'&&t.due&&matches(t,{person,project})).sort(sortTasks);
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Rohling//Vorhaben//DE','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Rohling Aufgaben'];
 for(const t of ts){const p=g.projects.find(x=>x.id===t.project),who=personName(db,t.who),d=t.due.replace(/-/g,''),end=addDays(t.due,1).replace(/-/g,''),days=Number.isFinite(Number(t.remind))?Number(t.remind):3;
  lines.push('BEGIN:VEVENT','UID:'+t.id+'@rohling','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+d,'DTEND;VALUE=DATE:'+end,
   'SUMMARY:'+icsText((t.prio==='hoch'?'❗ ':'')+t.title+' · '+who),'DESCRIPTION:'+icsText([p?'Vorhaben: '+p.title:'','Wer: '+who,t.note].filter(Boolean).join('\n')),'CATEGORIES:'+icsText(t.cat||'Rohling'),'TRANSP:TRANSPARENT');
  // Erinnerung um 9 Uhr am Vortag bzw. so viele Tage vorher wie eingestellt (0 = am Tag selbst um 9 Uhr)
  const trig=days<=0?'PT9H':days===1?'-PT15H':'-P'+(days-1)+'DT15H';
  lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+icsText('Rohling: '+t.title),'TRIGGER:'+trig,'END:VALARM','END:VEVENT')}
 lines.push('END:VCALENDAR');return {text:lines.map(fold).join('\r\n')+'\r\n',count:ts.length}}

// ---------- To-do-Liste: einfache, einmalige Aufgaben ohne Zeitstrahl ----------
// Eigene Zeile in db.settings, damit Sicherung und Team-Abgleich mitlaufen. Personen wie bei den Vorhaben.
const TODO_ID='cncos-todo';
function todoRow(db){return list(db&&db.settings).find(x=>x&&x.id===TODO_ID)||null}
function todos(db){return list((todoRow(db)||{}).items)}
function todoEnsure(db){db.settings=list(db.settings);let r=todoRow(db);if(!r){r={id:TODO_ID,number:'TODO',title:'To-do-Liste',items:[]};db.settings.push(r)}r.items=list(r.items);return r}
function todoCheck(db,x){const title=clean(x.title,140);if(!title)throw Error('Bitte kurz aufschreiben, was zu tun ist.');
 const who=x.who||ALLE;if(who!==ALLE&&!get(db).people.some(p=>p.id===who))throw Error('Diese Person gibt es nicht.');
 if(x.due&&!isDay(x.due))throw Error('Bitte ein gültiges Datum wählen.');
 return {title,who,due:x.due||'',prio:x.prio==='hoch'?'hoch':'normal',from:clean(x.from,40),note:note(x.note,600)}}
function todoAdd(db,x={},now){const r=todoEnsure(db);if(r.items.length>=500)throw Error('Höchstens 500 Einträge. Bitte zuerst Erledigte löschen.');
 const t={id:uid('todo'),...todoCheck(db,x),done:false,created:now||new Date().toISOString()};r.items.push(t);return t}
function todoUpdate(db,id,patch={}){const t=todoEnsure(db).items.find(x=>x.id===id);if(!t)throw Error('Eintrag nicht gefunden.');Object.assign(t,todoCheck(db,{...t,...patch}));return t}
function todoToggle(db,id,now){const t=todoEnsure(db).items.find(x=>x.id===id);if(!t)throw Error('Eintrag nicht gefunden.');t.done=!t.done;if(t.done)t.doneAt=now||new Date().toISOString();else delete t.doneAt;return t}
function todoRemove(db,id){const r=todoEnsure(db),i=r.items.findIndex(x=>x.id===id);if(i<0)throw Error('Eintrag nicht gefunden.');return r.items.splice(i,1)[0]}
function todoClearDone(db){const r=todoEnsure(db),gone=r.items.filter(t=>t.done);r.items=r.items.filter(t=>!t.done);return gone}
function todoSort(a,b){return (a.prio==='hoch'?0:1)-(b.prio==='hoch'?0:1)||(a.due||'9999-99-99').localeCompare(b.due||'9999-99-99')||String(a.created||'').localeCompare(String(b.created||''))}
// person: Personen-ID (eigene + gemeinsame), 'alle' (nur gemeinsame) oder leer (alle Einträge)
function todoList(db,{person}={}){const ts=todos(db).filter(t=>matches(t,{person}));
 return {open:ts.filter(t=>!t.done).sort(todoSort),done:ts.filter(t=>t.done).sort((a,b)=>String(b.doneAt||'').localeCompare(String(a.doneAt||''))),count:{open:ts.filter(t=>!t.done).length,done:ts.filter(t=>t.done).length}}}
function todoCounts(db){const g=get(db),ts=todos(db).filter(t=>!t.done);return [...g.people.map(p=>({id:p.id,name:p.name,open:ts.filter(t=>t.who===p.id).length})),{id:ALLE,name:'Gemeinsam',open:ts.filter(t=>t.who===ALLE).length}]}
// Link zum Übernehmen (?go=todo&todo=…): Liste als JSON in Base64url, Einträge {t:Titel,w:Name oder 'gemeinsam',d:Datum,n:Notiz,p:1 für wichtig}
function b64urlDecode(s){s=String(s||'').replace(/-/g,'+').replace(/_/g,'/');if(!/^[A-Za-z0-9+/]*={0,2}$/.test(s))throw Error('Der Link ist beschädigt.');while(s.length%4)s+='=';
 if(typeof Buffer!=='undefined')return Buffer.from(s,'base64').toString('utf8');const bin=atob(s);return new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0)))}
function b64urlEncode(txt){const b64=typeof Buffer!=='undefined'?Buffer.from(txt,'utf8').toString('base64'):btoa(String.fromCharCode(...new TextEncoder().encode(txt)));return b64.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function todoParse(param){if(!param||String(param).length>12000)throw Error('Der Link ist zu lang oder leer.');let arr;try{arr=JSON.parse(b64urlDecode(param))}catch(e){throw Error('Der Link ist beschädigt.')}
 if(!Array.isArray(arr))throw Error('Der Link ist beschädigt.');
 const out=[];for(const x of arr.slice(0,30)){if(!x||typeof x!=='object')continue;const title=clean(x.t,140);if(!title)continue;
  out.push({title,whoName:clean(x.w,40),due:isDay(x.d)?x.d:'',note:note(x.n,600),prio:x.p?'hoch':'normal'})}
 if(!out.length)throw Error('Im Link steht keine Aufgabe.');return out}
function todoLinkParam(items){return b64urlEncode(JSON.stringify(list(items).map(x=>{const o={t:x.title||x.t};const w=x.whoName||x.w;if(w)o.w=w;if(x.due||x.d)o.d=x.due||x.d;if(x.note||x.n)o.n=x.note||x.n;if(x.prio==='hoch'||x.p)o.p=1;return o})))}
function todoWhoByName(db,name){const n=clean(name,40).toLowerCase();if(!n||n==='gemeinsam'||n==='alle'||n==='beide')return ALLE;const p=get(db).people.find(x=>x.name.toLowerCase()===n);return p?p.id:ALLE}
// Übernimmt Einträge aus dem Link; gleiche offene Titel werden übersprungen
function todoImport(db,items,{from}={},now){const added=[],skipped=[];const openTitles=new Set(todos(db).filter(t=>!t.done).map(t=>t.title.toLowerCase()));
 for(const x of list(items)){const title=clean(x.title,140);if(!title)continue;if(openTitles.has(title.toLowerCase())){skipped.push(title);continue}
  added.push(todoAdd(db,{title,who:todoWhoByName(db,x.whoName),due:x.due,note:x.note,prio:x.prio,from},now));openTitles.add(title.toLowerCase())}
 return {added,skipped}}

const api={ID,ALLE,STATUS,PRIO,NEXT,MONTHS,get,ensure,setPeople,personName,addProject,updateProject,removeProject,progress,addTask,updateTask,cycleStatus,removeTask,urgency,timeline,reminders,load,TEMPLATES,templates,roleLetters,applyTemplate,saveTemplate,removeTemplate,duplicateProject,shiftTasks,ics,addDays,diffDays,isDay,TODO_ID,todos,todoEnsure,todoAdd,todoUpdate,todoToggle,todoRemove,todoClearDone,todoList,todoCounts,todoParse,todoLinkParam,todoWhoByName,todoImport};
if(typeof module!=='undefined')module.exports=api;
root.CncVorhaben=api;
})(typeof window!=='undefined'?window:globalThis);
