const assert=require('node:assert/strict'),fs=require('node:fs');
const l=fs.readFileSync(__dirname+'/../kunden-demo/leistungen.html','utf8');
for(const id of['detail-cad','detail-druck','detail-cnc'])assert.ok(l.includes('id="'+id+'"'),id);
assert.equal((l.match(/Ein denkbarer Fall:/g)||[]).length,3);assert.ok(l.includes('keine echten Kunden'));
const d=fs.readFileSync(__dirname+'/../kunden-demo/demo.js','utf8');
assert.ok(d.includes("if(live())value=''")&&d.includes('(freiwillig)')&&d.indexOf("const live=")<d.indexOf("const keep="));
for(const f of fs.readdirSync(__dirname+'/../kunden-demo').filter(x=>x.endsWith('.html')))assert.ok(fs.readFileSync(__dirname+'/../kunden-demo/'+f,'utf8').includes('portal.css?v=9'),f);
console.log('PASS: Texte (Leistungen im Detail mit Fällen, Material freiwillig, Echt-Modus ohne Beispielwerte).');
