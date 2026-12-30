// Auftrag anlegen und Verbindung zur Kundenseite: Prüfungen, Anfrage-Übernahme, Kundenstatus.
const vm=require('node:vm'),assert=require('node:assert/strict');
const A=require('../anfragen.js'),S=require('../kunden-demo/status.js');

// 1) Kundenstand folgt dem Auftragsstatus
{const f=(status,x={})=>A.stageFor({status,...x});
 assert.deepEqual(f('Anfrage'),{status:'uebernommen',stage:'geprueft'});
 assert.equal(f('Anfrage',{offerSnapshot:{}}).stage,'angebot');
 assert.equal(f('Angebot').stage,'angebot');
 assert.equal(f('Bestätigt').stage,'fertigung');
 assert.equal(f('Wartet auf Material').stage,'geprueft','ohne Annahme noch keine Fertigung');
 assert.equal(f('Wartet auf Material',{acceptedAt:'x'}).stage,'fertigung');
 assert.equal(f('Verpacken').stage,'fertigung');
 assert.equal(f('Versandbereit').stage,'versandbereit');
 assert.equal(f('Ausgeliefert').stage,'abgeschlossen');assert.equal(f('Bezahlt').stage,'abgeschlossen');
 assert.deepEqual(f('Storniert'),{status:'abgelehnt',stage:null});
 for(const k of ['geprueft','angebot','fertigung','versandbereit','abgeschlossen'])assert.ok(S.STAGES[k]&&A.STAGE_TEXT[k],k);}
// 2) Dieselbe Anfrage wird nur einmal übernommen; Demo-Testnummern zählen mit Bezeichnung
{assert.equal(A.sameInquiry({inquiryRef:'WEB-1',title:'A'},{ref:'WEB-1',title:'B'}),true);
 assert.equal(A.sameInquiry({inquiryRef:'TEST-001',title:'A'},{ref:'TEST-001',title:'B'}),false);
 assert.equal(A.sameInquiry({inquiryRef:'TEST-001',title:'A'},{ref:'TEST-001',title:'A'}),true);
 assert.equal(A.sameInquiry({},{ref:''}),false);}
// 3) Statusseite: Fortschritt
{assert.equal(S.step({status:'neu'}),0);assert.equal(S.step({status:'uebernommen'}),1);
 assert.equal(S.step({status:'uebernommen',stage:'fertigung'}),3);assert.equal(S.step({status:'abgelehnt'}),-1);}

// App starten
const html=require('./quelle.cjs')();const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const storage=new Map([['cncos_demo_cleanup_v1','1']]),elements=new Map();
const element=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',style:{},append(){},insertAdjacentHTML(){},querySelectorAll(){return []}});return elements.get(id)};
class FD{constructor(e){this.e=e}get(k){return this.e[k]??null}*[Symbol.iterator](){yield* Object.entries(this.e)}}
const sandbox={atob,TextDecoder,Uint8Array,FormData:FD,CncPack:require('../speicher.js'),CncAnfragen:A,CncPreis:require('../kunden-demo/sofortpreis.js'),CncDruckgruppen:require('../druckgruppen.js'),CncFirma:require('../firma.js'),CncBelege:require('../belege.js'),CncStart:require('../gruendung.js'),CncPlaner:require('../planer.js'),CncWorkflow:require('../workflow.js'),CncAuftragsart:require('../auftragsart.js'),CncBlaetter:require('../blaetter.js'),CncDisciplines:require('../disciplines.js'),CncGuide:require('../app-guide.js'),CncStock:require('../inventory-model.js'),CncTooling:require('../tooling.js'),CncIcons:require('../icons.js'),console,Date,Intl,URL,Blob,structuredClone,crypto:require('node:crypto').webcrypto,setTimeout(){},clearTimeout(){},alert(){},confirm(){return false},scrollTo(){},history:{replaceState(){}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},document:{getElementById:element,addEventListener(){},querySelector(){return null},querySelectorAll(){return []}},window:{addEventListener(){},CncAnfragen:A},location:{hash:'',href:'https://example.com/'}};
vm.createContext(sandbox);
const boot=source.slice(0,source.indexOf('// Workspace enhancements share'))+`globalThis.t={inquiryFromRow,parseInquiry,inquiryMatch,checkStlQuantity,gramsQty,orderCopy,jobLearn,quickOfferCard,quoteCalc,quickOrderBase,inquiryDialog,custStageTick,custCard,localDay,setDB(d){db=Object.assign(Object.fromEntries(keys.map(k=>[k,d[k]||[]])),d._disciplines?{_disciplines:d._disciplines}:{})},getDB(){return db},setCloud(c,u){cloudClient=c;cloudUser=u;cloudRole=u?"admin":null},quiet(){render=()=>{};toast=m=>{globalThis.lastToast=m};openAction=(title,html,submit)=>{globalThis.submit=submit;globalThis.html=html}}};})();`;
vm.runInContext(boot,sandbox);const t=sandbox.t;t.quiet();
const today=t.localDay(),past='2020-01-01',eq=(a,b,m)=>assert.equal(JSON.stringify(a),JSON.stringify(b),m);

