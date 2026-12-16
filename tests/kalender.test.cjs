// Kalender & Chat: Raster, Sichtbarkeit (privat / belegt / Team), Überschneidungen, Tageswerte (Stunden, Geld), Chat-Hilfen, iCal-Export.
const assert=require('assert');require('../kalender.js');require('../workflow.js');const K=globalThis.CncKalender,W=globalThis.CncWorkflow;
// Monatsraster: beginnt Montag, nur nötige Wochen
const g=K.monthGrid('2026-12');assert.strictEqual(g.from,'2026-11-30');assert.strictEqual(g.weeks.length,5);assert.strictEqual(g.weeks[0].days[0].date,'2026-11-30');assert.ok(!g.weeks[0].days[0].inMonth&&g.weeks[0].days[1].inMonth);
assert.strictEqual(K.monthGrid('2027-02').weeks.length,4,'Februar 2027 beginnt Montag und hat genau 4 Wochen');
assert.strictEqual(K.isoWeek('2026-12-16'),51);assert.strictEqual(K.isoWeek('2027-01-01'),53);assert.strictEqual(K.shiftMonth('2026-01',-1),'2025-12');assert.strictEqual(K.shiftMonth('2026-12',1),'2027-01');
assert.strictEqual(K.workdays('2026-12-14','2026-12-20'),5);
// Normalisieren und prüfen
const n=K.normalize({kind:'krank',start:'2026-12-10',end:'2026-12-01'});assert.strictEqual(n.end,'2026-12-10','Ende vor Start wird korrigiert');assert.strictEqual(n.visibility,'busy','Krank standardmäßig nur belegt');assert.strictEqual(n.title,'Krank');
assert.strictEqual(K.normalize({kind:'urlaub',start:'2026-12-10'}).visibility,'team');assert.strictEqual(K.normalize({kind:'xyz',start:'2026-12-10'}).kind,'termin');
assert.ok(K.validate({start:'',allDay:true}).length);assert.ok(K.validate({start:'2026-12-10',allDay:false,from:'10:00',to:'09:00'}).some(e=>/vor dem Beginn/.test(e)));
assert.deepStrictEqual(K.validate({start:'2026-12-10',end:'2026-12-12',allDay:true}),[]);
assert.strictEqual(K.normalize({start:'2026-12-10',allDay:true,from:'09:00',to:'10:00'}).allDay,true,'Ganztägig gewinnt, auch wenn Uhrzeiten im Formular stehen');assert.strictEqual(K.normalize({start:'2026-12-10',from:'09:00',to:'10:00'}).allDay,false);
// Sichtbarkeit
const priv={id:'e1',owner:'a',ownerName:'Anna',kind:'sonstiges',title:'Arzt',start:'2026-12-10',end:'2026-12-10',visibility:'private',attendees:[]};
const sick={id:'e2',owner:'a',ownerName:'Anna',kind:'krank',title:'Grippe',note:'Fieber',start:'2026-12-11',end:'2026-12-12',visibility:'team',attendees:[]};
const vac={id:'e3',owner:'b',ownerName:'Ben',kind:'urlaub',title:'Urlaub Italien',start:'2026-12-21',end:'2027-01-06',visibility:'team',note:'Gardasee',attendees:[]};
const meet={id:'e4',owner:'a',ownerName:'Anna',kind:'meeting',title:'Wochenrunde',start:'2026-12-14',end:'2026-12-14',allDay:false,from:'09:00',to:'10:00',visibility:'team',attendees:[{user:'b',name:'Ben',status:'offen'}]};
assert.strictEqual(K.forViewer(priv,'b'),null,'Privates sieht niemand sonst');assert.ok(K.forViewer(priv,'a').mine);
const s=K.forViewer(sick,'b');assert.strictEqual(s.title,'Abwesend');assert.strictEqual(s.kind,'abwesend');assert.ok(!('note' in s),'Krank nie im Klartext, auch nicht bei Team-Sichtbarkeit');
assert.strictEqual(K.forViewer(vac,'a').note,'','Notizen anderer bleiben privat');assert.strictEqual(K.forViewer(vac,'a').title,'Urlaub Italien');
assert.ok(K.forViewer(meet,'b').invited&&K.forViewer(meet,'b').title==='Wochenrunde');
// Ausbreiten über Tage (über den Jahreswechsel) und Abwesenheiten
const ex=K.expand([vac,sick],'2026-12-01','2026-12-31');assert.strictEqual(Object.keys(ex).filter(d=>ex[d].includes(vac)).length,11);assert.ok(ex['2026-12-12'].includes(sick));
assert.deepStrictEqual(K.absent([vac,sick,meet],'2026-12-11').map(x=>x.name),['Anna']);
assert.strictEqual(K.vacationDays([vac],'b',2026),9,'21.–31.12.2026 = 9 Werktage (Mo–Fr)');assert.strictEqual(K.vacationDays([vac],'b',2027),4);
// Überschneidungen: Ben hat Urlaub, Anna ein Meeting
const draft={id:'new',owner:'a',ownerName:'Anna',start:'2026-12-14',end:'2026-12-14',allDay:false,from:'09:30',to:'11:00',attendees:[{user:'b',name:'Ben'}]};
let c=K.conflicts([vac,sick,meet],draft);assert.deepStrictEqual(c.map(x=>x.user+':'+x.event.id).sort(),['a:e4','b:e4'],'Wochenrunde 9–10 kollidiert mit 9:30–11 für beide');
c=K.conflicts([vac,meet],{...draft,from:'10:00',to:'11:00'});assert.strictEqual(c.length,0,'direkt anschließend ist keine Überschneidung');
c=K.conflicts([vac,meet],{...draft,start:'2026-12-22',end:'2026-12-22'});assert.ok(c.length===1&&c[0].away&&c[0].name==='Ben');
c=K.conflicts([{...meet,attendees:[{user:'b',status:'abgesagt'}]}],{...draft,owner:'x',ownerName:'Xa'});assert.strictEqual(c.length,0,'abgesagt zählt nicht');
// Tageswerte: gebuchte Stunden + Geld, Plan ab heute
const db={machines:[{id:'m1',title:'Fräse',rate:80},{id:'m2',title:'Drehbank',rate:60}],
 orders:[{id:'o1',number:'A-1',title:'Welle',status:'Bestätigt',due:'2026-12-18',qty:1,hours:12,workflowVersion:2,productionReleased:true},{id:'o2',number:'A-2',title:'Alt',status:'Bezahlt',due:'2026-12-18'}],
 planning:[{id:'p1',orderId:'o1',order:'A-1',title:'Fräsen',machineId:'m1',setupMin:0,runMin:720,timeBasis:'lot',status:'Geplant'},{id:'p0',orderId:'o1',title:'Drehen',machineId:'m2',hours:2,status:'Abgeschlossen'}],
 time:[{stepId:'p1',order:'A-1',hours:2,date:'2026-12-15',hourlyRate:80,costAmount:160},{stepId:'p0',order:'A-1',hours:2,date:'2026-12-15'},{order:'',hours:1.5,date:'2026-12-15',employee:'Anna'},{hours:3,date:'2025-01-01'}],
 finance:[{type:'Einnahme',amount:500,date:'2026-12-15',status:'Bezahlt'},{type:'Einnahme',amount:999,date:'2026-12-15',status:'Offen'},{type:'Ausgabe',amount:120,date:'2026-12-15',status:'Bezahlt'}],
 maintenance:[{id:'w1',title:'Öl',machine:'Fräse',due:'2026-12-17',status:'Geplant'},{id:'w2',title:'Alt',due:'2026-12-17',status:'Erledigt'}],deadlines:[{id:'d1',title:'USt',date:'2026-12-16'}]};
