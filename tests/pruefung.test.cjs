// Code-Prüfung Dezember 2026: beschädigter Speicher, Tagessicherung, Cloud-Abgleich, Offline-Cache.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const R=p=>path.join(__dirname,'..',p);
const html=require('./quelle.cjs')();
const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const element=()=>({innerHTML:'',textContent:'',style:{},append(){},insertAdjacentHTML(){},querySelectorAll(){return []}});
function boot(storage,{quota=false}={}){
 const alerts=[],timers=[];
 const sandbox={CncPack:require(R('speicher.js')),CncWorkflow:require(R('workflow.js')),CncDisciplines:require(R('disciplines.js')),CncGuide:require(R('app-guide.js')),CncStock:require(R('inventory-model.js')),CncTooling:require(R('tooling.js')),CncIcons:require(R('icons.js')),console,Date,Intl,URL,Blob,structuredClone,crypto:require('node:crypto').webcrypto,setTimeout:f=>{timers.push(f);return timers.length},clearTimeout(){},alert:m=>alerts.push(m),confirm(){return true},
  localStorage:{getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>{if(quota&&k==='cncos_corrupt_backup')throw Error('QuotaExceededError');storage.set(k,String(v))},removeItem:k=>storage.delete(k)},
  document:{getElementById:element,addEventListener(){}},window:{addEventListener(){}},location:{hash:'',href:'https://example.com/'}};
 vm.createContext(sandbox);
 vm.runInContext(source.slice(0,source.indexOf('// Workspace enhancements share'))+'globalThis.t={save,saveReplacing,getDB(){return db},setDB(d){db=d}};})();',sandbox);
 return {t:sandbox.t,alerts,timers};
}
const broken='{"orders":[{"id":"echt-1","number":"A-1"}';
const goodPoint='{"at":"2026-12-01T10:00:00Z","data":{"orders":[{"id":"echt-1"}]}}';
// 1a Kopie nicht möglich: nichts überschreiben, Wiederherstellungspunkt bleibt gültig
{
 const st=new Map([['cncos_demo_cleanup_v1','1'],['cncos_v03',broken],['cncos_restore_point',goodPoint]]);
 const {t,alerts,timers}=boot(st,{quota:true});
 timers.forEach(f=>f());assert.equal(alerts.length,1);assert.match(alerts[0],/gesperrt/);
 t.getDB().customers.push({id:'k',title:'X'});
 assert.throws(()=>t.save(),/gesperrt/);
 assert.equal(st.get('cncos_v03'),broken,'beschädigter Originalstand darf nicht überschrieben werden');
 assert.equal(st.get('cncos_restore_point'),goodPoint,'gültiger Wiederherstellungspunkt muss bleiben');
 // Import/Wiederherstellung hebt die Sperre auf
 const d=t.getDB();d.orders=[{id:'neu'}];t.saveReplacing();
 assert.match(st.get('cncos_v03'),/"neu"/);
 t.getDB().customers.push({id:'k2',title:'Y'});t.save();
 assert.match(st.get('cncos_v03'),/"k2"/);
}
// 1b Kopie gelungen: Arbeiten möglich, aber kein kaputter Wiederherstellungspunkt
{
 const st=new Map([['cncos_demo_cleanup_v1','1'],['cncos_v03',broken],['cncos_restore_point',goodPoint]]);
 const {t}=boot(st);
 assert.equal(st.get('cncos_corrupt_backup'),broken);
 t.getDB().customers.push({id:'k',title:'X'});t.save();
 assert.equal(st.get('cncos_restore_point'),goodPoint);
}
// 2 Tagessicherung großer (komprimierter) Stände lässt sich lesen
assert.match(html,/validateBackup\(JSON\.parse\(CncPack\.unpack\(r\.payload\)\)\)/);
// 3 Cloud: Änderung während des Hochladens bleibt zum Abgleich vorgemerkt
assert.match(html,/syncDirty=false;const snapshot=JSON\.parse/);
assert.doesNotMatch(html,/setRev\(data\);syncDirty=false;/);
// 4 Offline-Cache enthält genau die Skriptversionen, die index.html lädt
const sw=fs.readFileSync(R('sw.js'),'utf8'),core=new Set(sw.match(/const CORE=\[(.*?)\]/)[1].match(/'[^']*'/g).map(x=>x.slice(1,-1)));
const page=fs.readFileSync(R('index.html'),'utf8');
const local=[...page.matchAll(/(?:src|href)="((?!https?:)[^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)].map(m=>m[1]);
for(const u of local)assert.ok(core.has(u),'fehlt im Offline-Cache: '+u);
for(const u of ['app.js?v=54','app.css?v=29'])assert.ok(local.includes(u),'index.html lädt '+u);
// 5 Keine Skripte von fremden Servern: alles liegt unter vendor/
assert.doesNotMatch(page,/<script[^>]+src="https?:/,'kein Skript von einem CDN');
for(const f of ['vendor/supabase-js-2.120.0.js','vendor/qrcodejs-1.0.0.min.js','vendor/supabase-js-LICENSE.txt','vendor/qrcodejs-LICENSE.txt'])assert.ok(fs.existsSync(R(f)),f);
assert.match(fs.readFileSync(R('vendor/supabase-js-2.120.0.js'),'utf8').slice(0,40),/^var supabase=/);
// 6 Hintergrund-Abgleich überschreibt keine ungespeicherten Eingaben
assert.equal((html.match(/pageEdited\(\)\)return;/g)||[]).length,2);
// 7 Speicher voll: Demo-Daten machen Platz für echte Daten
{
 const sb={CncPack:require(R('speicher.js')),CncWorkflow:require(R('workflow.js')),CncDisciplines:require(R('disciplines.js')),CncGuide:require(R('app-guide.js')),CncStock:require(R('inventory-model.js')),CncTooling:require(R('tooling.js')),CncIcons:require(R('icons.js')),console,Date,Intl,URL,Blob,structuredClone,crypto:require('node:crypto').webcrypto,setTimeout(){},clearTimeout(){},alert(){},confirm(){return true},
  document:{getElementById:element,addEventListener(){}},window:{addEventListener(){}},location:{hash:'',href:'https://example.com/'}};
 const store=Object.assign(Object.create(null),{cncos_demo_cleanup_v1:'1',cncos_v03:'{"orders":[]}','demo:cncos_v03':'x'.repeat(10),'demo:cncos_demo_seeded':'1'});Object.defineProperties(store,{getItem:{value:k=>k in store?store[k]:null},setItem:{value:(k,v)=>{if(k==='cncos_v03'&&('demo:cncos_v03' in store))throw Error('QuotaExceededError');store[k]=String(v)}},removeItem:{value:k=>{delete store[k]}}});
 sb.localStorage=store;vm.createContext(sb);
 vm.runInContext(source.slice(0,source.indexOf('// Workspace enhancements share'))+'globalThis.t={save,getDB(){return db}};})();',sb);
 sb.t.getDB().customers.push({id:'k',title:'Echt'});sb.t.save();
 assert.match(store.cncos_v03,/"Echt"/);assert.ok(!('demo:cncos_v03' in store),'Demo-Daten wurden entfernt');
}
// 8 Sicherungsdatei trägt den App-Namen
assert.ok(html.includes("a.download='Rohling_Sicherung_'")&&!html.includes('CNC_OS_'));
console.log('PASS: beschädigter Speicher, Tagessicherung, Cloud-Abgleich, Offline-Cache, eigene Bibliotheken, Eingabeschutz, Demo-Speicher.');
