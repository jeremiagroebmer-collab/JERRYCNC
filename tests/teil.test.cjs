// „Teil anfragen“ der Kundenseite: Reiter nach Zweck, Sofortpreis aus der STL, Übergabe an die Anfrage, Einbindung in alle Seiten.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'..','kunden-demo');
const P=require('../kunden-demo/sofortpreis.js'),Q=require('../kunden-demo/teil.js');
// Reiter: drei mit Sofortpreis, CNC und Kreativ gehen direkt als Nachricht an uns
assert.deepEqual(Object.keys(Q.TYPES),['prototyp','kleinserie','ersatzteil','cnc','kreativ']);
assert.deepEqual(Object.entries(Q.TYPES).filter(([,t])=>t.price).map(([k])=>k),['prototyp','kleinserie','ersatzteil']);
for(const t of Object.values(Q.TYPES).filter(t=>!t.price))assert.ok(t.links.length&&t.links.every(([,h])=>/^anfrage\.html\?/.test(h)),t.label);
for(const t of Object.values(Q.TYPES).filter(t=>t.price))assert.ok(t.mats.every(m=>m.toLowerCase() in P.PREIS.materials),t.label+': Material ohne Preis');
// Eingaben werden begrenzt
assert.deepEqual(Q.normalize('kleinserie',{}),{type:'kleinserie',qty:25,material:'PETG',color:'schwarz'});
assert.deepEqual(Q.normalize('ersatzteil',{qty:'99999',material:'Titan',color:'pink'}),{type:'ersatzteil',qty:1000,material:'PETG',color:'schwarz'});
assert.equal(Q.normalize('gibtsnicht',{}).type,'prototyp');assert.equal(Q.normalize('prototyp',{qty:'0'}).qty,1);
assert.equal(Q.fileBase('C:\\Teile\\halter_v3.STL'),'halter v3');assert.equal(Q.fileBase('<b>.stl'),'b');
// Preis und Übergabe: 20-mm-Würfel, 10 Stück PETG rot
const m={volumeMm3:8000,size:[20,20,20]};
const q=Q.quote('kleinserie',{qty:10,material:'PETG',color:'rot'},m,'wuerfel.stl',P),e=P.estimate(m,10,'PETG');
assert.equal(q.e.min,e.min);assert.equal(q.e.max,e.max);assert.equal(q.title,'Kleinserie: wuerfel');
assert.match(q.info,/Datei: wuerfel\.stl/);assert.match(q.info,/Material: PETG, Farbe: Rot/);assert.match(q.info,/Stückzahl: 10/);assert.match(q.info,/ca\. \d+ g je Teil/);assert.match(q.info,/Richtpreis laut Sofortpreis/);
const u=new URL(q.url,'https://x/kunden-demo/');
assert.ok(u.pathname.endsWith('anfrage.html'));assert.equal(u.searchParams.get('leistung'),'print');assert.equal(u.searchParams.get('art'),'kleinserie');
// Teilname, Geometrie und Farbe bleiben im lokalen Fragment. Die Anfrage berechnet den Richtpreis erneut.
assert.deepEqual([...u.searchParams.keys()],['leistung','art']);
const draft=P.readDraft(u.hash);assert.equal(draft.title,q.title);assert.equal(draft.est.quantity,10);
assert.equal(draft.est.material,'PETG');assert.equal(draft.color,'rot');assert.deepEqual(draft.m,m);
assert.equal(draft.est.totalGrams,36);assert.equal(draft.est.unitMin,2);assert.equal(draft.est.unitMax,3.90);
assert.deepEqual(Q.tiers(m,17,'PETG',P).map(x=>x.quantity),[1,10,17,25,100]);
assert.deepEqual(Q.tiers(m,10,'PETG',P).map(x=>x.quantity),[1,10,25,100]);
for(const qty of ['',0,1.3,1001,'falsch'])assert.throws(()=>Q.quote('prototyp',{qty},m,'Teil.stl',P),/Stückzahl/);
assert.equal(P.readDraft('#druck=abc'),null);
assert.throws(()=>Q.quote('prototyp',{}, {size:[301,10,10],volumeMm3:1200},'Teil.stl',P),/300 mm/);
const line=P.printLine(m,10,'PETG','rot');
assert.equal(P.readLine(line+'\nText',10,'PETG').description,'Text');
for(const [l,n,mat] of [[line,11,'PETG'],[line,10,'PLA'],[line.replace('20–39','0–1'),10,'PETG'],[line.replace('8000 mm³','100000 mm³'),10,'PETG']])assert.equal(P.readLine(l,n,mat),null);
assert.equal(new URL(Q.quote('ersatzteil',{},m,'griff.stl',P).url,'https://x/').searchParams.get('art'),'einzelteil');
assert.throws(()=>Q.quote('cnc',{},m,'x.stl',P),/keinen Sofortpreis/);
// Mehr Stück kostet mehr, das einzelne weniger
const one=Q.quote('prototyp',{qty:1},m,'a.stl',P),many=Q.quote('prototyp',{qty:50},m,'a.stl',P);assert.ok(many.e.max>one.e.max&&many.e.max/50<one.e.max);
// Materialmenge: die Gramm-Angabe wird in der Betriebszentrale in kg oder g vorbelegt
const appSrc=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8'),gq=appSrc.slice(appSrc.indexOf('function gramsQty'),appSrc.indexOf('function quoteDraft'));
const gramsQty=new Function(gq+';return gramsQty')();
assert.equal(gramsQty({qty:20,notes:'Kundenseite: Geschätztes Material: ca. 2 g je Teil'},{unit:'kg'}),0.04);
assert.equal(gramsQty({qty:3,notes:'Materiale stimato: circa 12 g per pezzo'},{unit:'g'}),36);
assert.equal(gramsQty({qty:2,notes:'(PLA, 4,1 cm³, ca. 5 g je Teil).'},{unit:'Stück'}),null);
assert.equal(gramsQty({qty:2,notes:'ohne Schätzung'},{unit:'kg'}),null);
assert.equal(gramsQty({qty:10,notes:q.info},{unit:'g'}),e.grams*10);
assert.ok(/:gramsQty\(o,m\)\}/.test(appSrc)&&/service==='print'&&\(o\.quoteMaterialQty===undefined/.test(appSrc),'in Angebot und Übernahme eingebunden');
// Materiallager: Rohling kennt dieselben Druckmaterialien, die „Teil anfragen“ anbietet, und meldet fehlende
const offer=JSON.parse((appSrc.match(/const customerOfferMaterials=(\[[^\]]*\]);/)||[])[1].replace(/'/g,'"'));
assert.deepEqual([...offer].sort(),[...new Set(Object.values(Q.TYPES).filter(t=>t.price).flatMap(t=>t.mats))].sort(),'Liste in app.js = Materialien der Kundenseite');
const Stock=require('../inventory-model.js'),guessSrc=appSrc.slice(appSrc.indexOf('function inquiryMatGuess'),appSrc.indexOf('function inquiryDone'));
const missSrc=appSrc.slice(appSrc.indexOf('function missingOfferMaterials'),appSrc.indexOf('function offerMaterialCard'));
const missing=new Function('CncStock','customerOfferMaterials',guessSrc+missSrc+';return missingOfferMaterials')(Stock,offer);
assert.deepEqual(missing([]),offer);
assert.deepEqual(missing([{title:'PLA schwarz 1,75 mm',materialCategory:'printing'},{title:'PETG',materialCategory:'printing'},{title:'ABS-Like Resin',materialCategory:'printing'},{title:'ASA',materialCategory:'metal'}]),['ASA','ABS','TPU'],'Wortgenau, nur Druckmaterial zählt');
assert.deepEqual(missing(offer.map(t=>({title:t+' weiß',materialCategory:'printing'}))),[]);
assert.ok(/if\(b\.dataset\.offerAdd\)\{const added=addOfferMaterials\(\);if\(added\.length\)\{save\(\);render\(\)/.test(appSrc),'Knopf legt an und speichert');
// Die Anfrage-Seite übernimmt die Angaben (begrenzt) und zeigt den Hinweis
const demo=fs.readFileSync(path.join(dir,'demo.js'),'utf8');
assert.ok(/params\.get\('teil'\)/.test(demo)&&/clip\(fromKit,120\)/.test(demo)&&/clip\(params\.get\('info'\),1900\)/.test(demo)&&/q>=1&&q<=1000/.test(demo)&&demo.includes("T('AUS DEM SOFORTPREIS')"),'Übernahme in demo.js');
// Seite: strenge CSP, nichts inline, fünf Reiter, Datei, Farben, Vorschau
const html=fs.readFileSync(path.join(dir,'teil.html'),'utf8');
assert.match(html,/script-src 'self'; style-src 'self'/);assert.ok(!/<script(?![^>]*src)[^>]*>|style="/.test(html),'nichts inline');
for(const n of Object.keys(Q.TYPES))assert.ok(html.includes('data-typ="'+n+'"'),n);
for(const id of ['tq-file','tq-material','tq-qty','tq-colors','tq-canvas','tq-go','tq-direct-ui'])assert.ok(html.includes('id="'+id+'"'),id);
assert.ok(html.includes('teil.js?v=')&&html.includes('sofortpreis.js?v=')&&html.includes('teil.css?v='));
// Der alte Baukasten ist weg, jede Seite verlinkt die neue in der Fußzeile
assert.ok(!fs.existsSync(path.join(dir,'baukasten.html'))&&!fs.existsSync(path.join(dir,'baukasten.js')));
for(const fn of fs.readdirSync(dir).filter(x=>x.endsWith('.html'))){const s=fs.readFileSync(path.join(dir,fn),'utf8');assert.ok(s.includes('<a href="teil.html">Teil anfragen</a>'),fn+': Fußzeile');assert.ok(!/baukasten/i.test(s),fn+': alter Baukasten')}
console.log('PASS: Teil anfragen (Reiter, Sofortpreis, Übergabe).');