// 4) Auftrag anlegen: Prüfungen und Kunde
{t.setDB({customers:[{id:'c1',title:'Müller GmbH'}],orders:[{id:'o0',number:'CNC-2026-001',title:'Welle',customer:'Müller GmbH',status:'Anfrage'}],_disciplines:{printing:{orders:[{id:'p1',number:'CNC-2026-007',title:'Halter',status:'Anfrage'}]}}});
 t.quickOrderBase();const go=x=>sandbox.submit({title:'Platte',customer:'',qty:'2',number:'CNC-2026-099',...x});
 assert.throws(()=>go({number:'cnc-2026-007'}),/vergeben/,'Nummer aus dem anderen Bereich');
 assert.throws(()=>go({qty:'0'}),/Stückzahl/);assert.throws(()=>go({qty:'1.5'}),/Stückzahl/);
 assert.throws(()=>go({due:past}),/Vergangenheit/);
 assert.equal(go({customer:'  müller gmbh ',due:today}),true);
 const db=t.getDB(),o=db.orders.at(-1);assert.equal(o.customer,'Müller GmbH','Schreibweise des vorhandenen Kunden');assert.equal(db.customers.length,1);assert.equal(o.due,today);
 t.quickOrderBase();sandbox.submit({title:'Deckel',customer:'Neu AG',qty:'1',number:'CNC-2026-100',due:''});
 assert.equal(t.getDB().customers.length,2,'neuer Kunde in der Kundenliste');assert.equal('due' in t.getDB().orders.at(-1),false);
 // Auftragsart: ohne Auswahl CNC-Standard, mit Auswahl genau dieser Plan; Satz wird gemerkt, nichts landet als Feld im Auftrag
 const d=t.getDB(),first=d.orders.at(-1);eq(d.planning.filter(x=>x.orderId===first.id).map(x=>x.title),['CAM-Programmierung','Zuschnitt','Fräsen','Prüfen','Verpacken','Versand']);
 t.quickOrderBase();sandbox.submit({title:'Halter',customer:'',qty:'4',number:'CNC-2026-101',job:JSON.stringify({services:['cad','print'],options:{finish:true},rate:'45'})});
 const o2=d.orders.at(-1),st=d.planning.filter(x=>x.orderId===o2.id);assert.equal('job' in o2&&!!o2.job.services,true);assert.equal('rate' in o2,false);
 eq(st.map(x=>x.title),['CAD-Zeichnung','3D-Druck','Nacharbeit','Prüfen','Verpacken','Versand']);
 assert.equal(st[0].rateOverride,45,'Handarbeit-Satz an Schritten ohne Maschine');assert.equal(new Set(st.map(x=>x.number)).size,st.length,'eindeutige Nummern');
 eq(st[1].dependsOn,[st[0].id]);assert.equal(d.settings.find(x=>x.id==='order-presets').manualRate,45);
 t.quickOrderBase();assert.throws(()=>sandbox.submit({title:'X',customer:'',qty:'1',number:'CNC-2026-102',job:JSON.stringify({services:[]})}),/mindestens eine Leistung/);
 // CNC und 3D-Druck in einem Bereich: Druckschritt bekommt den Drucker, Fräsen die Fräse; reiner CAD-Auftrag braucht kein Material
 t.setDB({customers:[],orders:[],machines:[{id:'m1',title:'Fräse',rate:80},{id:'pr1',title:'Bambu X1',type:'FDM',rate:12}]});
 t.quickOrderBase();sandbox.submit({title:'Gehäuse',customer:'',qty:'2',number:'CNC-2026-110',job:JSON.stringify({services:['print','cnc'],details:{printMin:60,cncMin:5}})});
 {const d2=t.getDB(),st=d2.planning;const pr=st.find(x=>x.title==='3D-Druck'),cn=st.find(x=>x.title==='Fräsen');
  assert.equal(pr.machine,'Bambu X1');assert.equal(pr.machineId,'pr1','Drucker im gemeinsamen Bereich');assert.equal(cn.machineId,'m1');}
 t.quickOrderBase();sandbox.submit({title:'Zeichnung',customer:'',qty:'1',number:'CNC-2026-111',job:JSON.stringify({services:['cad']})});
 assert.equal(t.getDB().orders.at(-1).noMaterial,true,'CAD ohne Material');}
