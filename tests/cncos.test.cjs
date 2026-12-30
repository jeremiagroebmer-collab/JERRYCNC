const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=require('./quelle.cjs')();
const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];new vm.Script(source);
const storage=new Map([['cncos_demo_cleanup_v1','1']]);const elements=new Map(),events={};const rootClasses=new Set();
const element=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',style:{},append(){},remove(){},setAttribute(k,v){this[k]=v},insertAdjacentHTML(){},querySelectorAll(){return []}});return elements.get(id)};
const sandbox={atob,TextDecoder,Uint8Array,CncPack:require('../speicher.js'),CncAnfragen:require('../anfragen.js'),CncFirma:require('../firma.js'),CncBelege:require('../belege.js'),CncStart:require('../gruendung.js'),CncPlaner:require('../planer.js'),CncWorkflow:require('../workflow.js'),CncDisciplines:require('../disciplines.js'),CncGuide:require('../app-guide.js'),CncStock:require('../inventory-model.js'),CncTooling:require('../tooling.js'),CncIcons:require('../icons.js'),console,Date,Intl,URL,Blob,structuredClone,crypto:require('node:crypto').webcrypto,setTimeout(){},clearTimeout(){},alert(){},confirm(){return false},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},document:{getElementById:element,documentElement:{classList:{toggle(c,on){on?rootClasses.add(c):rootClasses.delete(c)}}},addEventListener(type,fn){(events[type]||=[]).push(fn)}},window:{addEventListener(){}},location:{hash:'',href:'https://example.com/'}};
vm.createContext(sandbox);
const boot=source.slice(0,source.indexOf('// Workspace enhancements share'))+`globalThis.testAPI={materialShortage,inquiryFromRow,inquiryDialog,parseInquiry,autoReserve,autoConsume,pageHero,moneyHero,machineLoad,dueLights,scrapSection,checklistCard,customerFile,quoteCalc,companyPage,quoteSummary,wfAction,wfCosts,wfEditTime,wfStepForm,codeScope,discipline,visualPanel,thumbnail,navigationHome,nav,setCurrent(k){current=k;selectedRecord=null},helpPage,helpResults,machineCostsPage,parentAreas,destinationName,nextRecordNumber,ensureRecordNumbers,componentCandidates,findComponent,addAssemblyComponent,keys,defs,parseRecordCode,recordQrUrl,recordScanActions,recordQrPanel,scanPage,scanFind,stockMove,quoteCalc,stockWarnings,knownNumber,machineRate,matchesOrderFilter,nextStatus,validateBackup,orderReadiness,tmsFree,setDB(data){db=Object.fromEntries(keys.map(k=>[k,data[k]||[]]))},getDB(){return db},dashboard,ordersPage,orderDossier,analyticsPage,dataPage,productionSchedule,searchEverywhere,modulePage,recordPage,areaPage,setTab(t){orderTab=t},receivePurchase,createPlanFromQuote,reserveOrder,testActions(){render=()=>{};toast=()=>{};openAction=(title,html,submit)=>{globalThis.actionSubmit=submit;globalThis.actionHtml=html}}};})();`;
vm.runInContext(boot,sandbox);const a=sandbox.testAPI;
a.setDB({finance:[{id:'f1',type:'Ausgabe',amount:100,repeat:'Monatlich',date:'2026-10-01'}],settings:[{id:'s1',title:'Kontostand',value:'50',notes:'2026-11-20'}],orders:[{id:'o9',number:'A9',customer:'K',qty:2,price:10}]});const cp=a.companyPage();assert.equal(typeof cp,'string');assert.ok(cp.includes('jeden Monat reinkommen')&&cp.includes('Vorschau'));a.setDB({});assert.equal(typeof a.companyPage(),'string');console.log('PASS: company page');
a.setDB({materials:[{id:'m1',title:'Alu',cost:10,qty:100,reserved:0,unit:'kg'}],machines:[{id:'ma',title:'M',rate:60}],orders:[]});const qo={id:'q',number:'Q1',qty:10,quoteMaterialId:'m1',quoteMaterialQty:5,quoteMachineId:'ma',quoteHours:2,quoteScrap:10,quoteTools:[]};const qc=a.quoteCalc(qo);assert.equal(Math.round(qc.matCost*100)/100,55);assert.equal(Math.round(qc.mc*100)/100,132);qo.quoteScrap=0;assert.equal(a.quoteCalc(qo).mc,120);console.log('PASS: scrap');
const mat={id:'m',title:'Aluminium',number:'MAT-1',qty:20,reserved:0,cost:5,unit:'Stk.'};const machine={id:'machine',title:'Fräse',rate:60};const order={id:'o',number:'CNC-1',title:'Platte',customer:'Test',status:'Anfrage',qty:10,quoteMaterialId:'m',quoteMaterialQty:10,quoteMachineId:'machine',quoteHours:2,setupHours:.5,quoteMarkup:20};
a.setDB({materials:[mat],machines:[machine],orders:[order]});
let q=a.quoteCalc(order);assert.equal(q.total,200);assert.equal(q.suggested,24);assert.equal(q.revenue,null);assert.equal(q.missing,0);
assert.equal(a.quoteCalc({...order,quoteMaterialQty:null}).total,null);assert.equal(a.quoteCalc({...order,quoteMachineId:'missing'}).total,null);assert.equal(a.quoteCalc({...order,quoteTools:[{id:'missing',qty:1}]}).total,null);
{const r=a.quoteCalc({...order,quoteRisk:10});assert.equal(r.total,220);assert.equal(r.riskCost,20);assert.equal(r.suggested,26.4);const m=a.quoteCalc({...order,quoteRisk:10,minProfit:100});assert.equal(m.suggested,32);assert.equal(a.quoteCalc({...order,quoteRisk:0}).total,200);assert.ok(a.quoteSummary({...order,quoteRisk:10,minProfit:100,price:25}).includes('Mindestgewinn'));}
assert.equal(a.machineRate({annualHours:1000,lifeYears:5}),null,'Incomplete machine model must not become zero-cost');
assert.equal(a.machineRate({purchase:35000,annualHours:1000,lifeYears:5,maintenanceYear:1000,power:5000,electricity:.25,overheadHour:10,laborHour:20}),39.25);
mat.reserved=15;order.reservations=[{materialId:'m',qty:5}];assert.equal(a.quoteCalc(order).free,10,'Own reservation is available to this order');
mat.qty=15;mat.reserved=10;order.reservations=[];a.getDB().inventory.push({order:'CNC-1',type:'Entnahme',materialId:'m',qty:5});assert.equal(a.quoteCalc(order).free,5,'Free stock excludes consumed material');assert.equal(a.quoteCalc(order).consumed,5);assert.equal(a.quoteCalc(order).missing,0);
mat.qty=null;mat.min=5;assert.equal(a.stockWarnings().length,0);assert.equal(a.quoteCalc(order).stock,null);assert.equal(a.quoteCalc(order).missing,null);
mat.qty=0;assert.equal(a.stockWarnings().length,1);
a.setDB({tools:[{id:'t',qty:10}],toolassemblies:[{id:'a',components:[{id:'t',qty:3}]}]});assert.equal(a.tmsFree(a.getDB().tools[0]),7);
for(const status of ['Bezahlt','Ausgeliefert','Storniert','Abgelehnt'])assert.equal(a.matchesOrderFilter({status,due:'2020-01-01'},'urgent'),false);
assert.equal(a.matchesOrderFilter({status:'Fertig',due:'2020-01-01'},'overdue'),true);
assert.equal(a.nextStatus({status:'Wartet auf Material'}),null);assert.equal(a.nextStatus({status:'In Fertigung'}),'Qualitätsprüfung');
assert.throws(()=>a.validateBackup({orders:[{id:'x'},{id:'x'}]}));assert.throws(()=>a.validateBackup({orders:[],tools:'bad'}));assert.throws(()=>a.validateBackup({orders:[null]}));assert.equal(a.validateBackup({orders:[]}).orders.length,0);
// Render every order tab and the key screens with missing and populated data.
a.setDB({orders:[order],materials:[{...mat,qty:20,reserved:0}],machines:[machine]});
for(const tab of ['overview','quote','steps','docs','drawing','cost']){a.setTab(tab);const output=a.orderDossier(order);assert.ok(output.includes('Platte'));assert.ok(!output.includes('NaN'));}
for(const render of [a.dashboard,a.ordersPage,a.analyticsPage,a.dataPage,a.productionSchedule])assert.equal(typeof render(),'string');
a.getDB().orders[0].title='<img src=x onerror=alert(1)>';assert.ok(!a.searchEverywhere('img').includes('<img'));assert.ok(a.searchEverywhere('img').includes('&lt;img'));
a.setDB({});for(const render of [a.dashboard,a.ordersPage,a.analyticsPage,a.dataPage,a.productionSchedule])assert.equal(typeof render(),'string');
for(const k of a.keys){a.setDB({[k]:[{id:'record',title:'Example',number:'EX-1'}]});assert.equal(typeof a.recordPage(k,'record'),'string');if(k!=='orders')assert.equal(typeof a.modulePage(k),'string')}
for(const area of ['production','resources','office'])assert.equal(typeof a.areaPage(area),'string');
// Die Auftragsfilter behalten ihre Anzahl und ihren gewählten Zustand auch mit langen Listen.
a.setDB({orders:[{id:'open',number:'A1',status:'Anfrage'},{id:'closed',number:'A2',status:'Bezahlt'}]});
const shortcuts=a.ordersPage().match(/<div class="filter-chips order-shortcuts"[^>]*>[\s\S]*?<\/div>/)[0];
assert.equal((shortcuts.match(/data-order-shortcut=/g)||[]).length,8);
assert.match(shortcuts,/data-order-shortcut="all"[^>]*aria-pressed="false">Alle <span>2<\/span>/);
assert.match(shortcuts,/data-order-shortcut="open"[^>]*aria-pressed="true">Offen <span>1<\/span>/);
assert.match(shortcuts,/data-order-shortcut="closed"[^>]*>Abgeschlossen <span>1<\/span>/);
// Das Lager bietet einen Wortumbruch, ohne die gespeicherte Kategorie zu verändern.
assert.match(a.areaPage('resources'),/data-stock-area="cutting"[\s\S]*?Bearbeitungs&shy;werkzeuge/);
assert.equal(sandbox.CncStock.groups.cutting,'Bearbeitungswerkzeuge');
// Die Kennzeichen der Skizze werden den Eingabefeldern einmal hinzugefügt.
const dimensions=require('../werkzeugskizze.js').draw({toolKind:'Lollipopfräser'},'lolli').rows;
for(const [key,abbr] of [['neckDiameter','d3'],['neckLength','l3']]){
 const label=a.defs.tools.fields.find(field=>field[0]===key)[1];
 assert.equal(dimensions.find(row=>row.key===key).abbr,abbr);
 assert.ok(!label.includes(abbr),label);
}
// Transactional actions: partial receipts and repeated plan creation.
a.testActions();a.setDB({materials:[{id:'mat',title:'Stock',qty:2}],purchasing:[{id:'po',title:'Buy',materialId:'mat',qty:10,order:'O-1',status:'Bestellt'}]});
a.receivePurchase('po');sandbox.actionSubmit({elements:{qty:{value:'4'}}});assert.equal(a.getDB().materials[0].qty,6);assert.equal(a.getDB().purchasing[0].receivedQty,4);assert.equal(a.getDB().purchasing[0].status,'Teilgeliefert');
a.receivePurchase('po');assert.throws(()=>sandbox.actionSubmit({elements:{qty:{value:'7'}}}));assert.equal(a.getDB().materials[0].qty,6);sandbox.actionSubmit({elements:{qty:{value:'6'}}});assert.equal(a.getDB().materials[0].qty,12);assert.equal(a.getDB().purchasing[0].status,'Geliefert');assert.equal(a.getDB().inventory.length,2);
a.setDB({orders:[order],machines:[machine]});a.createPlanFromQuote('o');sandbox.actionSubmit({elements:{title:{value:'CNC'}}});a.createPlanFromQuote('o');sandbox.actionSubmit({elements:{title:{value:'CNC updated'}}});assert.equal(a.getDB().planning.length,1);assert.equal(a.getDB().planning[0].hours,2.5);assert.equal(a.getDB().planning[0].title,'CNC updated');
console.log('PASS: calculations, incomplete data, reservations, consumption, tool allocations, workflow filters, backup validation, all order tabs, empty states, escaping, partial receipts and duplicate-plan prevention.');

