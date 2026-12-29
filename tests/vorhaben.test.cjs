// Vorhaben & Aufgaben: Personen, Fristen, Status, Zeitstrahl, Erinnerungen, Vorlagen, Kalenderdatei.
const assert=require('node:assert/strict');
const V=require('../vorhaben.js');
const db={settings:[]},now='2027-01-04T08:00:00.000Z',today='2027-01-10';
// Personen: doppelte und leere Namen fallen weg, „Gemeinsam“ ist reserviert
const people=V.setPeople(db,['Person A',' Person B ','person a','']);assert.equal(people.length,2);
assert.throws(()=>V.setPeople(db,['Gemeinsam']),/von selbst/);
const [a,b]=V.get(db).people;assert.equal(V.personName(db,V.ALLE),'Gemeinsam');assert.equal(V.personName(db,b.id),'Person B');
// Ids bleiben beim erneuten Speichern gleich
assert.equal(V.setPeople(db,['Person A','Person B','Person C'])[0].id,a.id);
// Vorhaben
assert.throws(()=>V.addProject(db,{title:'  '}),/Namen/);
const p=V.addProject(db,{title:'Gründung',start:'2027-01-04'});assert.throws(()=>V.addProject(db,{title:'gründung'}),/gibt es schon/);
assert.throws(()=>V.addProject(db,{title:'X',start:'2027-02-30'}),/Startdatum/);
// Aufgaben mit Prüfung
assert.throws(()=>V.addTask(db,{project:p.id,title:''}),/beschreiben/);
assert.throws(()=>V.addTask(db,{project:'nope',title:'x'}),/Vorhaben/);
assert.throws(()=>V.addTask(db,{project:p.id,title:'x',who:'fremd'}),/Person/);
assert.throws(()=>V.addTask(db,{project:p.id,title:'x',due:'2027-13-01'}),/Frist/);
assert.throws(()=>V.addTask(db,{project:p.id,title:'x',remind:99}),/60/);
const t1=V.addTask(db,{project:p.id,title:'Steuerberater anrufen',who:a.id,due:'2027-01-08',prio:'hoch'},now);
const t2=V.addTask(db,{project:p.id,title:'Notar',who:V.ALLE,due:'2027-01-12'},now);
const t3=V.addTask(db,{project:p.id,title:'Brücke testen',who:b.id,due:'2027-02-03',remind:0},now);
const t4=V.addTask(db,{project:p.id,title:'Idee sammeln',who:b.id},now);
assert.equal(t1.status,'offen');assert.equal(t1.remind,3);
// Status: Offen → In Arbeit → Erledigt → Offen
assert.equal(V.cycleStatus(db,t2.id,now).status,'laeuft');
const done=V.cycleStatus(db,t2.id,'2027-01-09T10:00:00.000Z');assert.equal(done.status,'erledigt');assert.equal(done.doneAt,'2027-01-09T10:00:00.000Z');
assert.equal(V.cycleStatus(db,t2.id,now).status,'offen');assert.equal(V.get(db).tasks.find(t=>t.id===t2.id).doneAt,undefined);
// Dringlichkeit
assert.equal(V.urgency(t1,today),'ueberfaellig');assert.equal(V.urgency(t2,today),'bald');assert.equal(V.urgency(t3,today),'spaeter');assert.equal(V.urgency(t4,today),'ohne');
assert.equal(V.urgency({...t2,due:today},today),'heute');
// Zeitstrahl: überfällig zuerst, dann je Monat, ohne Frist extra
const tl=V.timeline(db,{today});
assert.deepEqual(tl.overdue.map(t=>t.title),['Steuerberater anrufen']);
assert.deepEqual(tl.months.map(m=>m.label),['Januar 2027','Februar 2027']);
assert.deepEqual(tl.noDue.map(t=>t.title),['Idee sammeln']);assert.equal(tl.count.open,4);
// Filter: eine Person sieht ihre Aufgaben und die gemeinsamen
const forB=V.timeline(db,{today,person:b.id});assert.deepEqual([...forB.months.flatMap(m=>m.tasks),...forB.noDue].map(t=>t.title).sort(),['Brücke testen','Idee sammeln','Notar']);
const joint=V.timeline(db,{today,person:'alle'});assert.deepEqual(joint.months.flatMap(m=>m.tasks).map(t=>t.title),['Notar']);
// Erledigtes nur auf Wunsch
V.updateTask(db,t4.id,{status:'erledigt'},now);assert.equal(V.timeline(db,{today}).done.length,0);assert.equal(V.timeline(db,{today,showDone:true}).done.length,1);
// Erinnerungen: überfällig und innerhalb der Vorwarnzeit, nicht das Ferne und nicht das Erledigte
assert.deepEqual(V.reminders(db,today).map(t=>t.title),['Steuerberater anrufen','Notar']);
assert.deepEqual(V.reminders(db,'2027-02-03').map(t=>t.title),['Steuerberater anrufen','Notar','Brücke testen']);
// Wer hat wie viel offen
const ld=V.load(db,today);assert.equal(ld.find(x=>x.id===a.id).overdue,1);assert.equal(ld.find(x=>x.id===V.ALLE).open,1);assert.equal(ld.find(x=>x.name==='Person C').open,0);
// Fortschritt
V.updateTask(db,t1.id,{status:'erledigt'},now);const pr=V.progress(db,p.id);assert.equal(pr.total,4);assert.equal(pr.done,2);assert.equal(pr.pct,50);assert.equal(pr.first,'2027-01-08');
// Person entfernen: ihre Aufgaben werden gemeinsam
V.setPeople(db,['Person A','Person C']);assert.equal(V.get(db).tasks.find(t=>t.id===t3.id).who,V.ALLE);
// Vorlage anwenden: Rollen A/B auf Personen, Fristen ab Start, Ideen ohne Frist
const [pa,pc]=V.get(db).people;
const tpl=V.TEMPLATES.find(t=>t.id==='aufbau-rohling');assert.ok(tpl.tasks.length>=40);assert.deepEqual(V.roleLetters(tpl),['A','B']);
assert.ok(tpl.tasks.every(t=>t.t.length<=140&&(t.d===null||Number.isInteger(t.d))&&['A','B','alle'].includes(t.who)),'Vorlage gültig');
const plan=V.applyTemplate(db,'aufbau-rohling',{start:'2027-01-04',map:{A:pa.id,B:pc.id}},now);
const pts=V.get(db).tasks.filter(t=>t.project===plan.id);assert.equal(pts.length,tpl.tasks.length);
const notar=pts.find(t=>/Notartermin/.test(t.title));assert.equal(notar.due,V.addDays('2027-01-04',49));assert.equal(notar.who,V.ALLE);
assert.equal(pts.find(t=>/Geschäftskonto/.test(t.title)).who,pa.id);assert.equal(pts.find(t=>/NFC-Aufkleber/.test(t.title)).who,pc.id);
assert.ok(pts.filter(t=>t.cat==='Idee').every(t=>t.due===''));
// Rollen: Termine und Gespräche (A), Technik (B); die Rolle wird bei der Person gemerkt, eine vorhandene bleibt
assert.ok(/Termine/.test(tpl.roles.A)&&/Technik/.test(tpl.roles.B));
assert.equal(V.get(db).people.find(x=>x.id===pa.id).role,tpl.roles.A);assert.equal(V.get(db).people.find(x=>x.id===pc.id).role,tpl.roles.B);
const by=re=>pts.find(t=>re.test(t.title));
assert.equal(by(/^Termin beim Notar/).who,pa.id);assert.equal(by(/Kundenseite live/).who,pc.id);assert.equal(by(/Besichtigungen/).who,pa.id);assert.equal(by(/technisch prüfen/).who,pc.id);assert.equal(by(/Mietvertrag/).who,V.ALLE);
assert.ok(tpl.short&&tpl.short.length<200,'Kurzbeschreibung für den Dialog');
V.setPeople(db,['Person A','Person C']);assert.equal(V.get(db).people.find(x=>x.id===pa.id).role,tpl.roles.A,'Rolle bleibt beim Speichern der Namen');
// Namen aus dem Link (?a=…&b=…) werden bereinigt; im öffentlichen Code steht kein echter Name
{const src=require('fs').readFileSync(__dirname+'/../app.js','utf8');const m=src.match(/function vhLinkName\(v\)\{[^\n]*\}/);assert.ok(m,'vhLinkName fehlt');const f=new Function(m[0]+';return vhLinkName')();
 assert.equal(f('  Max <b>"Muster"</b>  '),'Max bMuster/b');assert.equal(f('x'.repeat(60)).length,40);assert.equal(f(null),'');}