// 5) Anfrage übernehmen: Kunde per E-Mail erkannt, Kontakt am Auftrag, keine Doppelübernahme
{t.setDB({customers:[{id:'c1',title:'Rossi Srl',email:'info@rossi.it'}],orders:[]});
 const q={ref:'WEB-ABCD1234',service:'cnc',title:'Flansch',desc:'Bitte bis Monatsende',qty:5,customer:'Rossi S.r.l.',contact:'Marco',email:'INFO@rossi.it',phone:'0471',material:'',materialKind:'open'};
 t.inquiryDialog(q);assert.match(sandbox.html,/schon in der Kundenliste/);
 assert.throws(()=>sandbox.submit({due:past}),/Vergangenheit/);
 assert.equal(sandbox.submit({}),true);const o=t.getDB().orders[0];
 assert.equal(o.customer,'Rossi Srl');assert.equal(o.contactEmail,'INFO@rossi.it');assert.equal(o.contactName,'Marco');assert.equal(o.inquiryRef,'WEB-ABCD1234');
 eq(t.getDB().planning.filter(x=>x.orderId===o.id).map(x=>x.title),['CAM-Programmierung','Zuschnitt','Fräsen','Prüfen','Verpacken','Versand'],'CNC-Anfrage bekommt den groben Plan');
 assert.equal(t.getDB().customers[0].phone,'0471','fehlende Telefonnummer ergänzt');assert.equal(t.getDB().customers.length,1);
 let got=null;t.inquiryDialog({...q,title:'Anderer Titel'},o2=>{got=o2});assert.equal(got,o);assert.match(sandbox.lastToast,/schon als CNC-/);}