// QR routes must never navigate to foreign sites or perform mutations.
for(const k of a.keys){const id='part:with spaces/ä';assert.equal(a.parseRecordCode(a.recordQrUrl(k,id)).id,id);assert.equal(a.parseRecordCode(a.recordQrUrl(k,id)).k,k)}
for(const input of ['https://evil.example/#record=tools:x','javascript:alert(1)','#record=unknown:x','#record=tools:%ZZ','https://example.com/other/#record=tools:x','#record=tools:'])assert.equal(a.parseRecordCode(input),null);
assert.equal(a.parseRecordCode('#order=OLD-1').number,'OLD-1');
a.setDB({materials:[{id:'mat',title:'Alu',qty:10,reserved:4}],tools:[{id:'tool',title:'Fräser',qty:5}],toolassemblies:[{id:'ass',components:[{id:'tool',qty:2}]}]});
a.testActions();a.stockMove('materials','mat','remove');
const movement=(qty,mode='remove')=>({elements:{qty:{value:String(qty)},mode:{value:mode},order:{value:''}}});
assert.throws(()=>sandbox.actionSubmit(movement(7)),/Nicht genügend/);assert.equal(a.getDB().materials[0].qty,10);
sandbox.actionSubmit(movement(2));assert.equal(a.getDB().materials[0].qty,8);assert.equal(a.getDB().inventory[0].materialId,'mat');
a.stockMove('tools','tool','remove');assert.throws(()=>sandbox.actionSubmit(movement(4)),/Nicht genügend/);sandbox.actionSubmit(movement(1));assert.equal(a.getDB().tools[0].qty,4);assert.equal(a.getDB().inventory.at(-1).toolId,'tool');
assert.match(a.recordPage('materials','mat'),/Bestand direkt buchen/);assert.match(a.recordPage('tools','tool'),/Schnittwerte/);assert.match(a.recordPage('tools','tool'),/QR-Etikett/);assert.match(a.scanPage(),/QR-Foto öffnen/);assert.match(a.scanFind('Fräser'),/tool/);
console.log('PASS: QR routes, foreign-link rejection, scan menu, record actions, stock reservations and tool movement IDs.');

