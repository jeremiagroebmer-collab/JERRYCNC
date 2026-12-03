const assert=require('node:assert/strict'),pm=require('../kunden-demo/print-material.js');
const mats=[{id:'a',title:'Aluminium 6082',qty:100,materialCategory:'metal'},{id:'b',title:'PETG',qty:2,materialCategory:'printing'},{id:'c',title:'Reiniger',materialCategory:'supplies'},{id:'d',title:'Stahl S355'}];
assert.deepEqual(pm.choices(mats,'metal').map(x=>x.label),['Aluminium 6082','Stahl S355']);
assert.deepEqual(pm.choices(mats).map(x=>x.label),['PETG']);
assert.equal(pm.resolve(mats,'a','Aluminium 6082','metal').kind,'known');assert.equal(pm.resolve(mats,'','Titan Gr5','metal').kind,'new');
console.log('PASS: Kundenseite Materialvorschläge (Metall und Druck getrennt, Neu erkannt).');
