/* Rohling Kundenkonto: Seite „Mein Konto“. Anmelden, Konto anlegen, eigene Anfragen, Angaben, Passwort, Konto löschen. */
(function(){
'use strict';
const K=window.RohKonto,S=window.CncStatus,id=x=>document.getElementById(x);if(!K||!id('k-form'))return;
const T=(s,v)=>window.RohLang?RohLang.t(s,v):String(s).replace(/\{(\w+)\}/g,(m,k)=>v&&v[k]!==undefined?v[k]:m);
const here=()=>location.origin+location.pathname;
const say=(el,text,ok)=>{el.textContent=text?T(text):'';el.dataset.error=text&&!ok?'true':''};
let mode='in';
function setMode(m){mode=m;const up=m==='up',reset=m==='reset';
 id('k-tab-in').setAttribute('aria-selected',String(m==='in'));id('k-tab-up').setAttribute('aria-selected',String(up));
 id('k-name-row').hidden=!up;id('k-consent-row').hidden=!up;id('k-pw-row').hidden=reset;
 id('k-pw').autocomplete=up?'new-password':'current-password';
 id('k-go').textContent=T(up?'Konto anlegen':reset?'Link schicken':'Anmelden');
 id('k-forgot').textContent=T(reset?'Zurück zum Anmelden':'Passwort vergessen?');id('k-forgot').hidden=up;
 say(id('k-result'),'')}
id('k-tab-in').addEventListener('click',()=>setMode('in'));id('k-tab-up').addEventListener('click',()=>setMode('up'));
id('k-forgot').addEventListener('click',()=>setMode(mode==='reset'?'in':'reset'));
const mailOk=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
id('k-form').addEventListener('submit',async e=>{e.preventDefault();const out=id('k-result'),btn=id('k-go'),mail=id('k-mail').value.trim(),pw=id('k-pw').value;
 if(!mailOk(mail)){say(out,'Bitte eine gültige E-Mail-Adresse eintragen.');id('k-mail').focus();return}
 if(mode==='up'){if(!id('k-name').value.trim()){say(out,'Bitte deinen Namen eintragen.');id('k-name').focus();return}if(pw.length<10){say(out,'Das Passwort braucht mindestens 10 Zeichen.');id('k-pw').focus();return}if(!id('k-consent').checked){say(out,'Bitte den Datenschutzhinweis bestätigen.');return}}
 else if(mode==='in'&&!pw){say(out,'Bitte dein Passwort eintragen.');id('k-pw').focus();return}
 btn.disabled=true;say(out,'Einen Moment …',true);
 try{
  if(mode==='in'){await K.signIn(mail,pw);id('k-pw').value='';show()}
  else if(mode==='up'){const r=await K.signUp(mail,pw,{name:id('k-name').value.trim()},here());if(r.session){show()}else{setMode('in');id('k-mail').value=mail;say(out,'Fast geschafft: Wir haben dir eine E-Mail geschickt. Klick auf den Link darin, dann bist du angemeldet.',true)}}
  else{await K.recover(mail,here());say(out,'Wenn es ein Konto mit dieser Adresse gibt, kommt gleich eine E-Mail mit einem Link zum neuen Passwort.',true)}
 }catch(err){say(out,err.message)}
 btn.disabled=false});
const STAGE_SHORT={geprueft:'Geprüft',angebot:'Angebot',fertigung:'Fertigung',versandbereit:'Versandbereit',abgeschlossen:'Fertig'};
const SERVICE={print:'3D-Druck',cnc:'CNC-Zerspanung',cad:'CAD-Konstruktion'};
async function list(){const box=id('k-list');
 try{const rows=await K.rpc('my_inquiries');box.replaceChildren();
  if(!rows||!rows.length){const p=document.createElement('p');p.className='k-muted';p.textContent=T('Noch keine Anfragen. Neue Anfragen erscheinen hier automatisch, wenn du angemeldet bist.');box.append(p);return}
  for(const r of rows){const card=document.createElement('article');card.className='k-item';const top=document.createElement('div');top.className='k-item-top';
   const h=document.createElement('h4');h.textContent=r.part||r.reference;const tag=document.createElement('span');tag.className='k-tag'+(r.status==='abgelehnt'&&!r.stage?' off':r.stage==='abgeschlossen'?' done':'');tag.textContent=T(r.stage?STAGE_SHORT[r.stage]||r.stage:r.status==='abgelehnt'?'Abgelehnt':r.status==='uebernommen'?'In Bearbeitung':'Eingegangen');top.append(h,tag);
   const meta=document.createElement('p');meta.className='k-muted';meta.textContent=[r.reference,T(SERVICE[r.service]||r.service),T('{n} Stück',{n:r.quantity})].join(' · ');
   card.append(top,meta);if(S&&S.view)card.append(S.view({status:r.status,stage:r.stage,note:r.note,created_at:r.created_at}));box.append(card)}
 }catch(err){box.replaceChildren();const p=document.createElement('p');p.className='result';p.dataset.error='true';p.textContent=/Bitte neu anmelden/.test(err.message)?T('Bitte neu anmelden.'):T('Deine Anfragen konnten gerade nicht geladen werden. Bitte später noch einmal.');box.append(p);if(/Bitte neu anmelden/.test(err.message)){await K.signOut();show()}}}
function fillProfile(){const p=K.profile();id('k-hello-name').textContent=T(p.name?'Hallo {name}':'Hallo',{name:p.name});id('k-hello-mail').textContent=p.email;id('kp-name').value=p.name;id('kp-company').value=p.company;id('kp-phone').value=p.phone;id('kp-type').value=p.customer_type==='business'?'business':'private'}
function show(){const s=K.session();id('k-out').hidden=!!s;id('k-in').hidden=!s;id('k-newpw').hidden=true;if(s){fillProfile();list()}}
id('k-logout').addEventListener('click',async()=>{await K.signOut();setMode('in');show()});
id('k-profile').addEventListener('submit',async e=>{e.preventDefault();const out=id('kp-result');say(out,'Einen Moment …',true);
 try{await K.update({data:{name:id('kp-name').value.trim(),company:id('kp-company').value.trim(),phone:id('kp-phone').value.trim(),customer_type:id('kp-type').value}});fillProfile();say(out,'Gespeichert. Das Anfrageformular nutzt ab jetzt diese Angaben.',true)}catch(err){say(out,err.message)}});
id('k-pwchange').addEventListener('submit',async e=>{e.preventDefault();const out=id('kc-result'),pw=id('kc-pw').value;if(pw.length<10){say(out,'Das Passwort braucht mindestens 10 Zeichen.');return}
 try{await K.update({password:pw});id('kc-pw').value='';say(out,'Passwort geändert.',true)}catch(err){say(out,err.message)}});
id('k-delete').addEventListener('click',async()=>{const out=id('kd-result');if(!confirm(T('Konto wirklich löschen? Das lässt sich nicht rückgängig machen.')))return;
 try{await K.rpc('delete_my_account');await K.signOut();show();say(id('k-result'),'Dein Konto ist gelöscht.',true)}catch(err){say(out,err.message)}});
id('k-newpw').addEventListener('submit',async e=>{e.preventDefault();const out=id('k-np-result'),a=id('k-np1').value;if(a.length<10){say(out,'Das Passwort braucht mindestens 10 Zeichen.');return}if(a!==id('k-np2').value){say(out,'Die beiden Passwörter sind nicht gleich.');return}
 try{await K.update({password:a});say(out,'Passwort gespeichert.',true);setTimeout(show,900)}catch(err){say(out,err.message)}});
// Link aus der E-Mail
(async()=>{const link=K.fromLink(location.hash);if(link)history.replaceState(null,'',location.pathname+location.search);
 if(link&&link.type==='error'){show();say(id('k-result'),'Der Link ist abgelaufen oder wurde schon benutzt. Bitte neu anfordern.');return}
 if(link){try{await K.refreshUser()}catch(e){}}
 if(link&&link.type==='recovery'){id('k-out').hidden=true;id('k-in').hidden=true;id('k-newpw').hidden=false;id('k-np1').focus();return}
 show();if(link)say(id('k-in-msg'),'E-Mail bestätigt. Willkommen!',true);
 if(K.session())K.refreshUser().then(fillProfile).catch(()=>{})})();
setMode('in');
})();
