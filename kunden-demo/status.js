/* Rohling Anfrage-Status: fragt mit Nummer und E-Mail den Stand ab. Es kommen nur Stand und kurze Notiz zurück. */
(function(root){
'use strict';
const STAGES={geprueft:'Geprüft. Wir arbeiten an deinem Angebot.',angebot:'Dein Angebot ist unterwegs oder liegt bei dir.',fertigung:'Dein Auftrag ist in Fertigung.',versandbereit:'Bereit zur Abholung oder zum Versand.',abgeschlossen:'Abgeschlossen. Danke für deinen Auftrag.'};
function label(r){if(!r)return null;if(r.stage&&STAGES[r.stage])return STAGES[r.stage];if(r.status==='abgelehnt')return 'Leider können wir diese Anfrage nicht umsetzen. Wir melden uns bei dir.';if(r.status==='uebernommen')return 'Wir bearbeiten deine Anfrage.';return 'Deine Anfrage ist bei uns eingegangen. Wir prüfen sie und melden uns.'}
const cleanRef=v=>String(v||'').trim().toUpperCase();
// Fortschritt in fünf Schritten. -1 heißt: abgelehnt, keine Schritte zeigen.
const STEPS=[['eingang','Eingegangen'],['geprueft','Geprüft'],['angebot','Angebot'],['fertigung','Fertigung'],['versandbereit','Versandbereit'],['abgeschlossen','Fertig']];
function step(r){if(!r||r.status==='abgelehnt'&&!r.stage)return -1;const i=STEPS.findIndex(s=>s[0]===r.stage);return i<0?(r.status==='uebernommen'?1:0):i}
// Baut die Kundenansicht (Satz, Schritte, Notiz). Auch die Demo auf der Anfrageseite nutzt sie.
function view(row){const box=document.createElement('div');box.className='st-view';const p=document.createElement('p');p.className='st-label';p.textContent=label(row);box.append(p);
 const at=step(row);if(at>=0){const ol=document.createElement('ol');ol.className='st-steps';ol.setAttribute('aria-label','Fortschritt');STEPS.forEach((s,i)=>{const li=document.createElement('li');li.textContent=s[1];const end=at===STEPS.length-1;li.className=i<at||end?'done':i===at?'now':'';if(i===at)li.setAttribute('aria-current','step');ol.append(li)});box.append(ol)}
 if(row.note){const n=document.createElement('p');n.className='st-note';n.textContent='Nachricht von uns: '+row.note;box.append(n)}
 if(row.created_at){const d=document.createElement('p');d.className='st-date';d.textContent='Eingegangen am '+new Date(row.created_at).toLocaleDateString((root.RohLang&&root.RohLang.loc)||'de-DE');box.append(d)}
 return box}
const api={STAGES,STEPS,label,step,cleanRef,view};
if(typeof module!=='undefined')module.exports=api;
root.CncStatus=api;
if(typeof document==='undefined')return;
const URL_='https://hhtarwvodqiszfmlrtiu.supabase.co/rest/v1/rpc/inquiry_status',KEY='sb_publishable_v7kFAJdFTvh2n7SiSEcRUQ_FxslVP87';
const f=document.getElementById('status-form');if(!f)return;
const out=document.getElementById('st-result'),btn=document.getElementById('st-go');
try{const q=new URLSearchParams(location.search).get('ref');if(q&&/^[A-Za-z0-9-]{4,20}$/.test(q)){document.getElementById('st-ref').value=cleanRef(q);document.getElementById('st-mail').focus()}}catch(e){}
function show(row){out.replaceChildren(view(row))}
f.addEventListener('submit',async e=>{e.preventDefault();out.dataset.error='';out.textContent='Wird abgefragt …';btn.disabled=true;
 try{const r=await fetch(URL_,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({p_ref:cleanRef(document.getElementById('st-ref').value),p_email:document.getElementById('st-mail').value.trim()})});
  if(!r.ok)throw Error('http');const rows=await r.json(),row=Array.isArray(rows)?rows[0]:null;
  if(!row){out.dataset.error='true';out.textContent='Dazu haben wir nichts gefunden. Bitte prüfe Nummer und E-Mail-Adresse.'}
  else show(row)}
 catch(err){out.dataset.error='true';out.textContent='Abfrage hat nicht geklappt. Bitte versuche es später noch einmal.'}
 btn.disabled=false});
})(typeof window!=='undefined'?window:globalThis);
