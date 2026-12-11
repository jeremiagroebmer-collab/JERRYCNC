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
const contours=require('../werkzeugkonturen.js');
const seen=new Set(),artwork=new Set();
for(const t of A.catalogTiles){
 assert.ok(S.kinds[t.group].includes(t.kind),t.label);
 assert.ok(A.sections.some(([key])=>key===t.section),t.label);
 assert.ok(Object.hasOwn(contours,t.art),t.label);
 assert.match(A.contourIcon(t.art,120,t.k),/class="tool-art contour-art catalog-b"/);
 assert.doesNotMatch(A.contourIcon(t.art,120,t.k),/<image|<linearGradient|<filter|href=|NaN|undefined/);
 assert.equal(A.contourKey(S.normalize({toolKind:t.kind,stockGroup:t.group,variant:t.variant})),t.art,t.label);
 const [w,h,d,x,y]=contours[t.art];
 assert.ok(w>0&&h>0&&Number.isFinite(x)&&Number.isFinite(y),t.label);
 assert.ok((d.match(/<(path|rect|ellipse) /g)||[]).length>=4,t.label);
 assert.ok(!artwork.has(d),t.label+' has a duplicate drawing');
 artwork.add(d);
 seen.add(t.art);
}
assert.equal(seen.size,50);
assert.equal(seen.size,Object.keys(contours).length);
assert.equal(A.contourKey({role:'Schneidwerkzeug',subtype:'Bohrer',title:'VHM Spiralbohrer'}),'vhm-bohrer');
assert.equal(A.contourKey({role:'Schneidwerkzeug',subtype:'Bohrer',title:'WK-Bohrer HSS'}),'wechselkopfbohrer');
assert.equal(A.kind({role:'Schneidwerkzeug',subtype:'Bohrer',variant:'Wendeplattenbohrer'}),'drill');
assert.equal(A.kindIcon('unrecognised').includes('contour-art'),false);
for(const [group,kinds] of Object.entries(S.kinds))for(const toolKind of kinds){
 const t=S.normalize({toolKind,stockGroup:group}), k=A.artKind(t);
 assert.equal(A.tiles.find(x=>x.kind===toolKind)?.k,k,toolKind);
 const shape=A.shape(k,0,0);
 assert.ok(shape.w>0&&shape.h>0&&!/NaN|undefined|Infinity/.test(shape.svg),toolKind);
 assert.match(A.icon(t),/class="tool-art contour-art catalog-b"/,toolKind);
}
assert.match(A.shape('lolli',0,0).svg,/<circle cx="48" cy="85" r="16"/);
assert.match(A.shape('ball',0,0).svg,/a19 19/);
assert.match(A.shape('endmill',0,0).svg,/v45H29/);

// Reviewed artwork retained; repeated instances use unique cropped-detail masks.
const {createHash}=require('node:crypto');
assert.equal(createHash('sha256').update(contours['spannzangenfutter-er-futter'][2]).digest('hex'),'440f62c0f764a3445eabd007047ef8896feef047748f8d4504a401b28cffb297');
assert.equal(createHash('sha256').update(contours['gewindebohrer'][2]).digest('hex'),'a31c90befb4508d03dd52603ac76aa4bf165b13e5eedd1909b4f7d49a3306a13');
const photoId=()=>A.contourIcon('schaftfraeser',200).match(/clipPath id="([^"]+)"/)[1];
assert.notEqual(photoId(),photoId());
assert.ok(Object.entries(contours).filter(([,v])=>v[2].includes('PHOTO_CLIP')).length===25);

// Interior faces in the clear-line edition must remain hand-authored and compact.
assert.ok(JSON.stringify(contours).length<260000);
for(const [key,[w,h,svg]] of Object.entries(contours)){
 if(!svg.includes('PHOTO_CLIP'))continue;
 assert.match(svg,/<clipPath id="PHOTO_CLIP">/);
 assert.equal((svg.match(/<path /g)||[]).length<50,true,key);
 assert.ok(w/h>0&&w/h<21,key);
}

