/* Rohling Kundenkonto: Anmelden, Registrieren, Passwort und eigene Anfragen über Supabase.
   Ein Konto ist freiwillig. Anfragen ohne Konto funktionieren genauso. Die Sitzung liegt nur in diesem Browser. */
(function(root){
'use strict';
const BASE='https://hhtarwvodqiszfmlrtiu.supabase.co',KEY='sb_publishable_v7kFAJdFTvh2n7SiSEcRUQ_FxslVP87',STORE='rohling_kunde_session';
const store={get(){try{return JSON.parse(root.localStorage.getItem(STORE)||'null')}catch(e){return null}},set(s){try{if(s)root.localStorage.setItem(STORE,JSON.stringify(s));else root.localStorage.removeItem(STORE)}catch(e){}}};
const now=()=>Math.floor(Date.now()/1000);
function keep(d){if(!d||!d.access_token)return null;const s={access_token:d.access_token,refresh_token:d.refresh_token||'',expires_at:d.expires_at||now()+(Number(d.expires_in)||3600),user:d.user||null};store.set(s);return s}
// Fehlermeldungen von Supabase in verständliche Sätze. Unbekanntes bleibt allgemein.
function message(code,text){const m=String(code||'')+' '+String(text||'');
 if(/invalid_credentials|Invalid login credentials/i.test(m))return 'E-Mail oder Passwort stimmt nicht.';
 if(/email_not_confirmed|Email not confirmed/i.test(m))return 'Bitte zuerst den Link in der Bestätigungs-E-Mail anklicken.';
 if(/user_already_exists|already registered/i.test(m))return 'Für diese E-Mail gibt es schon ein Konto. Bitte anmelden.';
 if(/signup_disabled|Signups not allowed/i.test(m))return 'Konten sind gerade noch nicht freigeschaltet. Anfragen ohne Konto gehen weiterhin.';
 if(/weak_password|Password should/i.test(m))return 'Das Passwort ist zu schwach. Bitte mindestens 10 Zeichen.';
 if(/rate_limit|over_email_send_rate_limit|too many/i.test(m))return 'Zu viele Versuche. Bitte etwas später noch einmal.';
 if(/same_password/i.test(m))return 'Das neue Passwort muss sich vom alten unterscheiden.';
 if(/session|jwt|expired|not_authenticated/i.test(m))return 'Bitte neu anmelden.';
 return 'Das hat nicht geklappt. Bitte später noch einmal versuchen.'}
async function call(path,{method='POST',body,token}={}){
 const r=await root.fetch(BASE+path,{method,headers:{apikey:KEY,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 let d=null;try{d=await r.json()}catch(e){}
 if(!r.ok){const err=new Error(message(d&&(d.error_code||d.code||d.error),d&&(d.msg||d.message||d.error_description)));err.status=r.status;err.raw=d;throw err}
 return d}
async function token(){const s=store.get();if(!s)return null;if(s.expires_at-60>now())return s.access_token;if(!s.refresh_token){store.set(null);return null}
 try{const d=await call('/auth/v1/token?grant_type=refresh_token',{body:{refresh_token:s.refresh_token}});return keep(d).access_token}catch(e){if(e.status>=400&&e.status<500)store.set(null);return null}}
const api={
 base:BASE,key:KEY,message,
 session:()=>store.get(),
 user:()=>{const s=store.get();return s&&s.user||null},
 profile(){const u=api.user(),m=(u&&u.user_metadata)||{};return {email:u?u.email:'',name:m.name||'',company:m.company||'',phone:m.phone||'',customer_type:m.customer_type||'private'}},
 token,
 async signUp(email,password,meta,redirect){const d=await call('/auth/v1/signup'+(redirect?'?redirect_to='+encodeURIComponent(redirect):''),{body:{email,password,data:{...meta,kind:'kunde'}}});
  // Mit E-Mail-Bestätigung kommt keine Sitzung zurück. Supabase meldet eine schon benutzte Adresse dann ohne Fehler (leere identities).
  if(d&&d.access_token){keep(d);return {session:true}}return {session:false,existing:!!(d&&Array.isArray(d.identities)&&!d.identities.length)}},
 async signIn(email,password){return keep(await call('/auth/v1/token?grant_type=password',{body:{email,password}}))},
 async signOut(){const t=await token();store.set(null);if(t)try{await call('/auth/v1/logout',{token:t})}catch(e){}},
 async recover(email,redirect){await call('/auth/v1/recover'+(redirect?'?redirect_to='+encodeURIComponent(redirect):''),{body:{email}})},
 async update(body){const t=await token();if(!t)throw new Error('Bitte neu anmelden.');const u=await call('/auth/v1/user',{method:'PUT',body,token:t});const s=store.get();if(s){s.user=u;store.set(s)}return u},
 async refreshUser(){const t=await token();if(!t)return null;const u=await call('/auth/v1/user',{method:'GET',token:t});const s=store.get();if(s){s.user=u;store.set(s)}return u},
 async rpc(fn,args){const t=await token();if(!t)throw new Error('Bitte neu anmelden.');return call('/rest/v1/rpc/'+fn,{body:args||{},token:t})},
 // Link aus der E-Mail (Bestätigung oder neues Passwort): Sitzung übernehmen. Gibt die Art zurück.
 fromLink(hash){const h=new URLSearchParams(String(hash||'').replace(/^#/,''));if(h.get('error_description'))return {type:'error',text:h.get('error_description')};const at=h.get('access_token');if(!at)return null;
  keep({access_token:at,refresh_token:h.get('refresh_token'),expires_at:Number(h.get('expires_at'))||undefined,expires_in:h.get('expires_in')});return {type:h.get('type')||'signup'}}
};
if(typeof module!=='undefined')module.exports=api;
root.RohKonto=api;
})(typeof window!=='undefined'?window:globalThis);
