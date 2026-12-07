const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'..','kunden-demo'),css=fs.readFileSync(path.join(dir,'motion.css'),'utf8');
// Bewegte Regeln stehen ausschließlich in der Abfrage für erlaubte Bewegung.
const code=css.replace(/\/\*[\s\S]*?\*\//g,'');
const optIn='@view-transition{navigation:auto}';
const optOut='@media (prefers-reduced-motion:reduce){@view-transition{navigation:none}}';
assert.ok(code.trimStart().startsWith(optIn));
assert.ok(code.includes(optOut));
const motion=code.replace(optIn,'').replace(optOut,'').trim();
assert.ok(motion.startsWith('@media (prefers-reduced-motion:no-preference){'));
let depth=0,top=0;for(const c of motion){if(c==='{'){if(depth===0)top++;depth++}if(c==='}')depth--;assert.ok(depth>=0)}
assert.equal(depth,0);assert.equal(top,1);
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
assert.match(css,/@view-transition\s*\{\s*navigation:auto/);
assert.match(css,/::view-transition-old\(root\)\{[^}]*opacity:1/,'alte Seite bleibt unter der neuen');
assert.match(css,/html:not\(\.rh-native\) main[^}]*rh-page-in/,'Einblenden ohne native Überblendung');
assert.match(js,/pagereveal/,'kein doppeltes Einblenden beim nativen Übergang');
assert.ok(!/preventDefault|location\.href|rh-overlay|rh-cover|overflow:hidden/.test(js+' '+css),'Navigation und Scrollen bleiben nativ');
assert.ok(!/pointermove|rh-ring|perspective\(/.test(js),'keine Mauseffekte mehr');
console.log('PASS: ruhige Bewegung (Skript sicher, Würfel ohne Vorhang, Erscheinen beim Scrollen).')}