assert.throws(()=>V.applyTemplate(db,'aufbau-rohling',{start:''}),/Startdatum/);
assert.throws(()=>V.applyTemplate(db,'aufbau-rohling',{start:'2027-01-04',title:'Aufbauplan Rohling 2027'}),/gibt es schon/);
// Werkstatt-Brücke: startet heute, alles für eine Person, kein Einladungscode im öffentlichen Code
const wb=V.TEMPLATES.find(t=>t.id==='werkstatt-bruecke');assert.ok(wb&&!wb.startToday&&wb.tasks.length>=10);
// Aufbauplan: erst gründen, dann Werkstatt, erst danach Brücke, NFC und Kamera
{const d=re=>tpl.tasks.find(t=>re.test(t.t)).d;const shop=d(/^Werkstatt einrichten/);assert.ok(d(/^Notartermin/)<d(/^Mietvertrag/)&&d(/^Mietvertrag/)<shop,'Werkstatt nach der Gründung');
 for(const t of tpl.tasks.filter(t=>t.cat==='Werkstatt-Brücke'||/NFC|Raspberry/.test(t.t)))assert.ok(t.d>shop,'nach der Werkstatt: '+t.t);}assert.deepEqual(V.roleLetters(wb),['A']);
assert.ok(!/ROH-[A-Z2-9]{4}-[A-Z2-9]{4}/.test(JSON.stringify(V.TEMPLATES)),'kein echter Einladungscode in Vorlagen');
// Ohne Zuordnung wird eine Rolle gemeinsam
const kp=V.applyTemplate(db,'kundenprojekt',{start:'2027-03-01',map:{A:pa.id}},now);assert.ok(V.get(db).tasks.filter(t=>t.project===kp.id&&/Fertigen/.test(t.title)).every(t=>t.who===V.ALLE));
// Eigenes Vorhaben als Vorlage speichern und für ein neues Vorhaben wiederverwenden
const own=V.saveTemplate(db,kp.id,{title:'Unser Kundenprojekt'});assert.equal(own.tasks.find(t=>/Angebot schicken/.test(t.t)).d,3);assert.equal(own.tasks.find(t=>/Angebot schicken/.test(t.t)).who,'A');
assert.throws(()=>V.saveTemplate(db,kp.id,{title:'unser kundenprojekt'}),/gibt es schon/);
const again=V.applyTemplate(db,own.id,{start:'2027-06-01',title:'Kunde Huber',map:{A:pc.id}},now);
assert.equal(V.get(db).tasks.find(t=>t.project===again.id&&/Angebot schicken/.test(t.title)).due,'2027-06-04');
assert.throws(()=>V.removeTemplate(db,'aufbau-rohling'),/eigene/);V.removeTemplate(db,own.id);assert.ok(!V.templates(db).some(t=>t.id===own.id));
// Fristen verschieben: nur offene Aufgaben ab dem Datum, optional nur ein Bereich
{const before=V.get(db).tasks.filter(t=>t.project===plan.id).map(t=>({...t}));const shop=before.find(t=>/^Werkstatt einrichten/.test(t.title));
 const n=V.shiftTasks(db,plan.id,{from:shop.due,days:30});const after=V.get(db).tasks.filter(t=>t.project===plan.id);
 assert.equal(n,before.filter(t=>t.status!=='erledigt'&&t.due&&t.due>=shop.due).length);
 for(const t of before){const a=after.find(x=>x.id===t.id);assert.equal(a.due,t.due&&t.due>=shop.due&&t.status!=='erledigt'?V.addDays(t.due,30):t.due)}
 assert.equal(V.shiftTasks(db,plan.id,{from:'2027-01-01',days:-3,cat:'Werkstatt-Brücke'}),after.filter(t=>t.cat==='Werkstatt-Brücke'&&t.due>='2027-01-01').length);
 assert.throws(()=>V.shiftTasks(db,plan.id,{from:'2027-01-01',days:0}),/365/);assert.throws(()=>V.shiftTasks(db,plan.id,{from:'',days:5}),/Datum/);}
