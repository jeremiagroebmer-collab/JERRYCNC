const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'..','kunden-demo'),css=fs.readFileSync(path.join(dir,'motion.css'),'utf8');
// Klammern ausgeglichen, alles liegt in einer einzigen Bewegungs-Abfrage
const code=css.replace(/\/\*[\s\S]*?\*\//g,'');let depth=0,min=0;for(const c of code){if(c==='{')depth++;if(c==='}'){depth--;min=Math.min(min,depth)}}
assert.equal(depth,0);assert.equal(min,0);
assert.equal((code.match(/@media \(prefers-reduced-motion:no-preference\)/g)||[]).length,1);
assert.ok(code.trimStart().startsWith('@media (prefers-reduced-motion:no-preference){'));assert.ok(code.trimEnd().endsWith('}'));
// Außerhalb der einen Abfrage steht nichts (nach dem ersten Block beginnt kein weiterer)
let d=0,top=0;for(const c of code){if(c==='{'){if(d===0)top++;d++}if(c==='}')d--}assert.equal(top,1);
// Kein Skript nötig und keine unendlichen Animationen
assert.ok(!/infinite/.test(css),'keine Dauerschleifen');
// Auf jeder Seite eingebunden
for(const f of fs.readdirSync(dir).filter(x=>x.endsWith('.html')))assert.ok(fs.readFileSync(path.join(dir,f),'utf8').includes('motion.css'),f);
console.log('PASS: Bewegung (nur bei erlaubter Bewegung, ausgeglichen, auf allen Seiten, ohne Dauerschleife).');
{const js=fs.readFileSync(path.join(dir,'motion.js'),'utf8');
assert.ok(js.includes('prefers-reduced-motion: reduce')&&js.indexOf('prefers-reduced-motion')<js.indexOf('classList.add'),'Bewegung reduzieren beendet das Skript zuerst');
assert.ok(!/innerHTML|cssText|setAttribute\(\s*['"]style|eval\(|new Function|document\.write/.test(js),'passt zur Sicherheitsregel der Seiten (style-src self)');
for(const f of fs.readdirSync(dir).filter(x=>x.endsWith('.html'))){const h=fs.readFileSync(path.join(dir,f),'utf8');assert.ok(h.includes('motion.js'),f);assert.ok(!/<script>/.test(h)&&!/\sstyle="/.test(h),f+' ohne Inline-Skript/Stil')}
assert.ok(!fs.readFileSync(path.join(dir,'index.html'),'utf8').includes('marquee'));
assert.ok(/\.rh-cube polygon/.test(css)&&/\.rh-arrived/.test(css));
assert.ok(!/preventDefault|location\.href|rh-overlay|rh-cover|overflow:hidden/.test(js+' '+css),'Navigation und Scrollen bleiben nativ');
assert.ok(!/pointermove|rh-ring|perspective\(/.test(js),'keine Mauseffekte mehr');
console.log('PASS: ruhige Bewegung (Skript sicher, Würfel ohne Vorhang, Erscheinen beim Scrollen).')}