const wk=W.week(db,'2026-12-16',10);const st=K.dayStats(db,'2026-12-01','2026-12-31',{today:'2026-12-16',week:wk});
const d15=st['2026-12-15'];assert.strictEqual(d15.booked,5.5);assert.strictEqual(d15.machines.m1.booked,2);assert.strictEqual(d15.machines.m2.booked,2,'Maschine kommt aus dem Arbeitsschritt');assert.strictEqual(d15.machines.none.booked,1.5,'Zeit ohne Maschine');
assert.strictEqual(d15.worked,160+2*60,'Erarbeitet = Kosten aus der Buchung, sonst Stunden × Maschinensatz');assert.strictEqual(d15.income,500,'nur bezahlte Einnahmen');assert.strictEqual(d15.expense,120);
assert.strictEqual(st['2026-12-16'].planned,8,'ab heute: 8 h am Tag geplant');assert.strictEqual(st['2026-12-17'].planned,2,'Rest 12−2 = 10 h → 8 + 2');assert.strictEqual(st['2026-12-17'].machines.m1.items[0].order,'A-1');
assert.ok(!st['2026-12-15'].planned,'Vergangenheit hat keine Planstunden');
assert.deepStrictEqual(st['2026-12-18'].due.map(o=>o.number),['A-1'],'bezahlte Aufträge sind nicht mehr fällig');assert.strictEqual(st['2026-12-17'].maintenance.length,1);assert.strictEqual(st['2026-12-16'].deadlines[0].title,'USt');
const tot=K.sum(st);assert.strictEqual(tot.planned,10);assert.strictEqual(tot.booked,5.5);assert.strictEqual(tot.income,500);assert.strictEqual(tot.days,1);
assert.strictEqual(K.dayStats({},'2026-12-01','2026-12-31',{}).constructor,Object,'leere Daten gehen');
// Chat
assert.strictEqual(K.dmChannel('b','a'),'dm:a:b');assert.strictEqual(K.partner('dm:a:b','a'),'b');assert.strictEqual(K.partner('team','a'),'');
const msgs=[{channel:'team',sender:'b',at:'2026-12-16T08:00'},{channel:'team',sender:'a',at:'2026-12-16T09:00'},{channel:'team',sender:'b',at:'2026-12-16T10:00'}];
assert.strictEqual(K.unread(msgs,'team','2026-12-16T08:30','a'),1);assert.strictEqual(K.unread(msgs,'team','','a'),2);
assert.deepStrictEqual(K.tokens('Bitte A-1 und A-12 prüfen, nicht XA-1',['A-1','A-12']),[{t:'text',v:'Bitte '},{t:'order',v:'A-1'},{t:'text',v:' und '},{t:'order',v:'A-12'},{t:'text',v:' prüfen, nicht XA-1'}]);
assert.deepStrictEqual(K.tokens('ohne',[]),[{t:'text',v:'ohne'}]);
// iCal
const cal=K.ics([vac,meet,{...priv,title:'Zahnarzt; mit, Komma'}],{now:'2026-12-16T10:00:00.000Z',name:'Anna'});
assert.ok(cal.includes('DTSTART;VALUE=DATE:20261221')&&cal.includes('DTEND;VALUE=DATE:20270107'),'Ganztags: Ende exklusiv');
assert.ok(cal.includes('DTSTART:20261214T090000')&&cal.includes('SUMMARY:Zahnarzt\\; mit\\, Komma'));assert.ok(cal.startsWith('BEGIN:VCALENDAR\r\n')&&cal.endsWith('END:VCALENDAR\r\n'));
assert.ok(cal.split('\r\n').every(l=>l.length<=75));
assert.strictEqual(K.absent([K.normalize(K.forViewer(sick,'b'))],'2026-12-11').length,1,'maskierte Abwesenheit aus der Cloud bleibt Abwesenheit');assert.strictEqual(K.normalize({kind:'abwesend',start:'2026-12-11'}).kind,'termin','ohne Maske kein Sondertyp');
console.log('kalender ok');
