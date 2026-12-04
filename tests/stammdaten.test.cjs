const assert=require('node:assert/strict'),S=require('../stammdaten.js'),B=require('../belege.js'),{jsPDF}=require('../vendor/jspdf-4.2.1.min.js'),fonts=require('../vendor/pdf-fonts.js');
(async()=>{
const db={settings:[],orders:[{id:'o1',number:'A-1',title:'T',qty:2,price:10}],customers:[]};
// Speichern wirkt auf Belege
assert.deepEqual(S.missing(db),['Adresse','Partita IVA','IBAN','E-Mail','Telefon']);assert.equal(S.profile(db).company,'Rohling');assert.equal(S.profile(db).appName,'Rohling');assert.equal(B.profile(db).company,'Rohling');
S.save(db,{appName:'CNC OS',company:'Muster GmbH',contact:'Weg 1\n39049 Sterzing',phone:'+39 000',email:'info@muster.example',taxId:'IT123',iban:'IT00X',managers:'Jeremia Gröbmer\nTobias Plattner',payDays:'14'});
assert.deepEqual(S.missing(db),[]);assert.equal(B.profile(db).company,'Muster GmbH');assert.equal(B.profile(db).payDays,14);
const m=B.model(db,'angebot','o1',{today:'2026-12-04'});assert.equal(m.profile.phone,'+39 000');
const {pdf}=B.render(m,{jsPDF,fonts});assert.ok(Buffer.from(pdf.output('arraybuffer')).length>2000);
// Fremde Felder bleiben, Pflichtfelder und Bereiche werden geprüft
S.save(db,{company:'Neu GmbH'});assert.equal(S.profile(db).iban,'IT00X');assert.equal(S.profile(db).company,'Neu GmbH');
assert.throws(()=>S.save(db,{company:''}),/Firmenname/);assert.throws(()=>S.save(db,{email:'kein-mail'}),/E-Mail/);assert.throws(()=>S.save(db,{payDays:'999'}),/Bereich/);
// Passwort
assert.equal(S.lockInfo(db),null);assert.equal(await S.check(db,'irgendwas'),true,'ohne Sperre offen');
await assert.rejects(S.makeLock('kurz'),/8 Zeichen/);
const lock=await S.makeLock('geheim-1234');assert.ok(!JSON.stringify(lock).includes('geheim'));S.setLock(db,lock);
assert.ok(S.lockInfo(db));assert.equal(await S.check(db,'geheim-1234'),true);assert.equal(await S.check(db,'falsch'),false);assert.equal(await S.check(db,''),false);
const lock2=await S.makeLock('geheim-1234');assert.notEqual(lock.hash,lock2.hash,'Salz verschieden');
S.setLock(db,lock2);assert.equal(db.settings.filter(x=>x.id===S.LOCK_ID).length,1,'nur ein Sperr-Eintrag');
// Wer darf das Passwort ändern
assert.equal(S.canManageLock(null),true);assert.equal(S.canManageLock('admin'),true);assert.equal(S.canManageLock('geschaeftsfuehrer'),false);
// interne Einträge nicht in der allgemeinen Liste
assert.ok(db.settings.filter(S.hidden).length===2);
console.log('PASS: Stammdaten (Speichern wirkt auf Belege, Prüfungen, Passwort, Rollen).');
})().catch(e=>{console.error(e);process.exit(1)});