// Duplizieren verschiebt alle Fristen
const dup=V.duplicateProject(db,kp.id,{start:'2027-04-01'},now);const dt=V.get(db).tasks.filter(t=>t.project===dup.id);
assert.equal(dt.find(t=>/Liefern/.test(t.title)).due,'2027-04-15');assert.ok(dt.every(t=>t.status==='offen'));assert.equal(dup.title,'Kundenprojekt (Kopie)');
// Löschen eines Vorhabens nimmt seine Aufgaben mit
const before=V.get(db).tasks.length;const rem=V.removeProject(db,dup.id);assert.equal(V.get(db).tasks.length,before-rem.tasks.length);
// Kalenderdatei: ganztägig, Erinnerung um 9 Uhr, Zeilen höchstens 75 Byte, Sonderzeichen maskiert
V.addTask(db,{project:p.id,title:'Komma, Semikolon; und Umlaute äöü sehr lange Beschreibung damit die Zeile umbrechen muss bitte',who:pa.id,due:'2027-01-20',remind:1,note:'Zeile 1\nZeile 2'},now);
const cal=V.ics(db,{project:p.id,now});const lines=cal.text.split('\r\n');
assert.ok(cal.text.startsWith('BEGIN:VCALENDAR\r\n')&&cal.text.endsWith('END:VCALENDAR\r\n'));
assert.ok(lines.every(l=>Buffer.byteLength(l)<=75),'Zeilen gefaltet');
assert.match(cal.text,/DTSTART;VALUE=DATE:20270120\r\nDTEND;VALUE=DATE:20270121/);
assert.match(cal.text,/TRIGGER:-PT15H/,'1 Tag vorher: 9 Uhr am Vortag');
assert.match(cal.text,/Komma\\, Semikolon\\; und/);assert.match(cal.text.replace(/\r\n /g,''),/Zeile 1\\nZeile 2/);
assert.ok(!/Steuerberater anrufen/.test(cal.text),'Erledigtes nicht im Kalender');
const calB=V.ics(db,{now,person:pc.id});assert.ok(calB.count>0&&/TRIGGER:-P2DT15H/.test(calB.text),'3 Tage vorher');