assert.equal(a.parseRecordCode('#pdf=step:ag-1').pdfKind,'step');assert.equal(a.parseRecordCode('#pdf=bad:ag-1'),null);assert.equal(a.parseRecordCode('https://evil.example/#pdf=step:ag-1'),null);

// Component selection and stock constraints; legacy numbers and QR IDs remain stable.
a.setDB({tools:[{id:'holder',number:'WZ-00001',title:'Halter',componentType:'Halter',subtype:'Schrumpffutter',interface:'HSK-A40',qty:2,role:'Aufnahme/Futter',system:'Schrumpffutter',inKind:'Maschinenkegel',inSize:'SK40',outKind:'Zylinderschaft',minDiameter:12,maxDiameter:12,acceptShaft:'glatt'},{id:'cutter',title:'Fräser',componentType:'Schneidwerkzeug',subtype:'Fräser',qty:1}],machines:[{id:'machine',title:'Fräse',spindle:'SK40'}],toolassemblies:[{id:'assembly',title:'Montage',machineId:'machine'}]});
assert.equal(a.ensureRecordNumbers(),true);assert.equal(a.ensureRecordNumbers(),false);assert.equal(a.getDB().tools[0].number,'WZ-00001');assert.equal(a.getDB().tools[1].number,'WZ-00002');assert.ok(a.getDB().machines[0].number);
assert.equal(a.componentCandidates('Halter','Schrumpffutter','SK40').length,1);assert.equal(a.componentCandidates('Halter','Bohrer').length,0);
assert.equal(a.findComponent('wz-00001').id,'holder');assert.equal(a.findComponent(a.recordQrUrl('tools','holder')).id,'holder');assert.throws(()=>a.findComponent(a.recordQrUrl('machines','machine')));assert.throws(()=>a.findComponent('https://evil.example/#record=tools:holder'));
const assembly=a.getDB().toolassemblies[0];a.addAssemblyComponent(assembly,'holder',1);assert.equal(a.tmsFree(a.getDB().tools[0]),1);assert.throws(()=>a.addAssemblyComponent(assembly,'holder',2));assert.throws(()=>a.addAssemblyComponent(assembly,'holder',0.5));assert.throws(()=>a.addAssemblyComponent(assembly,'holder',1));assert.equal(assembly.components.length,1);assert.equal(assembly.components[0].qty,1);
a.getDB().tools[1].qty=null;assert.throws(()=>a.addAssemblyComponent(assembly,'cutter',1));
console.log('PASS: automatic numbers, preserved legacy IDs, category/interface filters, number/QR lookup and guarded component allocation.');
// Navigation is task-based and all help destinations resolve without role filters.
const guide=require('../app-guide.js');
const routes=new Set([...a.keys,'home','all','disciplines','resources','production','files','office','costs','admin','help','clock','documents','machinecost','analytics','company','account','data','scan','masterdata','machineplan','jobtimes','team','chat','vorhaben','todo','planrechner','me']);
for(const area of Object.values(guide.areas))for(const [,items] of area.groups)for(const key of items)assert(routes.has(key),key);
for(const entry of guide.articles){assert(routes.has(entry.nav),entry.id);assert(entry.steps.length>1);}
for(const [q,id] of [['Datei anlegen','file'],['Werkzeug erstellen','tool'],['Werkzeug zusammenbauen','assembly'],['Teamcenter','drawing'],['Rollen Kilogramm','printing'],['Stundensatz','rate']])assert(guide.search(q).some(x=>x.id===id),q);
assert.equal(a.defs.pdm.name,'Zeichnungen & Bauteile');assert.equal(a.parentAreas.maintenance,'production');assert.equal(a.parentAreas.cam,'files');
a.setDB({machines:[{id:'navmachine',number:'MA1',title:'Testfräse',type:'Fanuc',spindle:'SK40',rate:60,purchase:35000}]});
const machinePage=a.recordPage('machines','navmachine');assert(!machinePage.includes('Anschaffung'));assert(!machinePage.includes('Kalkulationssatz'));assert(machinePage.includes('Maschinenkosten &amp; Stundensätze'));assert(a.machineCostsPage().includes('Kostendaten bearbeiten'));
assert(a.navigationHome().includes('Hilfe &amp; Anleitungen'));assert(a.helpPage().includes('helpSearch'));
// The menu has one route per destination, including team and start; mobile navigation
// keeps the menu selected on pages which are not represented in the quick bar.
const menu=a.navigationHome();
for(const label of ['Übersicht &amp; Team','Betrieb','Verwaltung &amp; Hilfe'])assert.ok(menu.includes(label));
for(const key of ['home','orders','team','resources','production','files','office','costs','admin','account','scan','help','practice'])assert.equal((menu.match(new RegExp('data-nav="'+key+'"','g'))||[]).length,1,key);
a.setCurrent('files');a.nav();
assert.match(element('sidebar').innerHTML,/data-nav="files"[^>]+aria-current="page"/);
assert.match(element('bottom').innerHTML,/data-nav="all"[^>]+aria-current="page"/);
a.setCurrent('materials');a.nav();
assert.match(element('bottom').innerHTML,/data-nav="resources"[^>]+aria-current="page"/);
assert.match(element('sidebar').innerHTML,/data-sidebar-toggle[^>]+aria-expanded="false"/);
// Trigger only the dedicated navigation toggle listener without invoking unrelated app events.
const toggle=events.click.find(fn=>String(fn).includes('[data-sidebar-toggle]'));
assert.ok(toggle);
toggle({target:{closest:()=>true}});
assert.equal(storage.get('rohling_sidebar_expanded'),'1');
assert.ok(rootClasses.has('sidebar-expanded'));
assert.equal(element('sidebarToggle')['aria-expanded'],'true');
a.nav();
assert.match(element('sidebar').innerHTML,/data-sidebar-toggle[^>]+aria-expanded="true"/);
toggle({target:{closest:()=>true}});
assert.equal(storage.get('rohling_sidebar_expanded'),'0');
assert.ok(!rootClasses.has('sidebar-expanded'));
a.setCurrent('home');

