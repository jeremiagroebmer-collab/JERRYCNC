// Anfrage-Seite: neue Bedienelemente greifen auf die bestehende Formularlogik zurück, ohne sie zu ersetzen.
const assert=require('assert'),fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'..','kunden-demo'),read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const html=read('anfrage.html'),js=read('anfrage.js'),css=read('anfrage.css');
assert.match(html,/anfrage\.css\?v=\d+/);assert.match(html,/anfrage\.js\?v=\d+/);
assert.ok(html.indexOf('anfrage.css')>html.indexOf('premium.css'),'Anfrage-Stil nach der Premium-Ebene');
// Leistungskarten spiegeln genau die Optionen der Auswahlliste
const opts=[...html.matchAll(/<select id="service"[\s\S]*?<\/select>/g)][0][0].match(/value="([^"]*)"/g);
const picks=html.match(/name="service-pick" value="([^"]*)"/g).map(x=>x.replace('name="service-pick" ',''));
assert.deepEqual(picks,opts,'jede Leistung hat genau eine Karte');
assert.match(js,/dispatchEvent\(new Event\('change'/,'Karte löst die vorhandene Logik in demo.js aus');
// CSP: keine Inline-Stile, nur textContent
assert.doesNotMatch(html,/style="/);assert.doesNotMatch(js,/innerHTML|\.style\.[a-z]+\s*=/,'keine HTML-Strings und keine direkten Stilzuweisungen');
assert.match(js,/textContent/);
// Barrierefreiheit: Zähler beschreibt das Textfeld, Dekoration ist ausgeblendet, Bewegung nur auf Wunsch
assert.match(html,/aria-describedby="description-count"/);
assert.match(html,/class="pm-summary" aria-hidden="true"/);
assert.match(css,/:has\(input:focus-visible\)/,'sichtbarer Fokus auf Karten und Umschalter');
assert.match(css,/@keyframes[\s\S]*\}\s*\}/);assert.ok(css.indexOf('@keyframes')>css.indexOf('prefers-reduced-motion:no-preference'),'Animationen nur ohne reduzierte Bewegung');
for(const id of ['kind','quantity','cname','cemail','description','consent','result','demo-inbox','stl-field','open-instant-price'])assert.match(html,new RegExp('id="'+id+'"'),id);
console.log('PASS: Anfrage-Seite (Leistungskarten synchron, CSP-sicher, barrierearm).');
