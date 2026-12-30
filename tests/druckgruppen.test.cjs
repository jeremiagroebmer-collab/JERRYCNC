// Druckgruppen: offene Druckaufträge mit gleichem Material und gleicher Farbe werden zusammen angezeigt.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const G=require('../druckgruppen.js');
// Farben in drei Sprachen, wie sie von der Kundenseite kommen
assert.equal(G.colorName('Rot'),'Rot');assert.equal(G.colorName('Red'),'Rot');assert.equal(G.colorName('Rosso'),'Rot');
assert.equal(G.colorName('weiss'),'Weiß');assert.equal(G.colorName('PLA Holzoptik'),'Holzoptik');assert.equal(G.colorName('Rotor'),null,'ganze Wörter');
assert.equal(G.polymerName('PETG schwarz 1,75 mm'),'PETG');assert.equal(G.polymerName('ABS-Like Resin'),'Harz');assert.equal(G.polymerName('PA12'),'PA');assert.equal(G.polymerName('Aluminium 6082'),null);
const mats=[{id:'m1',title:'DEMO PLA Schwarz',materialCategory:'printing'},{id:'m2',title:'PETG',materialCategory:'printing'},{id:'m3',title:'PETG Rot',color:'Rot',materialCategory:'printing'}];
const info=(m,c,g,lang)=>lang==='it'?`Materiale: ${m}, colore: ${c}\nMateriale stimato: circa ${g} g per pezzo`:lang==='en'?`Material: ${m}, colour: ${c}\nEstimated material: approx. ${g} g per part`:`Material: ${m}, Farbe: ${c}\nGeschätztes Material: ca. ${g} g je Teil`;
const orders=[
 {id:'a',number:'CNC-1',qty:10,quoteMaterialId:'m2',notes:info('PETG','Rot',12)},
 {id:'b',number:'CNC-2',qty:2,material:'PETG',notes:info('PETG','Red',30,'en')},
 {id:'c',number:'CNC-3',qty:1,quoteMaterialId:'m3',notes:'Halter nachbauen'},
 {id:'d',number:'CNC-4',qty:5,quoteMaterialId:'m1',notes:'Logo'},
 {id:'e',number:'CNC-5',qty:3,material:'PLA',notes:info('PLA','Nero',8,'it')},
 {id:'f',number:'CNC-6',qty:4,material:'PETG',notes:info('PETG','Blau',5)},
 {id:'g',number:'CNC-7',qty:9,material:'PETG',notes:info('PETG','Rot',4),done:true},
 {id:'h',number:'CNC-8',qty:1,material:'PETG',notes:'Farbe noch offen'}
];
const list=G.groups(orders,mats,o=>!o.done);
assert.deepEqual(list.map(g=>[g.key,g.orders.map(o=>o.number)]),[['PETG|Rot',['CNC-1','CNC-2','CNC-3']],['PLA|Schwarz',['CNC-4','CNC-5']]],'Einzelne, abgeschlossene und unklare Aufträge bilden keine Gruppe');
assert.equal(list[0].grams,10*12+2*30);assert.equal(list[0].allGrams,false,'CNC-3 ohne Schätzung');assert.equal(list[0].colorKey,'rot');
assert.equal(G.groupOf(orders[1],list).key,'PETG|Rot');assert.equal(G.groupOf(orders[5],list),null);
// Neue, geprüfte STL-Angaben zählen je Auftrag genau einmal, auch bei alten Freitexten im Kommentar.
const stl={id:'s',qty:10,material:'PETG',notes:'ca. 4 g je Teil',inquiryEstimate:{material:'PETG',color:'Rot',quantity:10,totalGrams:36}};
const batch=G.groups([stl,orders[0]],mats,()=>true)[0];assert.equal(batch.grams,156);assert.ok(batch.allGrams);
assert.equal(G.gramsEach({...stl,qty:12}),null);
for(const change of [{estimateInvalid:true},{material:'PLA'},{quoteMaterialId:'wrong'}]){
 assert.equal(G.groups([{...stl,...change},orders[0]],[...mats,{id:'wrong',title:'PETG black'}],()=>true).length,0);
}
// App: Chips stehen auf der Auftragsseite, Klick filtert, Detail zeigt die anderen Aufträge
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),css=fs.readFileSync(path.join(__dirname,'..','responsive-polish.css'),'utf8');
assert.ok(/printBatchStrip\(batches\)/.test(app)&&/batch\?batch\.orders\.includes\(o\)/.test(app)&&/if\(b\.dataset\.orderBatch\)/.test(app)&&/content=printBatchHint\(o\)\+content/.test(app));
assert.ok(html.includes('druckgruppen.js?v=')&&fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8').includes("'druckgruppen.js?v="));
for(const k of Object.values(G.KEYS))assert.ok(css.includes('.bd-'+k+'{'),'Farbpunkt '+k);
console.log('PASS: Druckgruppen (gleiches Material und gleiche Farbe zusammen drucken).');