console.log('PASS: task navigation, all tutorial destinations, German search and isolated machine/cost views.');
assert.equal(guide.search('Datei anlegen')[0].id,'file','Exact title match must precede incidental mentions');
// Alte Sicherungen mit getrennten Fachrichtungen werden beim Laden zu einem Bereich zusammengeführt; Fotos bleiben.
const D=require('../disciplines.js');const oldData=Object.fromEntries(a.keys.map(k=>[k,[]]));oldData.machines.push({id:'old-machine',number:'MA-00001',title:'Fräse',rate:60});oldData.materials.push({id:'old-material',qty:12,photo:'data:image/jpeg;base64,YWJj'});
let split=D.switchTo(oldData,'printing',a.keys);assert.equal(split.materials.length,0);split.materials.push({id:'filament',qty:3,rolls:4});split.machines.push({id:'old-machine',number:'MA-00001',title:'Drucker',type:'FDM'});
const merged=a.validateBackup(JSON.parse(JSON.stringify(split)));assert.equal(merged._disciplines,undefined);assert.equal(merged._discipline,'cnc');
assert.equal(merged.materials.find(m=>m.id==='old-material').photo,'data:image/jpeg;base64,YWJj');assert.equal(merged.materials.find(m=>m.id==='filament').rolls,4);
assert.equal(merged.machines.length,2);assert.equal(new Set(merged.machines.map(m=>m.id)).size,2,'doppelte ID umbenannt');assert.equal(new Set(merged.machines.map(m=>m.number)).size,2,'doppelte Nummer umbenannt');
assert.equal(a.codeScope({k:'materials',id:'filament'},'https://example.com/?fachrichtung=printing#record=materials:filament'),'cnc','alte QR-Links mit Fachrichtung landen im gemeinsamen Bereich');
assert.equal(D.safePhoto('javascript:alert(1)'), '');assert.equal(D.safePhoto('data:image/svg+xml;base64,YWJj'),'');assert.equal(D.safePhoto('data:image/jpeg;base64,YWJj'),'data:image/jpeg;base64,YWJj');
assert.throws(()=>a.validateBackup({...oldData,_discipline:'other'}));assert.throws(()=>a.validateBackup({...oldData,_disciplines:{printing:{...oldData,_disciplines:{cnc:oldData}}}}));
console.log('PASS: CNC und 3D-Druck zusammengeführt, alte Sicherungen, Fotos, alte QR-Links.');

