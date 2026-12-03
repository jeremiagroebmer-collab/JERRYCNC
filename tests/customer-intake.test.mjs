import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHandler,MAX_FILE} from '../supabase/functions/customer-inquiry/intake.mjs';
import model from '../customer-web.js';

const org='11111111-2222-4333-8444-555555555555', origin='https://portal.example.test';
const id='66666666-7777-4888-8999-aaaaaaaaaaaa';
function form(extra={}) {
  const values={requestId:id,service:'print',name:'Test Kunde',email:'kunde@example.test',company:'Test GmbH',title:'Sensorhalter',quantity:'12',description:'PETG · Halter für Sensor',due:'2026-12-20',token:'valid',...extra};
  const f=new FormData();
  for(const [k,v] of Object.entries(values))f.set(k,v);
  return f;
}
const post=(f,other=origin)=>new Request(origin+'/api',{method:'POST',headers:{origin:other},body:f});
function fixture(){
  const rows=new Map(),files=new Map();
  const deps={
    verify:async(token,host)=>token==='valid'&&host==='portal.example.test',
    exists:async id=>rows.has(id),
    insert:async row=>{if(rows.has(row.id))return 'duplicate';rows.set(row.id,row);return 'ok';},
    upload:async(path,f)=>{files.set(path,f);},
    remove:async path=>{files.delete(path);}
  };
  return {rows,files,deps,handle:createHandler({org,origins:[origin]},deps)};
}
test('inquiry, private attachment, repeat submit and order mapping',async()=>{
  const {rows,files,handle}=fixture();
  const pdf=new File(['%PDF-1.7\nFake test PDF only'],'Platte.pdf',{type:'application/pdf'});
  const data=form({file:pdf});
  const first=await handle(post(data));
  assert.equal(first.status,201);
  const receipt=await first.json();
  assert.equal(receipt.reference,'WEB-'+id.toUpperCase());
  assert.equal(first.headers.get('cache-control'),'no-store');
  assert.equal((await handle(post(data))).status,200);
  assert.equal(rows.size,1);assert.equal(files.size,1);
  const row=rows.get(id);
  assert.equal(model.target(row.service),'printing');
  const o=model.toOrder(row);
  assert.equal(o.status,'Anfrage'); assert.equal(o.qty,12);assert.equal(o.customer,'Test GmbH');
  assert.equal(o.id,model.orderId(id)); assert.equal(o.webInquiry.file.name,'Platte.pdf');
  assert.equal(model.attachment({...row,organization_id:crypto.randomUUID()}),null);
  assert.equal(o.acceptedAt,undefined);
});
test('parallel submit inserts once and removes the losing attachment',async()=>{
  const {rows,files,handle,deps}=fixture();
  let passed=0, release;
  const barrier=new Promise(r=>release=r);
  deps.exists=async k=>{if(++passed<=2){if(passed===2)release();await barrier;return false;}return rows.has(k);};
  const pdf=new File(['%PDF-1.7\nabc'],'a.pdf');
  const results=await Promise.all([handle(post(form({file:pdf}))),handle(post(form({file:pdf})))]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,201]);
  assert.equal(files.size,1);assert.ok(files.has(rows.get(id).storage_path));
});
test('bad service, numbers, date, spam, origin, type and size do not write',async()=>{
  const {handle,rows,files}=fixture();
  for(const bad of [{service:'admin'},{quantity:'1e2'},{due:'2026-02-31'},{website:'spam'},{file:new File(['unrelated content'],'fake.pdf')}]) {
    assert.equal((await handle(post(form(bad)))).status,400);
  }
  assert.equal((await handle(post(form({token:'bad'})))).status,403);
  assert.equal((await handle(post(form(),'https://elsewhere.test'))).status,403);
  assert.equal((await handle(post(form({file:new File([new Uint8Array(MAX_FILE+1)],'large.pdf')})))).status,413);
  const options=await handle(new Request(origin+'/api',{method:'OPTIONS',headers:{origin}}));
  assert.equal(options.status,204);assert.equal(options.headers.get('access-control-allow-origin'),origin);
  assert.equal(rows.size,0);assert.equal(files.size,0);
});
test('backend failure never claims success and a definitive rejection removes the file',async()=>{
  const {handle,deps,files}=fixture();
  deps.insert=async()=> 'rejected';
  const reply=await handle(post(form({file:new File(['%PDF-1.7\nabc'],'a.pdf')})));
  assert.equal(reply.status,503);assert.equal(files.size,0);assert.equal((await reply.json()).reference,undefined);
});

test('private customer and catalog selection; custom material remains plain text',async()=>{
 const {handle,rows,deps}=fixture();
 deps.catalog=async()=>[{id:'p1',label:'PETG matt'}];
 const browse=await handle(new Request(origin+'/api',{headers:{origin}}));
 assert.deepEqual(await browse.json(),{materials:[{id:'p1',label:'PETG matt'}]});
 assert.equal((await handle(post(form({customerType:'business',company:''})))).status,400);
 assert.equal((await handle(post(form({customerType:'private',company:'must not be saved',material:'petg matt',materialId:'p1'})))).status,201);
 assert.equal(rows.get(id).company,'');assert.equal(rows.get(id).material_catalog_id,'p1');assert.equal(rows.get(id).material_label,'PETG matt');
 const other='66666666-7777-4888-8999-bbbbbbbbbbbb';
 assert.equal((await handle(post(form({requestId:other,customerType:'private',material:'PEEK-CF',materialId:'p1'})))).status,201);
 assert.equal(rows.get(other).material_catalog_id,null);assert.equal(rows.get(other).material_label,'PEEK-CF');
});