// Vorlage „Server & Werkstatt-Technik“: Stufe 1 erledigt, Pi-Fristen ab der Eintragung der Firma, Stufe 3 ohne Datum
{const d2={settings:[]};V.setPeople(d2,['Person A','Person B']);const [pa,pb]=V.get(d2).people;
 const tplS=V.templates(d2).find(t=>t.id==='server-technik');assert.ok(tplS&&tplS.builtin&&tplS.startToday,'Server-Vorlage eingebaut, startet heute');
 assert.deepEqual(V.roleLetters(tplS),['B'],'nur die Technik-Rolle');
 for(const t of tplS.tasks){assert.ok(t.t.length<=140,'Titel kurz: '+t.t);assert.ok(!t.note||t.note.length<=600,'Notiz passt: '+t.t)}
 V.applyTemplate(d2,'aufbau-rohling',{start:'2027-01-04',map:{A:pa.id,B:pb.id}},now);
 const hr=V.get(d2).tasks.find(t=>/Handelsregister/.test(t.title));
 const ps=V.applyTemplate(d2,'server-technik',{start:'2026-12-29',map:{B:pb.id}},now);
 const st=V.get(d2).tasks.filter(t=>t.project===ps.id);
 assert.ok(st.every(t=>t.who===pb.id),'alles bei der Technik-Person');
 const esp=st.find(t=>/ESP32/.test(t.title)&&/Stufe 1/.test(t.title));assert.equal(esp.status,'erledigt');assert.ok(esp.doneAt,'erledigt mit Zeitpunkt');assert.equal(esp.due,'2026-12-29');
 const pi=st.find(t=>/Stufe 2/.test(t.title));assert.equal(pi.due,V.addDays(hr.due,30),'Pi-Prüfung einen Monat nach der Eintragung');
 assert.ok(st.filter(t=>/^Einkauf Pi/.test(t.title)).length>=3,'Einkaufsliste in mehreren Aufgaben');
 assert.ok(st.filter(t=>!t.due).length>=2&&st.some(t=>!t.due&&/Stufe 3/.test(t.title)),'Stufe 3 auf Abruf ohne Datum');
 assert.equal(V.progress(d2,ps.id).done,1);
 const d3={settings:[]};V.setPeople(d3,['X']);const p3=V.applyTemplate(d3,'server-technik',{start:'2027-02-01',map:{B:V.get(d3).people[0].id}},now);
 assert.equal(V.get(d3).tasks.find(t=>t.project===p3.id&&/Stufe 2/.test(t.title)).due,V.addDays('2027-02-01',90),'ohne Gründungsplan: Start + 60 + 30 Tage')}