// Guided release is blocked until acceptance; parallel predecessors gate production.
a.testActions();
const guided={id:'wf',number:'WF-1',title:'Guided',qty:10,status:'Angebot',workflowVersion:1,noMaterial:true,offerSnapshot:{revenue:200,cost:100,price:20}};
const mk=(id,kind,dependsOn=[])=>({id,orderId:'wf',order:'WF-1',title:kind,kind,setupMin:0,runMin:10,timeBasis:'lot',rateOverride:60,status:'Geplant',dependsOn});
const saw=mk('saw','Sägen'),cam=mk('cam','CAM-Programmierung'),mill=mk('mill','Fräsen',['saw','cam']),ship=mk('ship','Versand',['mill']);
a.setDB({orders:[guided],planning:[saw,cam,mill,ship]});
assert.throws(()=>a.wfAction('release','wf'),/Kundenannahme/);a.wfAction('accept','wf');a.wfAction('release','wf');assert.equal(guided.productionReleased,true);
assert.throws(()=>a.wfAction('finish','mill'),/Vorgänger/);
for(const p of [saw,cam,mill,ship]){a.getDB().time.push({id:'t-'+p.id,order:'WF-1',stepId:p.id,hours:1,hourlyRate:60,costAmount:60});a.wfAction('finish',p.id)}
assert.equal(guided.status,'Ausgeliefert');assert.equal(guided.offerSnapshot.revenue,200);assert.equal(a.getDB().planning.length,4);
a.wfEditTime('t-saw');sandbox.actionSubmit({elements:{hours:{value:'2'},employee:{value:'QA'}}});assert.equal(a.getDB().time[0].costAmount,120);
assert.match(a.wfCosts(guided),/Noch offen/);
for(const tab of ['overview','plan','quote','steps','drawing','cost']){a.setTab(tab);assert.ok(!a.orderDossier(guided).includes('NaN'))}
console.log('PASS: guided acceptance, release, predecessor gate, completion, frozen offer, time correction and guided screens.');
{a.setDB({machines:[{id:'ma',title:'Fräse',rate:60}],customers:[{id:'cu',title:'Kunde'}],orders:[{id:'o1',number:'A1',title:'T',customer:'Kunde',status:'In Fertigung',due:'2020-01-01',qty:2}],planning:[{id:'p1',order:'A1',machine:'Fräse',date:(d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))(new Date()),hours:4,status:'Geplant'}],quality:[{id:'q1',order:'A1',kind:'Reklamation',scrapQty:3,scrapReason:'Maß',status:'Offen'}],finance:[],settings:[]});assert.ok(a.machineLoad().includes('50 %'));assert.ok(a.dueLights().includes('zu spät'));assert.ok(a.scrapSection().includes('Maß'));assert.ok(a.checklistCard().includes('Betriebshaftpflicht'));assert.ok(a.customerFile({k:'customers',id:'cu'}).includes('Reklamationen'));assert.equal(a.customerFile({k:'orders',id:'o1'}),'');}
console.log('PASS: Auslastung, Liefertermine, Ausschuss, Checkliste, Kundenakte.');
{a.setDB({orders:[{id:'o1',number:'A1',status:'In Fertigung',due:'2020-01-01',qty:2,price:50},{id:'o2',number:'A2',status:'Angebot',qty:1,price:10}],materials:[{id:'m1',title:'Alu',qty:2,min:5,cost:3,location:'Regal A'},{id:'m2',title:'St',qty:50,min:5,cost:1,location:'Regal B'}],tools:[{id:'t1',title:'F',qty:1,min:1,life:100,usedMin:90}],machines:[{id:'ma',title:'M'}],quality:[{id:'q1',status:'Offen',scrapQty:3},{id:'q2',kind:'Reklamation',status:'Offen'}],time:[{id:'z1',hours:2,date:new Date().toISOString().slice(0,10)}],planning:[{id:'p1',status:'Läuft',date:'2020-01-01'}],customers:[{id:'c1',title:'K'}],debts:[],finance:[],maintenance:[],settings:[]});
 for(const k of ['orders','materials','tools','machines','quality','time','planning','customers','debts','finance']){const h=k==='finance'?a.moneyHero():a.pageHero(k);assert.match(h,/money-hero/,k);assert.ok(!h.includes('NaN')&&!h.includes('undefined'),k)}
 assert.match(a.pageHero('materials'),/Fast leer<\/span><strong>1<\/strong>/);assert.match(a.pageHero('orders'),/Überfällig<\/span><strong>1<\/strong>/);assert.equal(a.pageHero('unbekannt'),'');}
