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
 const markup=A.icon(t),content=markup.split('<g class="tool-silhouette">')[1].split('</g>')[0];
 assert.match(markup,/viewBox="0 0 96 112"/,toolKind);
 assert.match(content,/<path|<circle|<rect/);
 assert.doesNotMatch(content,/<image|<linearGradient|<filter|href=/,'no render, lighting or external image');
 views.add(content);
}
assert.equal(views.size,A.tiles.length,'every tool has a distinct glyph');
const glyph=k=>A.kindIcon(k).split('<g class="tool-silhouette">')[1].split('</g>')[0];
assert.equal(glyph('unrecognised'),glyph('generic'));
assert.match(glyph('lolli'),/<circle cx="48" cy="85" r="16"/);
assert.match(glyph('ball'),/a19 19/);
assert.match(glyph('endmill'),/v45H29/);
assert.match(glyph('weldon'),/<circle cx="54" cy="76" r="8"/);
assert.doesNotMatch(glyph('shrink'),/<circle/);
