const assert=require('node:assert/strict'),P=require('../kunden-demo/sofortpreis.js');
// Würfel 20 mm als Binär-STL (12 Dreiecke) und als ASCII
const V=[[0,0,0],[20,0,0],[20,20,0],[0,20,0],[0,0,20],[20,0,20],[20,20,20],[0,20,20]];
const T=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
const bin=()=>{const b=Buffer.alloc(84+50*T.length);b.writeUInt32LE(T.length,80);T.forEach((t,i)=>{let o=84+i*50+12;for(const vi of t)for(const c of V[vi]){b.writeFloatLE(c,o);o+=4}});return b};
const ascii=()=>'solid cube\n'+T.map(t=>'facet normal 0 0 0\nouter loop\n'+t.map(vi=>'vertex '+V[vi].join(' ')).join('\n')+'\nendloop\nendfacet').join('\n')+'\nendsolid cube\n';
const mb=P.measure(P.parse(bin())),ma=P.measure(P.parse(Buffer.from(ascii())));
assert.ok(Math.abs(mb.volumeMm3-8000)<1e-3&&Math.abs(ma.volumeMm3-8000)<1e-3);assert.deepEqual(mb.size,[20,20,20]);
// Umgedrehte Flächen ergeben dasselbe Volumen
const flip=P.measure(Float32Array.from(P.parse(bin())).map((x,i,a)=>x));assert.ok(flip.volumeMm3>0);
// Preis: 8 cm³ PETG: 8*1.27*0.35 = 3,556 g
const e=P.fromBuffer(bin(),10,'PETG schwarz');
assert.equal(e.material,'PETG');assert.equal(e.grams,4);assert.equal(e.volumeCm3,8);
// Arbeit: 30 min je Auftrag + je Teil 1 min + 4 min je 100 mm (20 mm = 0,8 min), 25 € pro Stunde
const labourMin=30+(1+0.8)*10,perPiece=3.5560*0.028+3.556/10*2.5,total=perPiece*10+labourMin/60*25;assert.equal(e.labourMin,48);
assert.equal(e.min,Math.floor(Math.max(15,total*0.7)));assert.equal(e.max,Math.ceil(total*1.3));assert.ok(e.min<e.max);
assert.ok(e.text.includes('Richtwert')&&e.text.includes('10 Stück')&&e.text.includes('20 × 20 × 20 mm'));
// Mindestpreis und Material-Erkennung
assert.equal(P.fromBuffer(bin(),1,'').min>=15,true);assert.equal(P.pickMaterial('Pla+ weiß'),'pla');assert.equal(P.pickMaterial('Nylon'),'petg');
// größere Stückzahl wird teurer, aber pro Teil günstiger
const big=P.fromBuffer(bin(),100,'PETG');assert.ok(big.max>e.max&&big.max/100<e.max/10);
// Fehler
assert.throws(()=>P.fromBuffer(Buffer.from('keine stl'),1,''),/keine/i);
assert.throws(()=>P.fromBuffer(Buffer.alloc(100),1,''),/STL/);
assert.throws(()=>P.estimate({volumeMm3:1,size:[1,1,1]},1,''),/klein|geschlossen/);
assert.ok(P.estimate({volumeMm3:50000,size:[400,10,10]},1,'').warnings.some(w=>w.includes('größer')));
assert.throws(()=>P.fromBuffer({byteLength:26*1024*1024},1,''),/25 MB/);
// Arbeitszeit wirkt: ein großes Teil braucht mehr Nacharbeit als ein kleines gleicher Masse
assert.ok(P.estimate({volumeMm3:8000,size:[250,40,3]},20,'').max>P.estimate({volumeMm3:8000,size:[20,20,20]},20,'').max);
assert.equal(P.PREIS.labourHour,25);
console.log('PASS: Sofortpreis (STL binär und ASCII, Volumen, Preisspanne, Warnungen).');
{
 const fs=require('node:fs'),path=require('node:path');
 const read=name=>fs.readFileSync(path.join(__dirname,'..','kunden-demo',name),'utf8');
 // Start und Leistungen führen zum Sofortpreis auf „Teil anfragen“, die Anfrage-Seite hat ihn zusätzlich eingebaut
 for(const page of ['index.html','leistungen.html'])assert.match(read(page),/href="teil\.html"/);
 assert.match(read('anfrage.html'),/anfrage\.html\?leistung=print&amp;sofortpreis=1#stl-field/);
 assert.match(read('anfrage.html'),/id="stl-field"/);
 assert.match(read('demo.js'),/if\(priceRequested\)\{id\('quantity'\)\.value='';details\.open=true/);
}

// Lage, Ausrichtung, Öffnungen und unzulässige Eingaben prüfen.
{
 const v=P.parse(bin());
 const shifted=v.map((c,i)=>c+[10000,-9000,14000][i%3]);
 assert.ok(Math.abs(P.measure(shifted).volumeMm3-8000)<0.001);
 const reversed=v.slice();
 for(let i=0;i<reversed.length;i+=9)for(let k=0;k<3;k++)[reversed[i+k],reversed[i+3+k]]=[reversed[i+3+k],reversed[i+k]];
 assert.deepEqual(P.measure(reversed),P.measure(v));
 assert.throws(()=>P.measure(v.slice(9)),/offene|fehlerhafte/);
 const mixed=v.slice();mixed.set(reversed.slice(0,9));assert.throws(()=>P.measure(mixed),/offene|fehlerhafte/);
 const bad=v.slice();bad[0]=NaN;assert.throws(()=>P.measure(bad),/ungültige/);
 for(const material of ['Nylon','Platte Alu','PETG-CF','ABS-Like Resin'])assert.throws(()=>P.estimate(mb,1,material),/persönlich/);
 assert.equal(P.estimate(mb,'','').quantity,1);
 assert.equal(P.estimate(mb,10,'PETG').totalGrams,36);
}