console.log('PASS: Kennzahlen-Kopf.');

// Kalkulation: Handrechnung mit Arbeitsplan, Standzeit, Halter, Ausschuss, Wagnis
{const rate=4+1+4.5+10+30;a.setDB({machines:[{id:'mT',title:'TM',purchase:60000,lifeYears:10,annualHours:1500,maintenanceYear:1500,power:15000,electricity:0.3,overheadHour:10,laborHour:30}],materials:[{id:'mt',title:'M',cost:5,qty:100,reserved:0,unit:'kg'}],tools:[{id:'tc',title:'CUT',cost:40,life:60,role:'Schneidwerkzeug',componentType:'Schneidwerkzeug'},{id:'th',title:'HOLD',cost:100,role:'Aufnahme/Futter',componentType:'Halter'}],planning:[{id:'s1',orderId:'oT',order:'T-1',title:'F',machineId:'mT',setupMin:60,runMin:6,timeBasis:'piece',toolIds:['tc','th']},{id:'s2',orderId:'oT',order:'T-1',title:'P',rateOverride:40,setupMin:0,runMin:30,timeBasis:'lot'},{id:'s3',orderId:'oT',order:'T-1',title:'ohne Basis',rateOverride:40,setupMin:0,runMin:30}],orders:[]});
const o={id:'oT',number:'T-1',qty:10,workflowVersion:2,quoteMaterialId:'mt',quoteMaterialQty:20,quoteScrap:10,otherCost:15,quoteRisk:5,quoteMarkup:20,quoteTools:[{id:'tc',qty:1},{id:'th',qty:1}]};
let c=a.quoteCalc(o);assert.equal(c.total,null,'Schritt ohne Zeitbasis darf nicht still als Los gerechnet werden');
a.setDB({machines:[{id:'mT',title:'TM',purchase:60000,lifeYears:10,annualHours:1500,maintenanceYear:1500,power:15000,electricity:0.3,overheadHour:10,laborHour:30}],materials:[{id:'mt',title:'M',cost:5,qty:100,reserved:0,unit:'kg'}],tools:[{id:'tc',title:'CUT',cost:40,life:60,role:'Schneidwerkzeug',componentType:'Schneidwerkzeug'},{id:'th',title:'HOLD',cost:100,role:'Aufnahme/Futter',componentType:'Halter'}],planning:[{id:'s1',orderId:'oT',order:'T-1',title:'F',machineId:'mT',setupMin:60,runMin:6,timeBasis:'piece',toolIds:['tc','th']},{id:'s2',orderId:'oT',order:'T-1',title:'P',rateOverride:40,setupMin:0,runMin:30,timeBasis:'lot'}],orders:[]});
c=a.quoteCalc(o);const mc=2*rate+20+0.1*(rate+20);const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);
near(c.matCost,110);near(c.mc,mc);near(c.toolCost,44);near(c.tools[1].cost,0);near(c.total,(110+mc+44+15)*1.05);near(c.suggested,Math.ceil((c.total/10*1.2)*100-1e-6)/100);console.log('PASS: Kalkulation Handrechnung (Material, Arbeitsplan, Ausschuss, Standzeit, Halter, Wagnis, Preisvorschlag).')}

