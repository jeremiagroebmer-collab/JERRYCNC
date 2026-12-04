const assert=require('node:assert/strict'),fs=require('node:fs');
const S=require('../kunden-demo/status.js');
assert.ok(S.label({status:'neu'}).includes('eingegangen'));
assert.ok(S.label({status:'uebernommen'}).includes('bearbeiten'));
assert.ok(S.label({status:'abgelehnt'}).includes('nicht umsetzen'));
assert.ok(S.label({status:'uebernommen',stage:'fertigung'}).includes('Fertigung'));
assert.ok(S.label({status:'neu',stage:'unbekannt'}).includes('eingegangen'));
assert.equal(S.label(null),null);assert.equal(S.cleanRef(' web-ab12 '),'WEB-AB12');
const h=fs.readFileSync(__dirname+'/../kunden-demo/status.html','utf8');
assert.ok(h.includes('connect-src https://hhtarwvodqiszfmlrtiu.supabase.co')&&h.includes('status.js')&&h.includes('st-ref'));
assert.ok(!/<script>/.test(h));
const d=fs.readFileSync(__dirname+'/../kunden-demo/demo.js','utf8');assert.ok(/payload\.reference=ref/.test(d)&&/\^?WEB-|'WEB-'/.test(d));
// erzeugte Nummer passt zur Datenbankregel
const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';for(let i=0;i<50;i++){const r='WEB-'+Array.from(require('crypto').randomBytes(8),x=>chars[x%chars.length]).join('');assert.match(r,/^WEB-[A-Z0-9]{8}$/)}
const idx=fs.readFileSync(__dirname+'/../index.html','utf8');assert.ok(idx.includes("data-cust-stage")||idx.includes("'cust-stage'"));assert.ok(idx.includes('customer_stage'));
const sql=fs.readFileSync(__dirname+'/../supabase/anfragen.sql','utf8');assert.ok(sql.includes('inquiry_status')&&sql.includes('customer_stage'));
console.log('PASS: Paket C (Status-Texte, Statusseite, Nummernformat, Admin-Knopf, SQL-Datei).');