// To-do-Liste: einmalige Aufgaben ohne Zeitstrahl
{const d4={settings:[]};V.setPeople(d4,['Person A','Person B']);const [pa,pb]=V.get(d4).people;
 assert.deepEqual(V.todos(d4),[]);assert.throws(()=>V.todoAdd(d4,{title:'  '}),/aufschreiben/);
 assert.throws(()=>V.todoAdd(d4,{title:'x',who:'per-gibtsnicht'}),/Person/);assert.throws(()=>V.todoAdd(d4,{title:'x',due:'2027-02-31'}),/Datum/);
 const t1=V.todoAdd(d4,{title:'Für A',who:pa.id,from:'Person B'},now),t2=V.todoAdd(d4,{title:'Gemeinsam ohne Datum'},now),t3=V.todoAdd(d4,{title:'Für B wichtig',who:pb.id,prio:'hoch',due:'2027-01-20'},now);
 assert.equal(t2.who,V.ALLE);assert.equal(t1.from,'Person B');assert.ok(d4.settings.some(r=>r.id===V.TODO_ID),'eigene Zeile in den Einstellungen (Sicherung, Team-Abgleich)');
 assert.deepEqual(V.todoList(d4,{person:pa.id}).open.map(t=>t.title),['Für A','Gemeinsam ohne Datum'],'eigene und gemeinsame');
 assert.deepEqual(V.todoList(d4,{}).open.map(t=>t.title),['Für B wichtig','Für A','Gemeinsam ohne Datum'],'wichtig zuerst');
 V.todoToggle(d4,t1.id,now);assert.ok(t1.done&&t1.doneAt);assert.equal(V.todoList(d4,{person:pa.id}).count.done,1);
 V.todoToggle(d4,t1.id);assert.ok(!t1.done&&!('doneAt' in t1),'wieder offen');
 V.todoUpdate(d4,t2.id,{title:'Geändert',who:pb.id});assert.equal(t2.title,'Geändert');assert.equal(t2.who,pb.id);
 assert.deepEqual(V.todoCounts(d4).map(c=>c.open),[1,2,0]);
 V.todoToggle(d4,t3.id,now);assert.equal(V.todoClearDone(d4).length,1);assert.equal(V.todos(d4).length,2);
 V.todoRemove(d4,t1.id);assert.equal(V.todos(d4).length,1);assert.throws(()=>V.todoRemove(d4,t1.id),/nicht gefunden/);
 // Link von Claude: Umlaute, Namen ohne Groß/klein, Unbekannte werden gemeinsam, doppelte offene Titel fallen weg
 const param=V.todoLinkParam([{title:'Router: feste IP für „Drucker“ – ä ö ü ß',whoName:'person b',due:'2027-01-12',note:'Zeile 1\nZeile 2'},{title:'Wer ist das?',whoName:'Unbekannt',prio:'hoch'},{title:'Geändert',whoName:'Person B'}]);
 assert.match(param,/^[A-Za-z0-9_-]+$/,'Link-tauglich');
 const items=V.todoParse(param);assert.equal(items.length,3);assert.equal(items[0].title,'Router: feste IP für „Drucker“ – ä ö ü ß');assert.equal(items[0].note,'Zeile 1\nZeile 2');
 const imp=V.todoImport(d4,items,{from:'Claude'},now);assert.equal(imp.added.length,2);assert.deepEqual(imp.skipped,['Geändert']);
 assert.equal(imp.added[0].who,pb.id);assert.equal(imp.added[1].who,V.ALLE);assert.equal(imp.added[1].prio,'hoch');assert.equal(imp.added[0].from,'Claude');
 for(const bad of ['','%%%','e30',V.todoLinkParam([]),'x'.repeat(13000)])assert.throws(()=>V.todoParse(bad),'kaputter Link: '+bad.slice(0,10));
 assert.equal(V.todoParse(V.todoLinkParam(Array.from({length:40},(_,i)=>({title:'T'+i})))).length,30,'höchstens 30 auf einmal')}
console.log('PASS: Vorhaben & Aufgaben (Personen, Fristen, Status, Zeitstrahl, Erinnerungen, Vorlagen, Duplizieren, Kalenderdatei, Server-Vorlage, To-do-Liste).');
