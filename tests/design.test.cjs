// Rohling-Design „Werkstück“: eigene Schicht, eigene Schriften, Graphit + Signalorange, Fase statt Rundung.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const idx=fs.readFileSync(path.join(root,'index.html'),'utf8'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const css=fs.readFileSync(path.join(root,'rohling-design.css'),'utf8');
// Schicht wird als letzte geladen und offline vorgehalten
const links=[...idx.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m=>m[1]);
assert.match(links[links.length-1],/^rohling-design\.css\?v=\d+$/,'Design-Schicht kommt zuletzt');
const ver=links[links.length-1];assert.ok(sw.includes("'"+ver+"'"),'Service Worker hält '+ver+' vor');
// Schriften liegen selbst im Projekt (Datenschutz, keine fremden Server) mit Lizenz
for(const f of['archivo.woff2','plex-mono-400.woff2','plex-mono-500.woff2','plex-mono-600.woff2','OFL-Archivo.txt','OFL-IBM-Plex-Mono.txt'])assert.ok(fs.existsSync(path.join(root,'kunden-demo/fonts',f)),f);
for(const m of css.matchAll(/url\(([^)]+)\)/g))if(!/^#|^data:/.test(m[1]))assert.ok(fs.existsSync(path.join(root,m[1].replace(/["']/g,''))),'Datei fehlt: '+m[1]);
assert.ok(!/fonts\.googleapis|fonts\.gstatic|@import/.test(css),'keine fremden Schriftserver');
assert.ok(idx.includes('href="kunden-demo/fonts/archivo.woff2" as="font"'),'Hauptschrift wird vorgeladen');
// Kein weicher KI-Look in der Schicht: keine Verläufe außer dem Zeichenraster, keine weichen Schatten, keine Rundungen
const grads=css.match(/(?:radial|linear)-gradient\((?:[^()]|\([^()]*\))*\)/g)||[];
for(const g of grads)assert.ok(/^linear-gradient\((?:#ffffff0b 1px,transparent 1px|90deg,#ffffff0b 1px,transparent 1px|var\(--accent\),var\(--accent\)|225deg,var\(--line-strong\) 0 calc\(var\(--fase\) \* \.7071\),transparent 0)\)$/.test(g),'unerwarteter Verlauf: '+g);
assert.ok(!/box-shadow:\s*0 \d+px \d+px/.test(css),'keine weichen Schlagschatten');
assert.ok(!/border-radius:\s*(?!0)[1-9]/.test(css),'keine Rundungen in der Design-Schicht');
assert.match(css,/clip-path:polygon\(0 0,calc\(100% - var\(--fase\)\) 0,100% var\(--fase\)/,'Hauptknopf mit Fase');
// Farben: Kontrast nach WCAG für Text auf Fläche
const tok=(block,name)=>{const m=block.match(new RegExp('--'+name+':(#[0-9a-f]{6})','i'));assert.ok(m,name);return m[1]};
const light=css.slice(css.indexOf(':root{'),css.indexOf('}',css.indexOf(':root{')));
const dark=css.slice(css.indexOf(':root[data-theme=dark]{'),css.indexOf('}',css.indexOf(':root[data-theme=dark]{')));
const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const ratio=(a,b)=>{const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)};
for(const [name,b] of [['hell',light],['dunkel',dark]]){
  assert.ok(ratio(tok(b,'ink'),tok(b,'surface'))>=12,name+': Text auf Fläche');
  assert.ok(ratio(tok(b,'muted'),tok(b,'bg'))>=4.5,name+': Nebentext auf Hintergrund');
  assert.ok(ratio(tok(b,'on-accent'),tok(b,'accent'))>=4.5,name+': Schrift auf Signalorange');
  assert.ok(ratio(tok(b,'accent-ink'),tok(b,'surface'))>=4.5,name+': orangefarbener Text auf Fläche');
}
assert.equal(tok(light,'accent').toLowerCase(),'#f26a21','Signalorange als Markenfarbe');
// Altes Smaragd ist aus den Stilen verschwunden (Statusgrün bleibt erlaubt)
for(const f of['app.css','responsive-polish.css']){const s=fs.readFileSync(path.join(root,f),'utf8');for(const old of['#1d5a47','#126b62','#0d2620','#9af0c6','#d7f694','#a8ecc9'])assert.ok(!s.toLowerCase().includes(old),f+' enthält noch '+old)}
// App-Farbe im Browser und Manifest passt
assert.ok(idx.includes('<meta name="theme-color" content="#17191b">'));
const man=JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'));assert.equal(man.theme_color,'#17191b');
// Logo: Block mit Fase und Signalecke, Wortmarke als Pfad (keine Schrift nötig)
const logo=fs.readFileSync(path.join(root,'logo.svg'),'utf8');assert.match(logo,/points="6,6 40,6 58,24 58,58 6,58"/);assert.match(logo,/#f26a21/);
const wm=fs.readFileSync(path.join(root,'wortmarke.svg'),'utf8');assert.ok(/<path d="M/.test(wm)&&!/<text/.test(wm),'Wortmarke als Umriss');
console.log('PASS: Rohling-Design (eigene Schicht, Schriften, Fase, Kontrast hell/dunkel, kein Smaragd, Logo).');
