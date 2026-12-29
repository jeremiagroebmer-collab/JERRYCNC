// Push-Mitteilungen: Service Worker zeigt die Mitteilung an und öffnet beim Antippen den richtigen Bereich.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const R=p=>path.join(__dirname,'..',p);
const L={};const shown=[];let opened=null,posted=null,focused=false;const waits=[];
const scope='https://example.org/JERRYCNC/';
const clientsList=[];
const self={registration:{scope,showNotification:(t,o)=>{shown.push({t,...o});return Promise.resolve()}},
 clients:{matchAll:async()=>clientsList,openWindow:async u=>{opened=u}},addEventListener:(n,f)=>{L[n]=f},skipWaiting(){}};
vm.runInNewContext(fs.readFileSync(R('sw.js'),'utf8'),{self,caches:{},fetch(){},URL,console});
const ev=data=>({data:data===undefined?null:{json:()=>JSON.parse(data),text:()=>data},waitUntil:p=>waits.push(p)});
(async()=>{
 L.push(ev(JSON.stringify({title:'Chef · Betriebs-Chat',body:'Material ist da',tag:'chat-team',go:'chat'})));
 L.push(ev('kein json'));L.push(ev());
 await Promise.all(waits);
 assert.equal(shown[0].t,'Chef · Betriebs-Chat');assert.equal(shown[0].body,'Material ist da');assert.equal(shown[0].tag,'chat-team');assert.equal(shown[0].data.go,'chat');assert.equal(shown[0].renotify,true);
 assert.equal(shown[1].t,'Rohling');assert.equal(shown[1].body,'kein json');
 assert.equal(shown[2].t,'Rohling');assert.equal(shown[2].body,'');
 // Antippen ohne offenes Fenster: Rohling direkt im Chat öffnen
 let closed=false;const click=go=>({notification:{data:{go},close(){closed=true}},waitUntil:p=>waits.push(p)});
 L.notificationclick(click('chat'));await Promise.all(waits);
 assert.ok(closed);assert.equal(opened,scope+'index.html?go=chat');
 // Offenes Fenster: dorthin wechseln statt ein zweites zu öffnen
 opened=null;clientsList.push({url:scope+'index.html',postMessage:m=>{posted=m},focus:async()=>{focused=true}});
 L.notificationclick(click('orders'));await Promise.all(waits);
 assert.equal(opened,null);assert.ok(focused);assert.equal(JSON.stringify(posted),JSON.stringify({type:'go',go:'orders'}));
 // App: Schalter und Direkt-Link vorhanden, nur bekannte Bereiche
 const app=fs.readFileSync(R('app.js'),'utf8');
 assert.match(app,/function pushButton\(\)/);assert.match(app,/\['chat','orders','roles','team','messages'(,'vorhaben')?(,'todo')?(,'planrechner')?\]\.includes\(g\)/);
 // Ein Schalter in den Einstellungen für alles, Glocken-Hinweise gehen mit
 assert.match(app,/function pushSettingsCard\(\)/);assert.match(app,/current==='me'\?settingsPage\(\)/);assert.match(app,/if\(teamOnline\(\)\)out\+=pushSettingsCard\(\)/);assert.doesNotMatch(app,/k==='admin'\?pushSettingsCard/);assert.match(app,/kind:'hint'/);
 const fn=fs.readFileSync(R('supabase/functions/push/index.ts'),'utf8');assert.match(fn,/kind === 'hint'/);assert.match(fn,/hintrate:/);
 // Datenbank: Geräte-Tabelle nicht direkt lesbar, nur über Funktionen
 const sql=fs.readFileSync(R('supabase/push.sql'),'utf8');
 assert.match(sql,/revoke all on public\.push_subscriptions, public\.push_config, public\.push_log from anon, authenticated/);
 assert.match(sql,/exception when others then null/);assert.match(sql,/j:=to_jsonb\(new\)/);assert.doesNotMatch(sql,/new\.user_id::text/);
 console.log('push ok');
})().catch(e=>{console.error(e);process.exit(1)});