for(const key of ['eckmesserkopf-90','planmesserkopf','hochvorschubfraeser','rundplattenfraeser']){
 const d=contours[key][2];
 assert.doesNotMatch(d,/PHOTO_CLIP/);
 assert.ok((d.match(/<ellipse /g)||[]).length>=5,key);
 assert.match(A.contourIcon(key,200),/shape-rendering="geometricPrecision"/);
}
for(const [key,[,,svg]] of Object.entries(contours)){
 if(!svg.includes('PHOTO_CLIP')||svg.includes('PHOTO_CLIP_FRONT'))continue;
 const masks=[...svg.matchAll(/<path(?: class="contour-outline")? d="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(masks[0],masks.at(-1),key);
 assert.equal(masks[0],masks[1],key);
 assert.ok(!svg.slice(0,svg.indexOf('/>')).includes(' stroke='),key);
}

const rearOnly=['senker','gewindeformer'];
for(const k of rearOnly){
 const html=A.contourIcon(k,300);
 const clips=[...html.matchAll(/<clipPath id="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(clips.length,2,k);
 assert.notEqual(clips[0],clips[1],k);
 for(const id of clips)assert.ok(html.includes('url(#'+id+')'),k);
}
for(const k of ['handwerkzeug','scheibenfraeser','scheibennutfraeser','sonderwerkzeug','t-nutenfraeser','bohrfutter','schrumpffutter','hydrodehnspannfutter','fraesdorn-fuer-messerkopf','weldon-aufnahme','sonderaufnahme','spannzange','reduzierhuelse','verlaengerung','zubehoer']){
 assert.doesNotMatch(contours[k][2],/PHOTO_CLIP|<image|<linearGradient/,k);
}

// Gallery groups are presentation only: retain inventory kinds and individual art.
assert.deepEqual(A.catalogTiles.filter(t=>t.section==='hand').map(t=>[t.kind,t.art,t.group]),[
 ['Messuhr','messuhr','general'],['Lehre / Prüfmittel','lehre-pruefmittel','general'],
 ['Handwerkzeug','handwerkzeug','general'],['Sonstiges','sonstiges','general']
]);
assert.deepEqual(A.catalogTiles.filter(t=>t.section==='general').map(t=>t.kind),['Messschieber','Bügelmessschraube']);

// The five updated source illustrations are native curves with no clipped image layer.
for(const key of ['fraesdorn-fuer-messerkopf','messuhr','sonderaufnahme','spindeltaster','fein-ausdrehkopf']){
 const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'../tools/werkzeugbilder/korrekturen',key+'.svg'),'utf8');
 const geo=src.slice(src.indexOf('>')+1,src.lastIndexOf('</svg>')).trim();
 assert.equal(contours[key][2],geo,key);
 assert.match(geo,/<path[^>]+d="[^"]*[CcQq]/,key);
 assert.doesNotMatch(geo,/PHOTO_CLIP|<image|<canvas|<filter|href=/i,key);
}

// In the build view the original left-hand cutting end points downward, not up.
for (const toolKind of ['Schaftfräser','Spannzangenfutter','Spannzange','Fräsdorn','Bohrfutter','Gewindebohrer']){
 const t=S.normalize({toolKind,stockGroup:A.tiles.find(x=>x.kind===toolKind).group}),key=A.contourKey(t),[w,h,,x,y]=contours[key];
 const normal=A.icon(t,100),mounted=A.assemblyIcon(t);
 assert.ok(normal.includes('viewBox="'+[x,y,w,h].join(' ')+'"'));
 assert.doesNotMatch(normal,/<g class="tool-silhouette" transform=/);
 assert.ok(mounted.includes('viewBox="'+[y,-(x+w),h,w].join(' ')+'"'));
 assert.match(mounted,/<g class="tool-silhouette" transform="rotate\(-90\)"/);
 assert.doesNotMatch(mounted,/<image|<canvas/);
}
// The angle head already has an upright taper, and inserts have no shaft to rotate.
for(const toolKind of ['Sonderaufnahme','Messuhr','Wendeschneidplatte']){
 const t=S.normalize({toolKind,stockGroup:A.tiles.find(x=>x.kind===toolKind).group});
 assert.equal(A.assemblyIcon(t),A.icon(t,100));
}
