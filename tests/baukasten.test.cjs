// Teile-Baukasten der Kundenseite: Volumen, Preis, Prüfungen, Übergabe an die Anfrage, Einbindung in alle Seiten.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'..','kunden-demo');
const P=require('../kunden-demo/sofortpreis.js'),B=require('../kunden-demo/baukasten.js');
// Jede Vorlage liefert mit Standardwerten einen Preis ab dem Mindestauftrag, ohne Fehler.
for(const k of Object.keys(B.TEMPLATES)){const q=B.quote(k,{},P);assert.deepEqual(q.errors,[],k);assert.ok(q.min>=P.PREIS.minJob&&q.max>q.min,k+' Preis');assert.ok(q.title.length<=120,k)}
// Distanzhülse: Volumen eines Rohrs, Wandstärke wird geprüft.
const h=B.quote('huelse',{outer:20,hole:'m8',length:50},P);
assert.equal(h.dims.d,9);assert.ok(Math.abs(B.TEMPLATES.huelse.volume(h.dims)-Math.PI/4*(400-81)*50)<1e-6);
assert.match(B.quote('huelse',{outer:6,hole:'m5'},P).errors.join(),/Wand ist zu dünn/);
// Grenzen: Werte werden begrenzt und gemeldet, Text wird bereinigt und gekürzt.
const f=B.quote('fuss',{outer:500,height:2},P);assert.equal(f.p.outer,80);assert.equal(f.p.height,5);assert.equal(f.errors.length,2);
const a=B.quote('anhaenger',{text:'<b>Sehr langer Vereinsname</b>',size:'zz'},P);assert.equal(a.p.text.length,14);assert.ok(!/[<>]/.test(a.p.text));assert.equal(a.p.size,'m');
assert.match(B.quote('anhaenger',{text:'  '},P).errors.join(),/Text eingeben/);
assert.match(B.quote('schild',{qty:9999},P).errors.join(),/mehr als 500/);
// Mehr Stück = mehr Preis, Stückpreis sinkt. Zwei Farben kosten mehr als eine.
const one=B.quote('anhaenger',{qty:1,color:'rot',color2:'rot'},P),many=B.quote('anhaenger',{qty:50,color:'rot',color2:'rot'},P),two=B.quote('anhaenger',{qty:50,color:'rot',color2:'weiss'},P);
assert.ok(many.max>one.max&&many.max/50<one.max);assert.equal(one.multi,false);assert.equal(two.multi,true);assert.ok(two.min>many.min);
// Material nur aus der Liste der Vorlage.
assert.equal(B.quote('fuss',{material:'Titan'},P).p.material,'TPU');assert.equal(B.quote('schild',{material:'ASA'},P).p.material,'ASA');
// Link zur Anfrage trägt alle Angaben.
const u=new URL(B.requestUrl(many),'https://x/kunden-demo/');
assert.equal(u.pathname.endsWith('anfrage.html'),true);assert.equal(u.searchParams.get('leistung'),'print');assert.equal(u.searchParams.get('menge'),'50');assert.equal(u.searchParams.get('art'),'kleinserie');
assert.equal(u.searchParams.get('baukasten'),many.title);assert.match(u.searchParams.get('info'),/Richtpreis laut Baukasten/);
// Die Anfrage-Seite übernimmt die Angaben (begrenzt) und zeigt den Hinweis.
const demo=fs.readFileSync(path.join(dir,'demo.js'),'utf8');
assert.ok(/params\.get\('baukasten'\)/.test(demo)&&/clip\(fromKit,120\)/.test(demo)&&/clip\(params\.get\('info'\),1900\)/.test(demo)&&/q>=1&&q<=1000/.test(demo),'Übernahme in demo.js');
// Seite: strenge CSP, keine Inline-Skripte oder -Stile, Rechte-Bestätigung, Link in jeder Fußzeile und auf Start/Leistungen.
const html=fs.readFileSync(path.join(dir,'baukasten.html'),'utf8');
assert.match(html,/script-src 'self'; style-src 'self'/);assert.ok(!/<script>(?!\s*<\/script>)|<script(?![^>]*src)[^>]*>|style="/.test(html),'nichts inline');
assert.ok(html.includes('id="bk-ok"')&&html.includes('baukasten.js?v=')&&html.includes('sofortpreis.js'));
for(const n of ['anhaenger','schild','huelse','fuss'])assert.ok(html.includes('data-tpl="'+n+'"'),n);
for(const fn of fs.readdirSync(dir).filter(x=>x.endsWith('.html')))assert.ok(fs.readFileSync(path.join(dir,fn),'utf8').includes('<a href="baukasten.html">Teile-Baukasten</a>'),fn+': Fußzeile');
assert.ok(fs.readFileSync(path.join(dir,'index.html'),'utf8').includes('class="frame bk-teaser"'));
assert.ok(fs.readFileSync(path.join(dir,'leistungen.html'),'utf8').includes('href="baukasten.html">Standardteile ohne Datei'));
// Materialmenge: Gramm je Teil aus dem Anfragetext wird in der Betriebszentrale in kg oder g vorbelegt.
assert.match(many.info,/Geschätztes Material: ca\. \d+ g je Teil/);
const appSrc=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8'),gq=appSrc.slice(appSrc.indexOf('function gramsQty'),appSrc.indexOf('function quoteDraft'));
const gramsQty=new Function(gq+';return gramsQty')();
assert.equal(gramsQty({qty:20,notes:'Kundenseite: Geschätztes Material: ca. 2 g je Teil'},{unit:'kg'}),0.04);
assert.equal(gramsQty({qty:3,notes:'Materiale stimato: circa 12 g per pezzo'},{unit:'g'}),36);
assert.equal(gramsQty({qty:2,notes:'(PLA, 4,1 cm³, ca. 5 g je Teil).'},{unit:'Stück'}),null);
assert.equal(gramsQty({qty:2,notes:'ohne Schätzung'},{unit:'kg'}),null);
assert.ok(/:gramsQty\(o,m\)\}/.test(appSrc)&&/service==='print'&&\(o\.quoteMaterialQty===undefined/.test(appSrc),'in Angebot und Übernahme eingebunden');
console.log('PASS: Teile-Baukasten.');
