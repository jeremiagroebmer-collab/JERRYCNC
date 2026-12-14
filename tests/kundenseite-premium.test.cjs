// Kundenseite, Premium-Ebene: auf allen Seiten eingebunden, sicher (CSP), ohne fremde Quellen, ruhig bei reduzierter Bewegung.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'..','kunden-demo'),read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const css=read('premium.css'),js=read('premium.js');
let depth=0;for(const c of css.replace(/\/\*[\s\S]*?\*\//g,'')){if(c==='{')depth++;if(c==='}')depth--;assert.ok(depth>=0)}
assert.equal(depth,0,'CSS-Klammern ausgeglichen');
for(const f of ['fonts/inter-tight.woff2','fonts/instrument-serif-italic.woff2','fonts/OFL-inter-tight.txt','fonts/OFL-instrument-serif.txt'])assert.ok(fs.existsSync(path.join(dir,f)),f);
assert.ok(!/https?:\/\//.test(css.replace(/http:\/\/www\.w3\.org\/2000\/svg/g,'')),'keine fremden Quellen im CSS');
// Bewegung nur, wenn gewünscht; Ausblenden nur über .pm-hide innerhalb dieses Blocks
const motion=css.indexOf('@media (prefers-reduced-motion:no-preference)');
assert.ok(motion>0&&css.indexOf('@keyframes')>motion&&css.indexOf('.pm-hide{')>motion,'Animationen und Ausblenden nur bei erlaubter Bewegung');
assert.match(js,/prefers-reduced-motion: reduce/);assert.match(js,/if\(calm\.matches\)return;/);
assert.ok(!/innerHTML|cssText|setAttribute\(\s*['"]style|eval\(|new Function|document\.write|fetch\(|XMLHttpRequest/.test(js),'CSP-kompatibel, keine Netzzugriffe');
assert.match(js,/getBoundingClientRect\(\)\.top>innerHeight/,'nur Inhalte unterhalb des ersten Bildschirms werden ausgeblendet');
assert.match(js,/focusin/,'Tastaturfokus zeigt ausgeblendete Inhalte sofort');
for(const page of fs.readdirSync(dir).filter(x=>x.endsWith('.html'))){
  const html=read(page);
  assert.match(html,/premium\.css\?v=\d+/,page);assert.match(html,/premium\.js\?v=\d+/,page);
  assert.match(html,/default-src 'none'; font-src 'self';/,page+': Schriften nur vom eigenen Server');
  assert.ok(html.indexOf('premium.css')>html.indexOf('pull-refresh.css'),page+': Premium-Ebene zuletzt');
}
// Startseite: Kennzahlen stehen auch ohne JavaScript im HTML und stimmen mit den Unterseiten überein
const idx=read('index.html'),mach=read('maschinen.html');
assert.match(idx,/data-count="8">8</);
const models=(mach.match(/<h[23]>[^<]*(Bambu|Ultimaker|Snapmaker|Anycubic)[^<]*<\/h[23]>/g)||[]).length;
assert.equal(models,8,'8 Druckermodelle auf der Maschinenseite');
assert.ok(read('ueber-uns.html').includes('Jeremia Gröbmer')&&read('ueber-uns.html').includes('Tobias Plattner'),'2 Ansprechpartner');
assert.match(idx,/<div class="pm-marquee" aria-hidden="true">/,'Laufband ist rein dekorativ');
console.log('PASS: Kundenseite Premium-Ebene (alle Seiten, CSP, Schriften lokal, reduzierte Bewegung, belegte Kennzahlen).');
