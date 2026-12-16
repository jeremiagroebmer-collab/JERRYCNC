// Kundenkonto auf der Kundenseite: Registrieren, Anmelden, Token erneuern, eigene Anfragen, Fehlermeldungen, Abmelden.
const assert=require('assert');
const mem={};globalThis.localStorage={getItem:k=>k in mem?mem[k]:null,setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}};
const calls=[];let users={'kunde@example.com':{pw:'geheim-12345',confirmed:true}};let nowShift=0;
globalThis.fetch=async(url,opt)=>{const u=new URL(url),body=opt.body?JSON.parse(opt.body):null,auth=opt.headers.Authorization||'';calls.push({path:u.pathname+u.search,method:opt.method,auth,apikey:opt.headers.apikey});
 const res=(status,d)=>({ok:status<300,status,json:async()=>d});
 if(u.pathname==='/auth/v1/signup'){if(users[body.email])return res(200,{id:'x',identities:[]});users[body.email]={pw:body.password,confirmed:false,meta:body.data};return res(200,{id:'u2',email:body.email,identities:[{}]})}
 if(u.pathname==='/auth/v1/token'&&u.searchParams.get('grant_type')==='password'){const x=users[body.email];if(!x||x.pw!==body.password)return res(400,{error_code:'invalid_credentials',msg:'Invalid login credentials'});if(!x.confirmed)return res(400,{error_code:'email_not_confirmed'});return res(200,{access_token:'A1',refresh_token:'R1',expires_in:3600,user:{id:'u1',email:body.email,user_metadata:{name:'Kim'}}})}
 if(u.pathname==='/auth/v1/token'){return body.refresh_token==='R1'?res(200,{access_token:'A2',refresh_token:'R2',expires_in:3600,user:{id:'u1',email:'kunde@example.com',user_metadata:{name:'Kim'}}}):res(400,{error_code:'refresh_token_not_found'})}
 if(u.pathname==='/rest/v1/rpc/my_inquiries'){return auth.startsWith('Bearer A')?res(200,[{reference:'WEB-ABCD2345',status:'neu'}]):res(401,{message:'JWT expired'})}
 if(u.pathname==='/auth/v1/user'&&opt.method==='PUT')return res(200,{id:'u1',email:'kunde@example.com',user_metadata:{name:body.data.name}});
 if(u.pathname==='/auth/v1/logout')return res(204,null);
 if(u.pathname==='/auth/v1/recover')return res(200,{});
 return res(404,{})};
const K=require('../kunden-demo/konto-client.js');
(async()=>{
 // Registrieren mit E-Mail-Bestätigung: keine Sitzung; doppelte Adresse wird erkannt
 let r=await K.signUp('neu@example.com','passwort-123',{name:'Neu'},'https://x.test/konto.html');assert.deepStrictEqual(r,{session:false,existing:false});
 assert.ok(calls.at(-1).path.includes('redirect_to=')&&users['neu@example.com'].meta.kind==='kunde','Konto ist als Kunde markiert');
 r=await K.signUp('kunde@example.com','x-1234567890',{});assert.strictEqual(r.existing,true);
 // Falsches Passwort, unbestätigte Adresse
 await assert.rejects(K.signIn('kunde@example.com','falsch'),/E-Mail oder Passwort stimmt nicht/);
 await assert.rejects(K.signIn('neu@example.com','passwort-123'),/Bestätigungs-E-Mail/);
 assert.strictEqual(K.session(),null);
 // Anmelden, eigene Anfragen
 await K.signIn('kunde@example.com','geheim-12345');assert.strictEqual(K.user().email,'kunde@example.com');assert.strictEqual(K.profile().name,'Kim');
 let rows=await K.rpc('my_inquiries');assert.strictEqual(rows[0].reference,'WEB-ABCD2345');assert.strictEqual(calls.at(-1).auth,'Bearer A1');assert.ok(calls.every(c=>c.apikey&&c.apikey.startsWith('sb_publishable_')),'nur öffentlicher Schlüssel');
 // Abgelaufen → wird mit Refresh-Token erneuert
 const s=K.session();s.expires_at=Math.floor(Date.now()/1000)-5;localStorage.setItem('rohling_kunde_session',JSON.stringify(s));
 await K.rpc('my_inquiries');assert.strictEqual(calls.at(-1).auth,'Bearer A2');
 // Profil
 await K.update({data:{name:'Kim Neu'}});assert.strictEqual(K.profile().name,'Kim Neu');
 // Abmelden
 await K.signOut();assert.strictEqual(K.session(),null);await assert.rejects(K.rpc('my_inquiries'),/neu anmelden/);
 // Link aus E-Mail
 const link=K.fromLink('#access_token=T9&refresh_token=R9&expires_in=3600&type=recovery');assert.strictEqual(link.type,'recovery');assert.strictEqual(K.session().access_token,'T9');
 assert.strictEqual(K.fromLink('#error_description=Email+link+is+invalid').type,'error');assert.strictEqual(K.fromLink(''),null);
 // Meldungen
 assert.match(K.message('signup_disabled'),/noch nicht freigeschaltet/);assert.match(K.message('irgendwas'),/nicht geklappt/);
 console.log('Kundenkonto: ok');
})().catch(e=>{console.error(e);process.exit(1)});
