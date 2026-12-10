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
const views=new Set();
for(const [group,kinds] of Object.entries(S.kinds))for(const toolKind of kinds){
 const t=S.normalize({toolKind,stockGroup:group}), k=A.artKind(t);
 const tile=A.tiles.find(x=>x.kind===toolKind);
 assert.equal(tile?.k,k,toolKind);
 const shape=A.shape(k,0,0);
 assert.ok(shape.w>0&&shape.h>0&&!/NaN|undefined|Infinity/.test(shape.svg),toolKind);
 const markup=A.icon(t),view=markup.match(/viewBox="([^"]+)"/)?.[1];
 assert.match(view,/^\d+ \d+ 192 224$/,toolKind);
 assert.match(markup,/href="assets\/tool-catalogue-v1\.webp"/);
 assert.doesNotMatch(markup,/<path|<linearGradient/,'product art must not fall back to sketches');
 views.add(view);
}
assert.equal(views.size,A.tiles.length,'every tool has its own catalogue view');
assert.match(A.kindIcon('unrecognised'),new RegExp(A.kindIcon('generic').match(/viewBox="([^"]+)"/)[1]));
assert.ok(require('node:fs').statSync(require('node:path').join(__dirname,'..','assets','tool-catalogue-v1.webp')).size<120000,'keep gallery download small');