// Druckanfrage mit Messwerten, Farbzuordnung und freiwilliger Zeitübernahme.
{const P=sandbox.CncPreis, m={size:[20,20,20],volumeMm3:8000};
 const line=P.printLine(m,10,'PETG','rot');
 const row={reference:'WEB-TEST1234',id:'r1',part:'Testteil',quantity:10,service:'print',description:line+'\nFür einen Halter',material:'PETG'};
 const q=t.inquiryFromRow(row);
 assert.equal(q.desc,'Für einen Halter');assert.equal(q.inquiryEstimate.totalGrams,36);
 const link=ref=>'#anfrage='+Buffer.from(JSON.stringify({v:1,ref,service:'print',qty:10,material:'PETG',desc:row.description,title:row.part})).toString('base64url');
 assert.equal(t.parseInquiry(link('WEB-TEST1234')),null);
 eq(t.parseInquiry(link('TEST-001')).inquiryEstimate,q.inquiryEstimate);
 const materials=['schwarz','rot'].map(id=>({id,title:'PETG '+id,materialCategory:'printing',unit:'kg',qty:1}));
 assert.equal(t.inquiryMatch(q,{materials:materials.slice(0,1)}).mat,null);
 for(const title of ['PETG nero','PETG blue','PETG-CF rot'])assert.equal(t.inquiryMatch(q,{materials:[{...materials[1],title}]}).mat,null);
 for(const use of [false,true]){
  t.setDB({materials,orders:[]});t.inquiryDialog(q);assert.match(sandbox.html,/36 g/);
  assert.equal(sandbox.submit(use?{usePrintTime:'on'}:{}),true);
  const db=t.getDB(),o=db.orders[0],step=db.planning.find(x=>x.title==='3D-Druck');
  assert.equal(o.status,'Anfrage');assert.equal(o.price,undefined);assert.equal(o.offerSnapshot,undefined);
  assert.equal(o.quoteMaterialId,'rot');assert.equal(o.quoteMaterialQty,.036);assert.equal(o.inquiryRowId,'r1');
  assert.equal(!!o.printTimeEstimated,use);
  if(use){assert.equal(step.runMin,21.4);assert.equal(step.timeBasis,'piece')}
  assert.equal(t.gramsQty({...o,qty:20},materials[1]),null);
  const edit={qty:20};t.checkStlQuantity(o,edit);assert.equal(edit.quoteMaterialQty,null);
  const manual={qty:20};t.checkStlQuantity({...o,stlMaterialAuto:false},manual);assert.equal('quoteMaterialQty' in manual,false);
  assert.equal(t.gramsQty(o,{title:'PLA rot',unit:'kg'}),null);
  const copy=sandbox.CncBlaetter.copyOrder(db,o,'o2','CNC-2026-099');
  for(const key of ['inquiryRef','inquiryRowId','inquiryEstimate','custSync'])assert.equal(copy[key],undefined);
 }
 const bad=t.inquiryFromRow({...row,quantity:8});assert.ok(bad.estimateInvalid);assert.equal(bad.inquiryEstimate,undefined);
 t.setDB({materials,orders:[]});t.inquiryDialog(bad);assert.doesNotMatch(sandbox.html,/usePrintTime/);
 sandbox.submit({usePrintTime:'on'});assert.equal(t.getDB().orders[0].quoteMaterialQty,undefined);
}
// 6) Kundenstatus wird automatisch übertragen, wenn sich der Auftragsstatus ändert
{const sent=[];const cloud={from(){return {update(v){return {eq(k,ref){return {select(){sent.push({...v,ref});return Promise.resolve({data:[{id:1}],error:null})}}}}}}}};
 t.setDB({orders:[{id:'o1',number:'CNC-2026-001',title:'A',status:'Anfrage',inquiryRef:'WEB-1'},{id:'o2',number:'CNC-2026-002',title:'B',status:'Anfrage',inquiryRef:'TEST-001'},{id:'o3',number:'CNC-2026-003',title:'C',status:'Anfrage'}]});
 t.setCloud(cloud,{id:'u'});t.custStageTick();
 assert.deepEqual(sent,[{status:'uebernommen',customer_stage:'geprueft',ref:'WEB-1'}],'nur echte Anfragen, Testlinks nicht');
 setImmediate(()=>{const o=t.getDB().orders[0];assert.equal(o.custSync,'uebernommen|geprueft');
  t.custStageTick();assert.equal(sent.length,1,'unverändert: nichts erneut senden');
  o.status='Versandbereit';t.custStageTick();assert.equal(sent[1].customer_stage,'versandbereit');
  setImmediate(()=>{assert.match(t.custCard(o),/Bereit zur Abholung/);
   t.setCloud(null,null);o.status='Storniert';t.custStageTick();assert.equal(sent.length,2);assert.match(t.custCard(o),/sobald du angemeldet bist/);
   console.log('PASS: Auftrag anlegen und Kundenseite.')})})}