// Nachkalkulation: Ist-Kosten aus Zeitbuchungen, nur vollständig, wenn alles gebucht ist
{const W=require('../workflow.js'),db0={planning:[{id:'a',orderId:'o',order:'N',status:'Abgeschlossen'},{id:'b',orderId:'o',order:'N',status:'Abgeschlossen'}],time:[{order:'N',stepId:'a',hours:2,costAmount:100},{order:'N',stepId:'b',hours:1,costAmount:40}]},o={id:'o',number:'N',actualMaterial:50,actualTools:10,actualOther:0};
let r=W.actual(db0,o);assert.equal(r.work,140);assert.equal(r.total,200);assert.equal(r.hours,3);
r=W.actual({...db0,time:[db0.time[0]]},o);assert.equal(r.total,null,'Schritt ohne Buchung: keine Gesamtsumme');
r=W.actual({...db0,time:[...db0.time,{order:'N',hours:1}]},o);assert.equal(r.work,null,'Buchung ohne Schritt/Kosten: unbekannt');
r=W.actual(db0,{...o,actualOther:undefined});assert.equal(r.total,null);console.log('PASS: Nachkalkulation Ist-Kosten.')}

// Lager: automatische Reservierung, Entnahme ohne Doppelbuchung, Werkzeugverschleiß
{const mk=()=>({id:'o',number:'L1',qty:2,quoteMaterialId:'m',quoteMaterialQty:10,quoteScrap:0,quoteMachineId:'ma',quoteHours:0.5,quoteTools:[{id:'t',qty:1}],reservations:[]});
const base=o=>({materials:[{id:'m',title:'Alu',qty:100,reserved:0,unit:'kg',cost:2}],tools:[{id:'t',title:'Fräser',qty:5,life:60,usedMin:50,cost:40,stockGroup:'cutting',componentType:'Schneidwerkzeug',role:'Schneidwerkzeug'}],machines:[{id:'ma',title:'M',rate:60}],inventory:[],orders:[o]});
let o=mk();a.setDB(base(o));assert.equal(a.autoReserve(o),'');assert.equal(o.reservations[0].qty,10);
let out=a.autoConsume(o);assert.ok(out.includes('Alu'));assert.equal(o.reservations.length,0);
// Verschleiß: 50 + 30 Min = 80 Min bei Standzeit 60 -> 1 Werkzeug verbraucht, Rest 20 Min
assert.ok(out.some(x=>/verschlissen/.test(x)),'Werkzeug verschlissen gemeldet');
// Doppelbuchung: war schon von Hand entnommen, wird nichts mehr reserviert
o=mk();const b=base(o);b.inventory=[{materialId:'m',type:'Entnahme',order:'L1',qty:10}];a.setDB(b);assert.equal(a.autoReserve(o),'');assert.equal((o.reservations||[]).length,0);
// Knapper Bestand: Meldung statt Fehler
o=mk();const c=base(o);c.materials[0].qty=4;a.setDB(c);assert.match(a.autoReserve(o),/fehlen/);
assert.deepEqual({...a.materialShortage(o)},{miss:6,unit:'kg',title:'Alu'});o=mk();a.setDB(base(o));assert.equal(a.materialShortage(o),null);o=mk();const d=base(o);d.materials[0].qty=null;a.setDB(d);assert.equal(a.materialShortage(o),null,'unbekannter Bestand blockiert nicht');
console.log('PASS: Lager automatisch (Reservierung, Entnahme, Verschleiß, keine Doppelbuchung, Fehlmenge).')}

