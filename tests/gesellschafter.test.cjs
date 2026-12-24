// Gesellschafter-Konto der OHG: Anteile, Buchungen, Gewinnverteilung mit Stundenvergütung, Rücklage, Warnungen, Einbindung.
const assert=require('node:assert/strict'),fs=require('fs'),G=require('../gesellschafter.js'),F=require('../firma.js');
const db={settings:[]};
const j=G.addPartner(db,{name:'Jeremia',share:'50'}),t=G.addPartner(db,{name:'Tobias',share:50});
assert.throws(()=>G.addPartner(db,{name:'Dritter',share:10}),/Mehr als 100 %/);
assert.throws(()=>G.addPartner(db,{name:'jeremia',share:0}),/gibt es schon/);
assert.throws(()=>G.addPartner(db,{name:'',share:10}),/Namen/);
// Buchungen prüfen
assert.throws(()=>G.addEntry(db,{partner:'x',kind:'einlage',date:'2026-01-05',value:1}),/Gesellschafter wählen/);
assert.throws(()=>G.addEntry(db,{partner:j.id,kind:'geschenk',date:'2026-01-05',value:1}),/Buchungsart/);
assert.throws(()=>G.addEntry(db,{partner:j.id,kind:'einlage',date:'morgen',value:1}),/Datum/);
assert.throws(()=>G.addEntry(db,{partner:j.id,kind:'einlage',date:'2026-01-05',value:'0'}),/über 0/);
G.addEntry(db,{partner:j.id,kind:'einlage',date:'2026-01-05',value:'2.000'.replace('.',''),note:'Startgeld'});
G.addEntry(db,{partner:t.id,kind:'einlage',date:'2026-01-05',value:'1500,50'});
G.addEntry(db,{partner:j.id,kind:'stunden',date:'2026-03-01',value:'100'});
G.addEntry(db,{partner:t.id,kind:'stunden',date:'2026-03-01',value:'50'});
G.addEntry(db,{partner:j.id,kind:'entnahme',date:'2026-04-01',value:'1000'});
G.addEntry(db,{partner:t.id,kind:'entnahme',date:'2025-12-30',value:'999'}); // anderes Jahr
// Nur nach Anteilen
let a=G.allocate(db,10000,2026);
assert.equal(a.rows[0].gewinn,5000);assert.equal(a.rows[1].gewinn,5000);
assert.equal(a.rows[0].ruecklage,2000);assert.equal(a.rows[0].frei,2000);assert.equal(a.rows[1].entnahmen,0);assert.equal(a.rows[1].einlagen,1500.5);
assert.equal(a.rows[0].hours,100);assert.deepEqual(a.warnings,[]);
// Mit Stundenvergütung 20 €/h: Jeremia 2000 + 3500, Tobias 1000 + 3500
G.setRules(db,{hourRate:'20',reservePct:'30'});
a=G.allocate(db,10000,2026);assert.equal(a.rows[0].vorab,2000);assert.equal(a.rows[0].gewinn,5500);assert.equal(a.rows[1].gewinn,4500);assert.equal(a.rows[1].ruecklage,1350);
// Gewinn reicht nicht für die Stunden: gleichmäßig gekürzt, Warnung
a=G.allocate(db,1500,2026);assert.equal(a.rows[0].gewinn,1000);assert.equal(a.rows[1].gewinn,500);assert.match(a.warnings.join(),/gekürzt/);
// Verlust: nur nach Anteilen, keine Rücklage, Überentnahme wird gemeldet
a=G.allocate(db,-4000,2026);assert.equal(a.rows[0].gewinn,-2000);assert.equal(a.rows[0].ruecklage,0);assert.equal(a.rows[0].vorab,0);
assert.equal(a.rows[0].ueberentnahme,false); // 1000 entnommen, aber 2000 eingelegt
G.addEntry(db,{partner:j.id,kind:'entnahme',date:'2026-05-01',value:'1500'});
assert.match(G.allocate(db,-4000,2026).warnings.join(),/Jeremia hat mehr entnommen/);
// Regeln prüfen
assert.throws(()=>G.setRules(db,{hourRate:'-1'}),/zwischen 0 und 500/);assert.throws(()=>G.setRules(db,{reservePct:'95'}),/zwischen 0 und 80/);
// Anteile ungleich 100 %
const d2={settings:[]};G.addPartner(d2,{name:'A',share:30});G.addPartner(d2,{name:'B',share:30});
a=G.allocate(d2,600,2026);assert.equal(a.rows[0].gewinn,300);assert.match(a.warnings.join(),/60 % statt 100 %/);
// Löschen: Gesellschafter mit Buchungen bleibt, Buchung zuerst löschen
assert.throws(()=>G.removePartner(db,j.id),/Buchungen/);
for(const e of [...G.get(db).entries].filter(e=>e.partner===t.id))G.removeEntry(db,e.id);G.removePartner(db,t.id);assert.equal(G.get(db).partners.length,1);
// Jahresgewinn aus den Finanzbuchungen (bezahlt, ohne Steuer)
const fdb={finance:[{type:'Einnahme',amount:1000,vat:22,date:'2026-02-03',status:'Bezahlt'},{type:'Ausgabe',amount:300,vat:22,date:'2026-02-10',status:'Bezahlt'},{type:'Einnahme',amount:500,date:'2026-03-03',status:'Offen'},{type:'Einnahme',amount:800,date:'2025-11-03',status:'Bezahlt'}]};
assert.equal(G.yearProfit(F,fdb,'2026','2026-12'),700);assert.equal(G.yearProfit(F,fdb,'2026','2026-01'),0);
// Einbindung in App, Service Worker und Firma-Seite
const app=fs.readFileSync(__dirname+'/../app.js','utf8'),idx=fs.readFileSync(__dirname+'/../index.html','utf8'),sw=fs.readFileSync(__dirname+'/../sw.js','utf8');
assert.ok(idx.includes('<script src="gesellschafter.js?v=1"></script>')&&sw.includes("'gesellschafter.js?v=1'"));
assert.ok(app.includes('+partnerCard()+checklistCard()+')&&/id==='partnerEntryForm'/.test(app));
// Italien statt Deutschland in Hinweisen
assert.ok(!/meist 19 %|Berufsgenossenschaft|Krankenkasse|UVV|Gewerbeanmeldung/.test(app),'deutsche Begriffe');
const S=require('../gruendung.js');for(const k of ['vergleich','vertrag','albo','website','gpsr','agb'])assert.ok(S.all().some(i=>i[0]===k),k);
console.log('PASS: Gesellschafter-Konto (OHG).');
