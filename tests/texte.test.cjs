const assert=require('node:assert/strict'),fs=require('node:fs');
const l=fs.readFileSync(__dirname+'/../kunden-demo/leistungen.html','utf8');
for(const id of['detail-cad','detail-druck','detail-cnc'])assert.ok(l.includes('id="'+id+'"'),id);
assert.equal((l.match(/Ein denkbarer Fall:/g)||[]).length,6);assert.ok(l.includes('keine echten Kunden'));
const d=fs.readFileSync(__dirname+'/../kunden-demo/demo.js','utf8');
assert.ok(d.includes("if(live())value=''")&&d.includes('(freiwillig)')&&d.indexOf("const live=")<d.indexOf("const keep="));
for(const f of fs.readdirSync(__dirname+'/../kunden-demo').filter(x=>x.endsWith('.html')))assert.ok(fs.readFileSync(__dirname+'/../kunden-demo/'+f,'utf8').includes('portal.css?v=10'),f);
console.log('PASS: Texte (Leistungen im Detail mit Fällen, Material freiwillig, Echt-Modus ohne Beispielwerte).');
{const l=fs.readFileSync(__dirname+'/../kunden-demo/leistungen.html','utf8'),a=fs.readFileSync(__dirname+'/../kunden-demo/anfrage.html','utf8'),d=fs.readFileSync(__dirname+'/../kunden-demo/demo.js','utf8');
for(const id of['art-einzel','art-proto','art-serie'])assert.ok(l.includes('id="'+id+'"'),id);
assert.ok(a.includes('id="kind"')&&a.includes('Kleinserie')&&d.includes("params.get('art')")&&d.includes("'Art: '"));
console.log('PASS: Arten Einzelteil, Prototyp, Kleinserie.')}
