/* Rohling Stammdaten: Firmendaten einmal pflegen, überall nutzen. Passwortschutz (PBKDF2) für das Bearbeiten. Reine Funktionen, ohne Oberfläche. */
(function(root){
'use strict';
const PROFILE_ID='cncos-document-profile',LOCK_ID='cncos-masterdata-lock',ITER=150000;
const list=v=>Array.isArray(v)?v:[];
// Gruppen für Anzeige und Formular: [Titel, [[Feld, Beschriftung, Typ, Hinweis]]]
const groups=[
 ['Firma',[['appName','Name der App / Website','text',''],['company','Firmenname','text',''],['managers','Geschäftsführung (eine Person pro Zeile)','area','']]],
 ['Erreichbarkeit',[['contact','Adresse (steht auf Belegen)','area','Straße, PLZ Ort'],['phone','Telefon','text',''],['email','E-Mail','text',''],['website','Website','text','']]],
 ['Steuern und Bank',[['taxId','Partita IVA (Umsatzsteuer-Nummer)','text',''],['iban','IBAN','text',''],['bank','Bank (optional)','text','']]],
 ['Zahlung und Steuersätze',[['payDays','Zahlungsziel (Tage)','number',''],['vatStd','Normaler Umsatzsteuersatz in %','number','Italien 22'],['skontoPct','Skonto in % (0 = keins)','number',''],['skontoDays','Skonto gilt (Tage)','number',''],['lateRate','Verzugszins in % pro Jahr','number','ändert sich halbjährlich']]],
 ['Texte',[['generalNote','Allgemeine Hinweise für alle Blätter','area','']]]
];
const fieldNames=groups.flatMap(g=>g[1].map(f=>f[0]));
const extra=['vatMode','vatBasis','smallBiz'];
function profile(db){const row=list(db.settings).find(x=>x.id===PROFILE_ID);const p={...(row&&row.documentProfile)};if(!String(p.company||'').trim()||p.company==='Eigene Firma noch nicht eingetragen')p.company='Rohling';if(!String(p.appName||'').trim())p.appName='Rohling';p.appName=String(p.appName||'').replace(/^\s*CNC[ -]?OS\b/i,'Rohling');return p}
function normalize(values){
 const out={};for(const k of [...fieldNames,...extra])if(values[k]!==undefined&&values[k]!==null)out[k]=String(values[k]).trim();
 if(!out.appName)throw Error('App-Name ausfüllen.');if(!out.company)throw Error('Firmenname ausfüllen.');
 if(out.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email))throw Error('Die E-Mail-Adresse sieht nicht richtig aus.');
 for(const [k,lo,hi] of [['payDays',0,365],['vatStd',0,30],['skontoPct',0,20],['skontoDays',1,90],['lateRate',0,30]]){if(out[k]===undefined||out[k]==='')continue;const n=Number(String(out[k]).replace(',','.'));if(!Number.isFinite(n)||n<lo||n>hi)throw Error('Wert außerhalb des erlaubten Bereichs: '+k+' ('+lo+' bis '+hi+').')}
 return out;
}
// Speichert in dasselbe Profil, das Belege, Kalkulationsblatt und alle PDFs schon lesen. Bereits vorhandene fremde Felder bleiben erhalten.
function save(db,values){
 const p=normalize({...profile(db),...values});
 db.settings=list(db.settings);let row=db.settings.find(x=>x.id===PROFILE_ID);
 if(!row){row={id:PROFILE_ID,number:'DOC-PROFILE',title:'Briefkopf der PDF-Unterlagen'};db.settings.push(row)}
 row.documentProfile={...row.documentProfile,...p};row.value=p.appName;return row.documentProfile;
}
function missing(db){const p=profile(db),m=[];if(!String(p.company||'').trim())m.push('Firmenname');if(!String(p.contact||'').trim())m.push('Adresse');if(!String(p.taxId||'').trim())m.push('Partita IVA');if(!String(p.iban||'').trim())m.push('IBAN');if(!String(p.email||'').trim())m.push('E-Mail');if(!String(p.phone||'').trim())m.push('Telefon');return m}
// Passwort
const validPassword=pw=>typeof pw==='string'&&pw.length>=8;
const hex=buf=>[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
const unhex=h=>new Uint8Array((h.match(/../g)||[]).map(x=>parseInt(x,16)));
async function derive(pw,saltHex,iter){
 const c=root.crypto&&root.crypto.subtle;if(!c)throw Error('Der Passwortschutz braucht eine sichere Verbindung (https).');
 const key=await c.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);
 return hex(await c.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:unhex(saltHex),iterations:iter},key,256));
}
async function makeLock(pw){
 if(!validPassword(pw))throw Error('Das Passwort braucht mindestens 8 Zeichen.');
 const salt=hex(root.crypto.getRandomValues(new Uint8Array(16)));
 return {salt,iter:ITER,hash:await derive(pw,salt,ITER),at:new Date().toISOString()};
}
function lockInfo(db){const r=list(db.settings).find(x=>x.id===LOCK_ID);return r&&r.lock&&r.lock.hash?r.lock:null}
async function check(db,pw){const l=lockInfo(db);if(!l)return true;if(typeof pw!=='string'||!pw)return false;const h=await derive(pw,l.salt,l.iter||ITER);let d=h.length^l.hash.length;for(let i=0;i<h.length&&i<l.hash.length;i++)d|=h.charCodeAt(i)^l.hash.charCodeAt(i);return d===0}
function setLock(db,lock){db.settings=list(db.settings);let r=db.settings.find(x=>x.id===LOCK_ID);if(!r){r={id:LOCK_ID,number:'DOC-LOCK',title:'Passwortschutz der Stammdaten'};db.settings.push(r)}r.lock=lock;return r}
// Nur der Admin darf das Passwort setzen oder ändern. Wer eingeloggt ist und nicht Admin ist, darf es nicht. Ohne Anmeldung (ein Gerät) ist das Festlegen erlaubt.
const canManageLock=role=>!role||role==='admin';
// Interne Einträge nicht in der allgemeinen Einstellungsliste zeigen
const hidden=x=>!!x&&(x.id===LOCK_ID||x.id===PROFILE_ID);
const api={groups,fieldNames,profile,normalize,save,missing,validPassword,makeLock,lockInfo,check,setLock,canManageLock,hidden,PROFILE_ID,LOCK_ID};
if(typeof module!=='undefined')module.exports=api;
root.CncStamm=api;
})(typeof window!=='undefined'?window:globalThis);
