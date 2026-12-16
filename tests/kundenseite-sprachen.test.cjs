// Kundenseite auf Deutsch, Englisch und Italienisch: jede Zeile vollständig, Vorlagen passen, kein Seitentext ohne Übersetzung.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'..','kunden-demo'),L=require('../kunden-demo/i18n.js');
assert.equal(L.lang,'de');
const keys=new Set(),tpls=[];
for(const row of L.words){
  assert.equal(row.length,3,'Zeile braucht DE, EN, IT: '+row[0]);
  row.forEach(s=>assert.ok(typeof s==='string'&&s.trim(),'leer: '+row[0]));
  const ph=s=>(s.match(/\{\w+\}/g)||[]).sort().join();
  assert.equal(ph(row[1]),ph(row[0]),'Platzhalter EN: '+row[0]);assert.equal(ph(row[2]),ph(row[0]),'Platzhalter IT: '+row[0]);
  assert.ok(!keys.has(row[0]),'doppelt: '+row[0]);keys.add(row[0].replace(/\s+/g,' ').trim());
  if(row[0].includes('{'))tpls.push(new RegExp('^'+row[0].replace(/[.*+?^$()|[\]\\]/g,'\\$&').replace(/\{\w+\}/g,'.+?')+'$'));
}
assert.equal(L.t('Noch {n} Angaben bis zum Absenden',{n:3}),'Noch 3 Angaben bis zum Absenden');
// Alle Seitentexte müssen in der Liste stehen (Namen, Maschinen, Zahlen ausgenommen).
const ok=/^(ROHLING|Rohling|JG|TP|Jeremia Gröbmer|Tobias Plattner|PETG|Bambu Lab P1S mit AMS|Snapmaker U1|Snapmaker A350T|Anycubic .*|Ultimaker 2|ToolDance X1|400 × 265 × 180 mm|1,5 kW|· .* ·|CC BY-SA 4\.0|WEB-ABCD1234|Für das Formular bitte JavaScript aktivieren\.|Druckdetail|[\d\s.,×→↓↗–-]*|.*\.(step|pdf)|example\.test)$/;
const dec=s=>s.replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"');
for(const f of fs.readdirSync(dir).filter(x=>x.endsWith('.html'))){
  const h=fs.readFileSync(path.join(dir,f),'utf8');
  assert.ok(/<meta name="viewport"[^>]*><script src="i18n\.js\?v=\d+"><\/script>/.test(h),f+': i18n.js muss zuerst im Kopf stehen');
  const body=h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>|<noscript[\s\S]*?<\/noscript>/g,' ');
  const texts=body.split(/<[^>]+>/).map(s=>dec(s).replace(/\s+/g,' ').trim()).filter(s=>/[A-Za-zÄÖÜäöü]/.test(s));
  const at=[...body.matchAll(/\s(?:placeholder|aria-label|title|alt)="([^"]+)"/g)].map(m=>dec(m[1]).trim());
  const tl=(h.match(/<title>([^<]*)<\/title>/)||[])[1];
  const miss=[...texts,...at,dec(tl||'')].filter(s=>s&&!keys.has(s)&&!ok.test(s)&&!tpls.some(r=>r.test(s)));
  assert.deepEqual([...new Set(miss)],[],f+': ohne Übersetzung');
}
// Texte, die die Skripte einsetzen
for(const f of ['status.js','print-material.js','konto.js','konto-client.js']){
  const s=fs.readFileSync(path.join(dir,f),'utf8');
  for(const m of s.matchAll(/'([A-ZÄÖÜ][^'{}]*[a-zäöüß.][^']*)'/g))if(/\s|^[A-ZÄÖÜ][a-zäöüß]+$/.test(m[1])&&!/^(Content-Type|application\/json|POST|GET|PUT|Bearer |use strict)/.test(m[1]))assert.ok(keys.has(m[1].trim())||[...keys].some(k=>k.includes('{')&&k.startsWith(m[1].trim())),f+': ohne Übersetzung: '+m[1]);
}
console.log('PASS: Kundenseite Sprachen DE/EN/IT.');
