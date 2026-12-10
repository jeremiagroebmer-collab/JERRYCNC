const assert=require('node:assert/strict');
const A=require('../werkzeugbild.js'),T=require('../tooling.js'),S=require('../inventory-model.js');
assert.equal(A.kind({role:'Aufnahme/Futter',system:'Schrumpffutter'}),'shrink');
assert.equal(A.kind({role:'Spannmittel',system:'Spannzange'}),'collet');
assert.equal(A.kind({role:'Schneidwerkzeug',subtype:'Bohrer'}),'drill');
assert.equal(A.kind({role:'Schneidwerkzeug',subtype:'Gewindebohrer'}),'tap');
assert.equal(A.kind({role:'Schneidwerkzeug',subtype:'Schaftfräser'}),'endmill');
assert.equal(A.kind(null),'generic');
for(const t of A.tiles){const svg=A.kindIcon(t.k);assert.match(svg,/^<svg/);assert.ok(!svg.includes('NaN'),t.k);assert.ok(S.kinds[t.group].includes(t.kind),t.kind)}
// Kette: SK40 -> ER-Futter -> Spannzange -> Fräser
const mk=x=>S.normalize(x);
const db={machines:[{id:'m',title:'Fräse',spindle:'SK40'}],tools:[
 {id:'f',...mk({toolKind:'Spannzangenfutter',interface:'SK40',outSize:'ER32',title:'ER32-Futter',stockGroup:'holders'})},
 {id:'z',...mk({toolKind:'Spannzange',interface:'ER32',minDiameter:6,maxDiameter:8,title:'ER32 6-8',stockGroup:'holders'})},
 {id:'c',...mk({toolKind:'Schaftfräser',shaftDiameter:8,shaftType:'glatt',diameter:8,title:'Fräser 8',stockGroup:'cutting'})}]};
const a={machineId:'m',components:[{id:'f',qty:1},{id:'z',qty:1}]};
let svg=A.stack(db,a,T);assert.match(svg,/Als Nächstes/);assert.match(svg,/Fräser, Bohrer oder Verlängerung/);assert.ok(!svg.includes('NaN')&&!svg.includes('undefined'));
a.components.push({id:'c',qty:1});svg=A.stack(db,a,T);assert.ok(!svg.includes('Als Nächstes'));assert.ok(!svg.includes('NaN'));
assert.match(A.stack(db,{components:[]},T),/Maschine wählen/);
assert.match(A.nextHint({outKind:'ER-Spannsystem',outSize:'ER32'}),/ER32/);
console.log('werkzeugbild ok');
assert.equal(A.kind({role:'Aufnahme/Futter',system:'Bohrfutter'}),'erchuck','technical classifier stays stable');
assert.equal(A.artKind({role:'Aufnahme/Futter',system:'Bohrfutter'}),'borechuck');
assert.equal(A.artKind({role:'Aufnahme/Futter',system:'Fräsdorn'}),'arbor');
assert.equal(A.artKind({role:'Schneidwerkzeug',subtype:'Gewindeformer'}),'formtap');
const silhouettes=new Set();
for(const [group,kinds] of Object.entries(S.kinds).filter(([g])=>g!=='general'))for(const toolKind of kinds){
 const t=S.normalize({toolKind,stockGroup:group}), k=A.artKind(t);
 const tile=A.tiles.find(x=>x.kind===toolKind);
 assert.equal(tile?.k,k,toolKind);
 const shape=A.shape(k,0,0,8,t);
 assert.ok(shape.w>0&&shape.h>0&&!/NaN|undefined|Infinity/.test(shape.svg),toolKind);
 silhouettes.add(shape.svg);
}
assert.equal(silhouettes.size,A.tiles.length,'every catalogue tool has distinct vector art');
const ids=s=>[...s.matchAll(/id="(ta[^"]+)"/g)].map(m=>m[1]);
const icon1=A.kindIcon('lolli'),icon2=A.kindIcon('lolli');
assert.ok(ids(icon1).length>3);
assert.ok(ids(icon1).every(id=>!ids(icon2).includes(id)),'repeated tool images have isolated SVG namespaces');
for(const id of [...A.kindIcon('erchuck').matchAll(/url\(#([^\)]+)\)/g)].map(m=>m[1]))assert.ok(/^ta\d+-/.test(id));
