// Befunde der Logikprüfung: Rechnungsnummern, eingefrorene Rechnungen, Umsatzsteuer, Anzahlungen, Lager, Löschen.
const vm=require('node:vm'),assert=require('node:assert/strict');
const B=require('../belege.js'),F=require('../firma.js');
const order=(x={})=>({id:'o1',number:'CNC-2026-001',title:'Welle',customer:'Müller GmbH',qty:10,price:100,status:'Ausgeliefert',...x});
const base=()=>({orders:[order()],finance:[],customers:[{id:'c1',title:'Müller GmbH',address:'Via Roma 1',vatId:'IT123',sdi:'ABC1234'}],settings:[]});

// 1) Rechnungen werden storniert statt gelöscht, die Nummer wird nie wieder vergeben
{const db=base();const f=B.createInvoice(db,db.orders[0],'2026-11-10','f1');assert.equal(f.number,'RE-2026-001');
 B.cancelInvoice(db,f,'2026-11-11','Tippfehler');assert.equal(f.status,'Storniert');
 const g=B.createInvoice(db,db.orders[0],'2026-11-12','f2');assert.equal(g.number,'RE-2026-002','stornierte Nummer bleibt belegt');
 B.markPaid(db,g,'2026-11-20');assert.throws(()=>B.cancelInvoice(db,g,'2026-11-21'),/bezahlte/);
 assert.throws(()=>B.createInvoice(db,order({id:'o9',status:'Storniert'}),'2026-11-12'),/storniert/);}
// 2) Nummern über beide Fachrichtungen
{const db=base();db._disciplines={printing:{finance:[{number:'RE-2026-004',docKind:'Rechnung',type:'Einnahme'}],orders:[]}};
 assert.equal(B.nextInvoiceNumber(db,'2026-12-01'),'RE-2026-005');}
// 3) Ausgestellte Rechnung bleibt, auch wenn Auftrag und Kunde sich ändern
{const db=base();const f=B.createInvoice(db,db.orders[0],'2026-11-10','f1');
 Object.assign(db.orders[0],{qty:4,title:'Flansch'});db.customers[0].address='Neue Straße 9';
 const m=B.model(db,'rechnung','o1',{today:'2026-12-01',invoiceId:f.id});
 assert.equal(m.positions[0].qty,10);assert.match(m.positions[0].title,/Welle/);assert.equal(m.customer.address,'Via Roma 1');assert.equal(m.net,1000);}
// 4) Umsatzsteuer ab Rechnungsdatum, IVA per cassa nur auf Wunsch
{const db=base();const f=B.createInvoice(db,db.orders[0],'2026-11-10','f1');B.markPaid(db,f,'2027-01-20');
 const tax=k=>F.flows(db,k,'paid'),vatNov=F.vatReserve(db,'2026-11-30');
 assert.equal(Math.round(vatNov),220,'November trägt die Steuer der Novemberrechnung');
 assert.equal(F.monthLines(db,'2026-11').length,1,'Monatsübersicht November enthält die Rechnung');
 assert.equal(Math.round(tax('2027-01').inNet),1000,'Geldeingang bleibt im Januar');
 const cassa={...db,settings:[{id:'cncos-document-profile',documentProfile:{vatBasis:'cassa'}}]};
 assert.equal(F.vatReserve(cassa,'2026-11-30'),0);assert.equal(F.vatBasis(cassa),'cassa');
 const st={...db,finance:db.finance.map(x=>({...x,status:'Storniert'}))};assert.equal(F.vatReserve(st,'2026-11-30'),0,'Storno zählt nicht');}
// 5) Anzahlungen zusammen höchstens 100 %
{const db=base();B.createInvoice(db,db.orders[0],'2026-11-01','d1',{deposit:90});
 assert.throws(()=>B.createInvoice(db,db.orders[0],'2026-11-02','d2',{deposit:90}),/mehr als 100 %/);
 B.createInvoice(db,db.orders[0],'2026-11-02','d2',{deposit:10});}
// 6) Bezahlte Anzahlung setzt den Auftrag nicht auf „Bezahlt“
{const db=base();const d=B.createInvoice(db,db.orders[0],'2026-11-01','d1',{deposit:30});const fin=B.createInvoice(db,db.orders[0],'2026-11-05','f1');
 B.markPaid(db,d,'2026-11-06');assert.equal(db.orders[0].status,'Ausgeliefert');B.markPaid(db,fin,'2026-11-07');assert.equal(db.orders[0].status,'Bezahlt');}
// 7) Menge × Einzelpreis ergibt die Summe
{assert.equal(B.unitPrice(125,1000),0.125);assert.equal(Math.round(B.unitPrice(100,7)*7*100)/100,100);
 const p=B.positions(order({qty:1000,price:0.125}));assert.equal(p[0].price,0.125);assert.equal(p[0].total,125);}
// 12) Bollo: Mahnung nennt ihn mit, Skonto rechnet ohne ihn
{const db=base();db.settings=[{id:'cncos-document-profile',documentProfile:{smallBiz:'Ja',skontoPct:'2'}}];db.orders[0]=order({qty:1,price:500});
 const f=B.createInvoice(db,db.orders[0],'2026-11-01','f1');assert.equal(f.bollo,2);
 const r=B.model(db,'rechnung','o1',{today:'2026-11-02'});assert.ok(r.outro.some(t=>t.includes('492,00')),'Skonto nur auf den Rechnungsbetrag');
 const ma=B.model(db,'mahnung','o1',{today:'2027-01-10',invoiceId:f.id});assert.equal(ma.open,502);}

