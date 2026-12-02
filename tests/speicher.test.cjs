const assert=require('node:assert/strict'),P=require('../speicher.js');
for(const s of ['','a','abababababab äöü € 😀','x'.repeat(5000)])assert.equal(P.decompress(P.compress(s)),s);
const rows=[];for(let i=0;i<9000;i++)rows.push({id:'id'+i*7919,title:'Flansch '+(i%97)+' Größe',qty:i%50,cost:(i*13)%900/7,history:[{at:'2026-12-0'+(i%9),text:'Angebot festgehalten'}]});
const json=JSON.stringify(rows),c=P.compress(json);
assert.equal(P.decompress(c),json,'Rundreise großer Daten');assert.ok(c.length*5<json.length,'Kompression mindestens 5:1');
assert.ok(!/[\ud800-\udfff]/.test(c),'keine Surrogate im Ergebnis');
assert.equal(P.pack('{"a":1}'),'{"a":1}','kleine Daten bleiben lesbar');assert.equal(P.unpack(P.pack(json)),json);assert.equal(P.unpack(null),null);
assert.throws(()=>P.decompress(String.fromCharCode(32+300,32+9000)),/beschädigt/);
console.log('PASS: Speicher-Kompression (Rundreise, 5:1, kleine Daten unverändert).');
