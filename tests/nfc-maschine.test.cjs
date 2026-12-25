// An der Maschine + NFC-Aufkleber: Maschinen-QR und NFC zeigen bereite Arbeitsgänge, NFC schreibt denselben Link wie der QR-Code.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8'),css=fs.readFileSync(path.join(__dirname,'..','responsive-polish.css'),'utf8');
const src=name=>{const i=app.indexOf('function '+name+'(');assert.ok(i>=0,name);let d=0,j=app.indexOf('{',i);for(;j<app.length;j++){if(app[j]==='{')d++;else if(app[j]==='}'&&--d===0)break}return app.slice(i,j+1)};
const WF=require('../workflow.js');
let m;const run=(db,clock)=>new Function('m','db','clockSession','CncWorkflow','isOpenOrder','orderGroup',src('machineFloor')+';return machineFloor(m)')(m,db,clock,WF,o=>!['Ausgeliefert','Bezahlt','Abgelehnt','Storniert'].includes(o.status),o=>o.status==='In Fertigung'?'make':o.status==='Anfrage'?'office':'prepare');
m={id:'m1'};const o={id:'o1',number:'CNC-1',status:'In Fertigung',productionReleased:true,workflowVersion:1},o2={id:'o2',number:'CNC-2',status:'In Fertigung',machineId:'m1'},o3={id:'o3',number:'CNC-3',status:'Bezahlt',machineId:'m1'};
const db={orders:[o,o2,o3],machines:[m],cam:[],planning:[{id:'s1',orderId:'o1',title:'OP10',machineId:'m1',status:'Zu erledigen',dependsOn:[]},{id:'s2',orderId:'o1',title:'OP20',machineId:'m1',status:'Zu erledigen',dependsOn:['s1']},{id:'s3',orderId:'o1',title:'Entgraten',machineId:'m2',status:'Zu erledigen',dependsOn:[]}]};
let f=run(db,null);
assert.deepEqual(f.ready.map(r=>r.p.id),['s1'],'nur bereite Arbeitsgänge dieser Maschine');assert.deepEqual(f.waiting.map(r=>r.p.id),['s2']);assert.deepEqual(f.loose.map(o=>o.number),['CNC-2'],'Auftrag ohne Plan, abgeschlossene nicht');assert.equal(f.running,null);
f=run(db,{stepId:'s1',start:Date.now(),order:'CNC-1'});assert.equal(f.running.p.id,'s1');assert.deepEqual(f.ready.map(r=>r.p.id),[]);
// Oberfläche: Karte an der Maschine, NFC-Knopf an jedem QR-Etikett, Web-NFC mit Abbruch und Ersatzweg
assert.ok(app.includes("if(k==='machines')return machineFloorCard(x);"));
assert.ok(/actionButton\('Auf NFC-Aufkleber schreiben','nfc-write',k\+':'\+x\.id\)/.test(src('recordQrPanel')));
const w=src('nfcWriteDialog');assert.ok(w.includes('recordQrUrl(k,id)')&&w.includes("recordType:'url'")&&w.includes('signal:c.signal')&&w.includes('NFC Tools')&&w.includes("addEventListener('close'"));
assert.ok(/else if\(d\.nfcWrite\)\{[^}]*nfcWriteDialog\(/.test(app));
assert.ok(css.includes('.floor-card .floor-row{')&&css.includes('.floor-tag.good{background:var(--signal-green-bg)'));
console.log('PASS: An der Maschine und NFC-Aufkleber.');