// App: Löschen, Status, Ausschuss, Nummern
const html=require('./quelle.cjs')(),source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const storage=new Map([['cncos_demo_cleanup_v1','1']]),el=new Map(),element=id=>{if(!el.has(id))el.set(id,{innerHTML:'',textContent:'',style:{},append(){},appendChild(){},insertAdjacentHTML(){},querySelectorAll(){return []}});return el.get(id)};
let answer=true;const notes=[];
const sb={CncPack:require('../speicher.js'),CncWorkflow:require('../workflow.js'),CncDisciplines:require('../disciplines.js'),CncGuide:require('../app-guide.js'),CncStock:require('../inventory-model.js'),CncTooling:require('../tooling.js'),CncIcons:require('../icons.js'),CncBelege:B,CncFirma:F,console,Date,Intl,URL,Blob,structuredClone,crypto:require('node:crypto').webcrypto,setTimeout(){},clearTimeout(){},alert:m=>notes.push(m),confirm:()=>answer,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},document:{getElementById:element,createElement:()=>({style:{}}),addEventListener(){}},window:{addEventListener(){}},location:{hash:'',href:'https://example.com/'}};
vm.createContext(sb);
vm.runInContext(source.slice(0,source.indexOf('// Workspace enhancements share'))+`
globalThis.t={deleteRecord,changeOrderStatus,nextOrderNumber,quoteCalc,autoReserve,materialShortage,setDB(data){db=Object.fromEntries(keys.map(k=>[k,data[k]||[]]));if(data._disciplines)db._disciplines=data._disciplines},getDB(){return db},quiet(){toast=(m,f)=>{globalThis.lastUndo=f};notify=m=>globalThis.__notes.push(m);render=()=>{}}};})();`,sb);
sb.__notes=notes;const a=sb.t;a.quiet();
const year=new Date().getFullYear();
// 1/10) Rechnung und Auftrag mit Rechnung lassen sich nicht löschen; Kunde mit Aufträgen auch nicht
a.setDB({orders:[order()],finance:[{id:'f1',number:'RE-1',docKind:'Rechnung',type:'Einnahme',invoiceFor:'o1'}],customers:[{id:'c1',title:'Müller GmbH'}]});
a.deleteRecord('finance','f1');a.deleteRecord('orders','o1');a.deleteRecord('customers','c1');
const d1=a.getDB();assert.equal(d1.finance.length,1);assert.equal(d1.orders.length,1);assert.equal(d1.customers.length,1);assert.equal(notes.length,3);
// 2) Auftragsnummer über beide Fachrichtungen
a.setDB({orders:[],_disciplines:{printing:{orders:[{number:'CNC-'+year+'-007'}]}}});assert.equal(a.nextOrderNumber(),'CNC-'+year+'-008');
// 8) Abschluss mit Reservierung: abbuchen (OK) oder freigeben (Abbrechen), Rückgängig stellt her
const res=()=>({materials:[{id:'m',title:'Alu',qty:10,reserved:4,unit:'kg'}],orders:[order({status:'Versandbereit',reservations:[{materialId:'m',material:'Alu',qty:4,unit:'kg'}]})],inventory:[]});
a.setDB(res());answer=true;a.changeOrderStatus('o1','Ausgeliefert');let d=a.getDB();
assert.equal(d.materials[0].reserved,0);assert.equal(d.materials[0].qty,6);assert.equal(d.inventory.length,1);assert.equal(d.orders[0].reservations.length,0);
sb.lastUndo();d=a.getDB();assert.equal(d.materials[0].qty,10);assert.equal(d.materials[0].reserved,4);assert.equal(d.inventory.length,0);assert.equal(d.orders[0].status,'Versandbereit');
a.setDB(res());answer=false;a.changeOrderStatus('o1','Ausgeliefert');d=a.getDB();assert.equal(d.materials[0].reserved,0);assert.equal(d.materials[0].qty,10);
// 9) Arbeitsgang mit Zeiten nicht löschbar; ohne Zeiten übernimmt der Nachfolger dessen Vorgänger
a.setDB({orders:[order()],planning:[{id:'p1',order:'CNC-2026-001'},{id:'p2',order:'CNC-2026-001',dependsOn:['p1']},{id:'p3',order:'CNC-2026-001',dependsOn:['p2']}],time:[{id:'t',stepId:'p1',order:'CNC-2026-001'}]});
answer=true;a.deleteRecord('planning','p1');assert.equal(a.getDB().planning.length,3);
a.deleteRecord('planning','p2');d=a.getDB();assert.deepEqual(d.planning.map(p=>p.id),['p1','p3']);assert.deepEqual([...d.planning[1].dependsOn],['p1']);
sb.lastUndo();assert.deepEqual([...a.getDB().planning.find(p=>p.id==='p3').dependsOn],['p2']);
// 11) Ausschuss wird mit reserviert
a.setDB({materials:[{id:'m',title:'Alu',qty:10.5,reserved:0,unit:'kg'}],orders:[order({status:'Bestätigt',quoteMaterialId:'m',quoteMaterialQty:10,quoteScrap:10})],inventory:[]});
const o=a.getDB().orders[0];assert.equal(a.quoteCalc(o).needTotal,11);assert.equal(a.materialShortage(o).miss,0.5);
a.autoReserve(o);assert.equal(a.getDB().materials[0].reserved,10.5);
console.log('PASS: Logik-Befunde (Rechnungsnummern, Storno, eingefrorene Rechnung, Steuer ab Rechnungsdatum, Anzahlungen, Rundung, Bollo, Löschsperren, Reservierungen, Ausschuss).');
