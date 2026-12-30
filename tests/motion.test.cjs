const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'..','kunden-demo');
const css=fs.readFileSync(path.join(dir,'motion.css'),'utf8'),js=fs.readFileSync(path.join(dir,'motion.js'),'utf8');
const code=css.replace(/\/\*[\s\S]*?\*\//g,'');
let depth=0;for(const c of code){if(c==='{')depth++;if(c==='}')depth--;assert.ok(depth>=0)}
assert.equal(depth,0);
const media=code.indexOf('@media (prefers-reduced-motion:no-preference)');
assert.ok(media>=0&&code.indexOf('@keyframes')>media);
assert.ok(!/infinite|@view-transition/.test(css));
assert.match(css,/\.rh-stage\{display:none\}/,'Bewegung aus: keine Bühne');
assert.match(css,/\.rh-stage\{position:fixed;inset:0;z-index:100;pointer-events:none/);
assert.match(css,/100%\{clip-path:inset\(0 0 100%\);visibility:hidden/);
assert.match(js,/if\(pending\)\{pending=url.href;return\}/,'schneller zweiter Klick ersetzt erstes Ziel');
assert.match(js,/pageshow/);
assert.match(css,/rh-reveal 930ms/);
assert.match(css,/0%,64%\{clip-path:inset\(0\)/,'fertiger Würfel bleibt sichtbar');
assert.match(js,/requestAnimationFrame\(/,'Animation beginnt an einem sichtbaren Frame');
assert.match(js,/url\.searchParams\.set\('auftritt',release\)/,'Unterseiten verwenden die aktuelle Version');
assert.ok(!/innerHTML|cssText|setAttribute\(\s*['"]style|eval\(|new Function|document\.write/.test(js),'kompatibel mit der Content Security Policy');
const pages=fs.readdirSync(dir).filter(x=>x.endsWith('.html'));
for(const page of pages)assert.ok(js.includes("'"+page+"'"),page+' gehört zur animierten Navigation');
const logo=fs.readFileSync(path.join(dir,'logo.svg'),'utf8').match(/<polygon[^>]+>/g);
for(const page of pages){
  const html=fs.readFileSync(path.join(dir,page),'utf8');
  assert.match(html,/motion\.css\?v=\d+/);
  assert.match(html,/motion\.js\?v=\d+/);
  const mark=html.match(/<div class="rh-stage rh-enter" aria-hidden="true">.*?<\/div><\/div>/)?.[0];
  assert.ok(mark,page+' hat die Bühne bereits vor dem ersten Skript');
  assert.deepEqual(mark.match(/<polygon[^>]+>/g),logo,page+' nutzt das offizielle Logo');
  assert.ok(!/<script>|\sstyle="/.test(html),page+' ohne Inline-Skript/Stil');
}
console.log('PASS: reproduzierbarer Auftritt auf allen Kundenseiten, keine Klicksperre, reduzierte Bewegung.');
