/* Rohling Anfrage-Status: fragt mit Nummer und E-Mail den Stand ab. Es kommen nur Stand und kurze Notiz zurück. */
(function(root){
'use strict';
const STAGES={geprueft:'Geprüft. Wir arbeiten an deinem Angebot.',angebot:'Dein Angebot ist unterwegs oder liegt bei dir.',fertigung:'Dein Auftrag ist in Fertigung.',versandbereit:'Bereit zur Abholung oder zum Versand.',abgeschlossen:'Abgeschlossen. Danke für deinen Auftrag.'};
function label(r){if(!r)return null;if(r.stage&&STAGES[r.stage])return STAGES[r.stage];if(r.status==='abgelehnt')return 'Leider können wir diese Anfrage nicht umsetzen. Wir melden uns bei dir.';if(r.status==='uebernommen')return 'Wir bearbeiten deine Anfrage.';return 'Deine Anfrage ist bei uns eingegangen. Wir prüfen sie und melden uns.'}
const cleanRef=v=>String(v||'').trim().toUpperCase();
const api={STAGES,label,cleanRef};
if(typeof module!=='undefined')module.exports=api;
root.CncStatus=api;
if(typeof document==='undefined')return;
const URL_='https://hhtarwvodqiszfmlrtiu.supabase.co/rest/v1/rpc/inquiry_status',KEY='sb_publishable_v7kFAJdFTvh2n7SiSEcRUQ_FxslVP87';
const f=document.getElementById('status-form');if(!f)return;
const out=document.getElementById('st-result'),btn=document.getElementById('st-go');
f.addEventListener('submit',async e=>{e.preventDefault();out.dataset.error='';out.textContent='Wird abgefragt …';btn.disabled=true;
 try{const r=await fetch(URL_,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({p_ref:cleanRef(document.getElementById('st-ref').value),p_email:document.getElementById('st-mail').value.trim()})});
  if(!r.ok)throw Error('http');const rows=await r.json(),row=Array.isArray(rows)?rows[0]:null;
  if(!row){out.dataset.error='true';out.textContent='Dazu haben wir nichts gefunden. Bitte prüfe Nummer und E-Mail-Adresse.'}
  else out.textContent=label(row)+(row.note?' '+row.note:'')}
 catch(err){out.dataset.error='true';out.textContent='Abfrage hat nicht geklappt. Bitte versuche es später noch einmal.'}
 btn.disabled=false});
})(typeof window!=='undefined'?window:globalThis);