setTimeout(()=>{
sandbox.window.CncBlaetter=require('../blaetter.js');
// Kopieren übernimmt Auftragsart, Plan, gemessene Zeiten und freigegebene NC-Programme
{t.setDB({orders:[{id:'k1',number:'CNC-2026-050',title:'Flansch',qty:20,status:'Ausgeliefert',workflowVersion:1,job:{services:['cam','cnc']},productionReleased:true,acceptedAt:'x'}],
 planning:[{id:'p1',orderId:'k1',order:'CNC-2026-050',title:'CAM',kind:'CAM-Programmierung',setupMin:0,runMin:60,timeBasis:'lot',status:'Abgeschlossen',dependsOn:[]},
  {id:'p2',orderId:'k1',order:'CNC-2026-050',title:'Zuschnitt',kind:'Sägen',jobKey:'saw',setupMin:10,runMin:3,timeBasis:'piece',status:'Abgeschlossen',dependsOn:[]},
  {id:'p3',orderId:'k1',order:'CNC-2026-050',title:'Fräsen',kind:'Fräsen',setupMin:30,runMin:6,timeBasis:'piece',status:'Abgeschlossen',dependsOn:['p1','p2'],requiresProgram:true}],
 time:[{stepId:'p1',hours:1,planTime:true},{stepId:'p2',hours:1.5,pieceMin:4},{stepId:'p3',hours:3}],
 cam:[{id:'c1',stepId:'p1',order:'CNC-2026-050',status:'Freigegeben'}]});
 t.orderCopy('k1');const db=t.getDB(),c=db.orders.at(-1),st=db.planning.filter(p=>p.orderId===c.id);
 assert.equal(c.workflowVersion,1);assert.equal(c.status,'Anfrage');assert.ok(!c.productionReleased&&!c.acceptedAt);eq(c.job,{services:['cam','cnc']});
 assert.equal(st.length,3);assert.ok(st.every(p=>p.status==='Geplant'&&p.order===c.number));
 const [a,b,f]=st;assert.equal(a.runMin,60,'Planzeit nicht als Messung');assert.ok(!a.measuredFrom);eq(a.programIds,['c1']);
 assert.equal(b.runMin,4);assert.equal(b.setupMin,10);assert.equal(b.measuredFrom,'CNC-2026-050');
 assert.equal(f.runMin,7.5,'(180-30)/20');eq(f.dependsOn,[a.id,b.id]);assert.ok(/gemessener Zeit/.test(sandbox.lastToast));
 const L=t.jobLearn();assert.equal(L.saw.avg,4);assert.equal(L.saw.n,1);assert.equal(L.saw.suggest,false);}
// Schnellangebot zeigt Staffel, Lose zählen als Fixkosten
{t.setDB({orders:[{id:'q1',number:'CNC-2026-060',title:'Teil',qty:10,status:'Anfrage',workflowVersion:1,noMaterial:true}],
 planning:[{id:'s1',orderId:'q1',title:'Fräsen',setupMin:60,runMin:6,timeBasis:'piece',rateOverride:60,status:'Geplant',dependsOn:[]},{id:'s2',orderId:'q1',title:'Versand',kind:'Versand',setupMin:0,runMin:30,timeBasis:'lot',rateOverride:60,status:'Geplant',dependsOn:['s1']}]});
 const o=t.getDB().orders[0],c=t.quoteCalc(o);assert.equal(c.total,60+60+30);assert.equal(c.fixed,90,'Rüsten + Versand');
 const h=t.quickOfferCard(o);assert.ok(/qo-tier cur/.test(h));assert.ok(/Staffel/.test(h));}
console.log('PASS: Kopieren mit Plan, Lernen, Staffel');
},300);