// Kundenseite: Anfrage-Link wird geprüft
{const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const ok={v:1,ref:'TEST-001',service:'cnc',title:'Platte Ä',desc:'Text',qty:5,customer:'Max',material:'Aluminium 6082',materialKind:'known'};
const q=a.parseInquiry('#anfrage='+enc(ok));assert.equal(q.title,'Platte Ä');assert.equal(q.qty,5);assert.equal(q.material,'Aluminium 6082');
assert.equal(a.parseInquiry('#anfrage=%%%'),null);assert.equal(a.parseInquiry('#anfrage='+enc({...ok,qty:0})),null);assert.equal(a.parseInquiry('#anfrage='+enc({...ok,service:'x'})),null);assert.equal(a.parseInquiry('#anfrage='+enc({...ok,ref:'a b<'})),null);assert.equal(a.parseInquiry('#anfrage='+enc({...ok,v:2})),null);assert.equal(a.parseInquiry('#anfrage='+enc({...ok,title:''})),null);
assert.equal(a.parseInquiry('#anfrage='+enc({...ok,title:'x'.repeat(500)})).title.length,120);
console.log('PASS: Anfrage-Link geprüft.')}

{const q=a.inquiryFromRow({id:'x',reference:'WEB-AB12',service:'cnc',part:'Platte',description:'d',quantity:3,company:'Firma Z',name:'Anna',email:'a@b.it',phone:'1',material:'Alu'});
assert.equal(q.customer,'Firma Z');assert.equal(q.contact,'Anna');assert.equal(q.qty,3);assert.equal(q.rowId,'x');assert.equal(a.inquiryFromRow({reference:'W',service:'cad',part:'P',quantity:1,name:'Nur Name',email:'e@e.it'}).customer,'Nur Name');
console.log('PASS: Anfrage aus Datenbankzeile.')}

{
  const A=require('../anfragen.js'),description=A.encodeDetails('Der Möbelgriff ist gebrochen.',{qtyOpen:true,serviceOpen:true});
  const q=a.inquiryFromRow({id:'i',reference:'WEB-TEST0001',service:'cad',part:'Erstgespräch',description,quantity:1,name:'Testname'});
  assert.equal(q.qtyOpen,true);assert.equal(q.serviceOpen,true);assert.equal(q.desc,'Der Möbelgriff ist gebrochen.');
  a.setDB({});a.testActions();a.inquiryDialog(q);
  assert.match(sandbox.actionHtml,/name="confirmedQty"/);assert.match(sandbox.actionHtml,/name="confirmedService"/);
  assert.match(sandbox.actionHtml,/Noch offen/);
  assert.equal(a.getDB().orders.length,0);
  sandbox.scrollTo=()=>{};sandbox.FormData=class {constructor(entries){this.entries=entries}get(key){return this.entries[key]??null}};
  assert.throws(()=>sandbox.actionSubmit({}),/Stückzahl klären/);
  assert.throws(()=>sandbox.actionSubmit({confirmedQty:'3'}),/Leistung klären/);
  assert.equal(a.getDB().orders.length,0);
  sandbox.history={replaceState(){}};
  assert.equal(sandbox.actionSubmit({confirmedQty:'3',confirmedService:'print'}),true);
  assert.equal(a.getDB()._disciplines,undefined,'Druckanfrage bleibt im gemeinsamen Bereich');
  assert.equal(a.getDB().orders[0].qty,3);assert.equal(a.getDB().orders[0].partKind,'3D-Druck');
}
