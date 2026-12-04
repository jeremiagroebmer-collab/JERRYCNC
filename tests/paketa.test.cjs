const assert=require('node:assert/strict'),P=require('../planer.js'),G=require('../gruendung.js');
// Planer: gleiche Formel wie die Maschinenkosten der App
const base={title:'Fräse',purchase:85000,lifeYears:8,annualHours:1500,maintenanceYear:2400,power:9000,electricity:0.3,overheadHour:6,laborHour:30,debt:42000,debtInterest:5,fixedMonth:0};
const p=P.plan(base);
const expect=85000/8/1500+2400/1500+9000/1000*0.3+6+30+42000*5/100/1500;
assert.ok(Math.abs(p.rate-Math.round(expect*100)/100)<0.011,'Satz '+p.rate+' statt '+expect);
assert.equal(p.parts.length,6);assert.equal(p.margin,undefined);
// Gewinnschwelle
const q=P.plan({...base,sell:80,fixedMonth:300});
assert.equal(q.margin,Math.round((80-q.rate)*100)/100);
const fixed=85000/8+2400+42000*0.05+3600,net=80-(2.7+6+30);
assert.equal(q.breakEvenHours,Math.ceil(fixed/net));assert.ok(q.breakEvenShare>0&&q.breakEvenShare<100);
// Verkaufspreis unter den laufenden Kosten: keine Gewinnschwelle
assert.equal(P.plan({...base,sell:30}).breakEvenHours,null);
// Fehler
assert.throws(()=>P.plan({}),/Kaufpreis/);assert.throws(()=>P.plan({...base,annualHours:0}),/größer als 0/);assert.throws(()=>P.plan({...base,purchase:-1}),/negativ/);
assert.equal(P.plan({purchase:'1200,50',lifeYears:'4',annualHours:'600'}).input.purchase,1200.5);
// In Maschine übernehmen
const m=P.toMachine(base);assert.equal(m.purchase,85000);assert.equal(m.annualHours,1500);assert.equal(m.status,'Verfügbar');assert.equal(m.title,'Fräse');
// Checkliste
const db={settings:[]};
assert.equal(G.progress(db).done,0);assert.ok(G.progress(db).total>=20);
assert.equal(G.toggle(db,'piva'),true);assert.equal(G.toggle(db,'piva'),false);G.toggle(db,'pec');
assert.throws(()=>G.toggle(db,'gibtsnicht'),/Unbekannt/);
G.setDue(db,'piva','2026-12-10');G.setDue(db,'konto','2026-12-30');G.setDue(db,'stb','2026-12-01');G.setDue(db,'pec','2026-12-02');
assert.throws(()=>G.setDue(db,'piva','morgen'),/Datum/);
const s=G.dueSoon(db,'2026-12-04',14);
assert.deepEqual(s.map(x=>x.key),['stb','piva']);assert.equal(s[0].overdue,true);assert.equal(s[1].overdue,false);
G.toggle(db,'stb');assert.deepEqual(G.dueSoon(db,'2026-12-04',14).map(x=>x.key),['piva']);
G.setDue(db,'piva','');assert.deepEqual(G.dueSoon(db,'2026-12-04',14),[]);
// alte Daten ohne Fristen bleiben lesbar
assert.deepEqual(G.dueSoon({settings:[{id:'cncos-checklist',done:{piva:true}}]},'2026-12-04'),[]);
console.log('PASS: Paket A (Maschinen-Planer, Checkliste mit Fristen).');
