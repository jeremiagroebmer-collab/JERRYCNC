const assert=require('node:assert/strict');
const K=require('../kalkblatt.js'),B=require('../belege.js'),{jsPDF}=require('../vendor/jspdf-4.2.1.min.js'),fonts=require('../vendor/pdf-fonts.js');
const o={id:'o1',number:'A-1',title:'Halter',customer:'Kunde AG',qty:10};
const c={q:10,mat:{title:'Alu 6082',unit:'kg'},need:5,scrap:10,matCost:60,mc:200,h:2,setupCost:0,tools:[{id:'t'}],toolCost:15,other:5,riskCost:28,riskPct:10,total:308,revenue:400,markup:20,minProfit:0,suggested:37};
let m=K.model(o,c,{today:'2026-12-04',company:'Muster',steps:[{title:'Fräsen',hours:2,rate:100,cost:200}],offer:{cost:300,revenue:400},actual:{work:210,total:320}});
const row=l=>m.rows.find(r=>r.label===l);
assert.equal(row('Zwischensumme').value,280);assert.equal(row('Selbstkosten gesamt').value,308);assert.equal(row('Selbstkosten je Stück').value,30.8);
assert.equal(row('Gewinn').value,92);assert.match(row('Gewinn').note,/23 %/);assert.equal(row('Verkaufspreis je Stück').value,40);
assert.deepEqual(m.compare.find(x=>x[0].startsWith('Ergebnis')),['Ergebnis (Angebot minus Ist)',80]);
assert.deepEqual(m.warnings,[]);
const {pdf,name}=K.render(m,{jsPDF,fonts});assert.ok(Buffer.from(pdf.output('arraybuffer')).length>2500);assert.match(name,/^Kalkulationsblatt_KB-A-1/);
// Unbekannte Werte bleiben offen, kein Raten
m=K.model(o,{...c,matCost:null,total:null,riskCost:null,toolCost:null,revenue:null,suggested:null},{});
assert.equal(row('Material').value,null);assert.equal(row('Zwischensumme').value,null);assert.equal(row('Gewinn').value,null);assert.ok(m.warnings.length>=2);
K.render(m,{jsPDF,fonts});
// Preis unter Kosten
m=K.model(o,{...c,revenue:200},{});assert.ok(m.warnings.some(w=>/unter den Selbstkosten/.test(w)));
// Angebot nennt realistischen Liefertermin
const db={settings:[],customers:[],orders:[{id:'o1',number:'A-1',title:'T',qty:1,price:10,due:'2026-12-10',offerSnapshot:{qty:1,price:10,revenue:10,earliest:'2026-12-15'}}]};
const txt=x=>B.model(db,'angebot','o1',{today:'2026-12-04'}).outro.find(l=>l.startsWith('Voraussichtlicher'));
assert.match(txt(),/15\.12\.2026/);
db.orders[0].offerSnapshot.earliest='2026-12-08';assert.match(txt(),/10\.12\.2026/);
db.orders[0].due='';assert.match(txt(),/08\.12\.2026/);
db.orders[0].offerSnapshot.earliest='';assert.match(txt(),/nach Absprache/);
console.log('PASS: Kalkulationsblatt (Summen, offene Werte, Warnungen, PDF) und Liefertermin im Angebot.');
