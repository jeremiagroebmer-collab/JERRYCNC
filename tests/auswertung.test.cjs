const assert=require('node:assert/strict'),A=require('../auswertung.js'),F=require('../firma.js');
F.setDefaultVat(19);
const today='2026-11-30';
const input={today,machines:[{id:'m1',title:'DMG',purchase:60000,lifeYears:10,annualHours:1500,debt:30000,debtInterest:6},{id:'m2',title:'Neu',purchase:null}],
 orders:[{date:'2026-09-01',machineId:'m1',revenue:3000,cost:1500,hours:50},{date:'2026-10-15',machineId:'m1',revenue:2000,cost:1000,hours:30},{date:'2026-10-20',machineId:'m1',revenue:null,cost:900,hours:5}]};
const p=A.payback(input),m=p.machines[0];
const dep=60000/10/1500; // 4 EUR je Stunde
assert.equal(m.orders,2);                       // Auftrag ohne Erlös zählt nicht
assert.equal(Math.round(m.cumulative),Math.round(1500+50*dep+1000+30*dep));
assert.equal(Math.round(m.interest),150);        // 30000 * 6 % / 12
assert.ok(m.scenarios.better.monthly>m.scenarios.expected.monthly&&m.scenarios.expected.monthly>m.scenarios.worse.monthly);
assert.ok(m.scenarios.better.months<m.scenarios.expected.months&&m.scenarios.expected.months<m.scenarios.worse.months);
assert.equal(Math.round(m.remaining),Math.round(60000-m.cumulative));
assert.equal(p.machines[1].remaining,null);assert.equal(p.machines[1].scenarios.expected.months,null);assert.ok(p.machines[1].missing.includes('Kaufpreis'));
assert.equal(A.monthsText(null),'nicht erreichbar');assert.equal(A.monthsText(0),'bereits abbezahlt');assert.equal(A.monthsText(30),'2 J. 6 Mon.');
assert.equal(A.payDate('2026-11-30',14.2),'2028-02');
// Verlust: nie abbezahlt
const loss=A.payback({today,machines:[{id:'x',purchase:1000}],orders:[{date:'2026-11-01',machineId:'x',revenue:100,cost:500,hours:0}]});
assert.equal(loss.machines[0].scenarios.expected.months,null);
// schon abbezahlt
const paid=A.payback({today,machines:[{id:'x',purchase:1000}],orders:[{date:'2026-11-01',machineId:'x',revenue:5000,cost:100,hours:0}]});
assert.equal(paid.machines[0].scenarios.expected.months,0);
// Gesamt
assert.equal(Math.round(p.monthly.scenarios.better.result/p.monthly.scenarios.expected.result*100),125);
// Steuerberater
const db={finance:[{type:'Einnahme',amount:1000,vat:19,date:'2026-11-05',status:'Bezahlt'},{type:'Ausgabe',amount:200,vat:19,date:'2026-11-06',status:'Bezahlt'},{type:'Einnahme',amount:500,vat:19,date:'2026-12-01',status:'Offen',docKind:'Rechnung'}],
 debts:[{title:'Kredit',balance:10000,payment:300,interest:5}],machines:input.machines,settings:[],deadlines:[{title:'USt',date:'2026-12-16',repeat:'Vierteljährlich'}]};
const s=A.steuer(db,F,{today,company:'Test GmbH',vatLabel:'IT',orders:{count:2,revenue:5000,cost:2500,missing:1},pay:p});
assert.equal(s.sections[0].rows.at(-1)[1],'1.000,00 EUR');
assert.ok(s.gaps.some(g=>/Kontostand/.test(g)));assert.ok(s.gaps.some(g=>/Neu/.test(g)));
assert.ok(s.sections.some(x=>/Maschinen/.test(x.title)));
const co=A.costOverview({finance:[{type:'Ausgabe',amount:1200,repeat:'Jährlich',category:'Auto: Versicherung'},{type:'Ausgabe',amount:100,repeat:'Monatlich',category:'Miete'},{type:'Ausgabe',amount:50,repeat:'Einmalig',category:'Miete'}],debts:[{balance:1000,payment:30}]},F,'2026-11-30');
assert.equal(co.costs,200);assert.equal(co.rates,30);assert.equal(co.yearly,2760);assert.equal(co.groups.length,2);
try{const {jsPDF}=require('../vendor/jspdf-4.2.1.min.js');const out=A.render(s,{jsPDF});assert.ok(out.pdf.getNumberOfPages()>=1);assert.match(out.name,/\.pdf$/)}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;console.log('jsPDF nicht ladbar, Render übersprungen')}
console.log('auswertung ok');
