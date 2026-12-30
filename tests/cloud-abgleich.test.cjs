// Zwei unabhängige Browser-Speicher und eine gemeinsame, rein lokale Cloud-Attrappe.
const vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');
const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','app.js'),'utf8');
const boot=src.slice(0,src.indexOf('// Workspace enhancements share'))+`
render=toast=goTo=()=>{};
notify=m=>globalThis.notice=m;
openAction=(title,html,go)=>{globalThis.choose=v=>go({ws:v})};
globalThis.ops={
 sign(user='u',org='team'){cloudClient=client;cloudUser={id:user};cloudOrg=org;cloudRole='admin';restoreRev(cloudUser,cloudOrg)},
 clear(){db.orders=[];save();flushSave()},
 add(id){db.orders.push({id,title:id,number:'CNC-'+id});save();flushSave()},
 ids(){return db.orders.map(o=>o.id).join(',')},
 rev(){return workspaceRevision},dirty(){return syncDirty},conflict(){return syncConflict},
 push:autoSyncPush,pull:autoSyncPull,compare:()=>workspaceReconcile(true),text:autoSyncText
};
})();`;
function cloud(){
 return {revision:1,payload:{orders:[]},writes:0,
  from(table){
   assert.equal(table,'workspace_snapshots');
   const state=this;
   return {select(fields){return {eq(){return {async maybeSingle(){
    if(fields.includes('payload'))await state.beforeRead?.();
    return {data:{revision:state.revision,payload:structuredClone(state.payload)}};
   }}}}}};
  },
  async rpc(name,{expected_revision,new_payload}){
   assert.equal(name,'save_workspace');
   await this.beforeWrite?.();
   if(this.offline)throw Error('offline');
   if(this.denied)return {error:{code:'42501',message:'permission denied'}};
   if(expected_revision!==this.revision)return {error:{message:'Versionskonflikt'}};
   this.payload=structuredClone(new_payload);this.writes++;
   return {data:++this.revision};
  }
 };
}
function device(client,storage=new Map([
 ['cncos_demo_cleanup_v1','1'],['cncos_v03','{"orders":[]}'],
 ['cncos_ws_rev',JSON.stringify({org:'team',user:'u',rev:1})]
])){
 const env={client,console,Date,Intl,URL,Blob,TextDecoder,atob,structuredClone,crypto:require('node:crypto').webcrypto,
  CncPack:require('../speicher.js'),CncWorkflow:require('../workflow.js'),CncGuide:require('../app-guide.js'),
  CncStock:require('../inventory-model.js'),CncTooling:require('../tooling.js'),CncIcons:require('../icons.js'),
  CncDisciplines:require('../disciplines.js'),CncAnfragen:require('../anfragen.js'),
  FormData:class{constructor(form){this.get=k=>form[k]}},
  setTimeout(){return 1},clearTimeout(){},alert(){},confirm(){return false},scrollTo(){},
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>{if(storage.full&&k==='cncos_v03')throw Error('Speicher voll');storage.set(k,String(v))},removeItem:k=>storage.delete(k)},
  document:{getElementById(){return {style:{},append(){},insertAdjacentHTML(){},querySelectorAll(){return []}}},addEventListener(){},querySelector(){return null},querySelectorAll(){return []}},
  window:{addEventListener(){}},location:{hash:'',href:'https://example.org/'}
 };
 vm.runInNewContext(boot,env);env.ops.sign();
 return {...env.ops,storage,choose:v=>env.choose(v),reload:()=>device(client,storage)};
}
test('Offline speichern, Neustart und Abholung ohne zweiten Upload',async()=>{
 const c=cloud(),a=device(c),b=device(c);
 c.offline=true;a.add('A');await a.push();assert.ok(a.dirty());assert.equal(c.writes,0);
 const next=a.reload();assert.equal(next.ids(),'A');assert.ok(next.dirty());
 c.offline=false;await next.push();assert.equal(next.rev(),2);assert.ok(!next.dirty());
 await b.pull();assert.equal(b.rev(),2);assert.equal(b.ids(),'A');assert.ok(!b.dirty());
 await b.reload().push();assert.equal(c.writes,1);
});
test('Konflikt bleibt nach Neustart bestehen, keine stille Auswahl',async()=>{
 const c=cloud(),a=device(c),b=device(c);
 a.add('A');b.add('B');await a.push();await b.push();
 assert.equal(b.conflict(),'revision');const next=b.reload();
 assert.match(next.text(),/Konflikt/);await next.pull();await next.push();
 assert.equal(next.ids(),'B');assert.equal(c.writes,1);
 await next.compare();assert.equal(next.ids(),'B');
 a.add('C');await a.push();await assert.rejects(next.choose('local'),/geändert/);
 await next.compare();await next.choose('cloud');assert.equal(next.ids(),'A,C');
 assert.equal(next.conflict(),false);assert.equal(next.dirty(),false);
 const old=JSON.parse(require('../speicher.js').unpack(next.storage.get('cncos_restore_point')));
 assert.equal(old.data.orders[0].id,'B');assert.equal(c.writes,2);
});
test('Lokale Eingaben während des Ladens oder Speicherns bleiben erhalten',async()=>{
 const c=cloud(),a=device(c),b=device(c);
 a.add('A');c.beforeWrite=()=>a.add('B');await a.push();delete c.beforeWrite;
 assert.equal(c.payload.orders.length,1);assert.equal(a.rev(),2);assert.ok(a.dirty());
 await a.reload().push();assert.equal(c.payload.orders.length,2);
 c.beforeRead=()=>b.add('C');await b.pull();delete c.beforeRead;
 assert.equal(b.ids(),'C');assert.equal(b.rev(),1);assert.ok(b.dirty());
 await b.push();await b.compare();await b.choose('local');
 assert.equal(c.payload.orders[0].id,'C');assert.equal(c.revision,4);assert.ok(!b.dirty());
});
test('Ausgeschalteter Abgleich, anderer Tab und Kontowechsel',async()=>{
 const c=cloud(),a=device(c);
 a.storage.set('cncos_autosync','0');a.add('A');await a.push();assert.equal(c.writes,0);assert.ok(a.reload().dirty());
 a.storage.delete('cncos_autosync');const other=a.reload();other.add('B');
 await a.push();assert.equal(a.conflict(),'tab');assert.equal(c.writes,0);
 c.beforeWrite=()=>other.sign('u2','team2');await other.push();
 assert.equal(other.rev(),null);assert.equal(JSON.parse(other.storage.get('cncos_ws_rev')).user,'u');
});

test('Ein lokal gelöschter letzter Auftrag bleibt bei Konflikten zur Auswahl',async()=>{
 const c=cloud(),a=device(c),b=device(c);a.add('A');await a.push();await b.pull();
 a.add('B');await a.push();b.clear();await b.push();await b.compare();
 assert.equal(b.ids(),'');assert.equal(b.conflict(),'revision');
 b.add('C');await assert.rejects(b.choose('cloud'),/erneut vergleichen/);
 assert.equal(b.ids(),'C');
});
test('Bei vollem Speicher oder fehlenden Rechten werden lokale Eingaben nicht ersetzt',async()=>{
 const c=cloud(),a=device(c),b=device(c);a.add('A');await a.push();
 b.storage.full=true;assert.throws(()=>b.add('B'),/voll/);await b.pull();assert.equal(b.ids(),'B');
 b.storage.full=false;b.add('C');await b.push();assert.equal(b.conflict(),'revision');
 c.denied=true;a.add('D');await a.push();assert.equal(a.conflict(),'permission');
 assert.ok(a.reload().dirty());assert.equal(c.writes,1);
});
