const assert=require('node:assert/strict'),pm=require('../kunden-demo/print-material.js');
const mats=[{id:'a',title:'Aluminium 6082',qty:100,materialCategory:'metal'},{id:'b',title:'PETG',qty:2,materialCategory:'printing'},{id:'c',title:'Reiniger',materialCategory:'supplies'},{id:'d',title:'Stahl S355'}];
assert.deepEqual(pm.choices(mats,'metal').map(x=>x.label),['Aluminium 6082','Stahl S355']);
assert.deepEqual(pm.choices(mats).map(x=>x.label),['PETG']);
assert.equal(pm.resolve(mats,'a','Aluminium 6082','metal').kind,'known');assert.equal(pm.resolve(mats,'','Titan Gr5','metal').kind,'new');
console.log('PASS: Kundenseite Materialvorschläge (Metall und Druck getrennt, Neu erkannt).');
const fs=require('node:fs');
for(const f of['anfrage','ueber-uns']){const h=fs.readFileSync(__dirname+'/../kunden-demo/'+f+'.html','utf8');assert.ok(h.includes('Jeremia Gröbmer')&&h.includes('Tobias Plattner')&&!h.includes('example.com')&&!h.includes('tel:+390000000'),f+': Ansprechpartner fehlen');}
console.log('PASS: Kundenseite Ansprechpartner auf Kontakt und Über uns.');
for(const f of fs.readdirSync(__dirname+'/../kunden-demo').filter(x=>x.endsWith('.html'))){const h=fs.readFileSync(__dirname+'/../kunden-demo/'+f,'utf8');assert.ok(!/Beim Hersteller|anycubic\.com|snapmaker\.com/.test(h),f+': Herstellerlink');}
console.log('PASS: Kundenseite ohne Herstellerlinks.');
