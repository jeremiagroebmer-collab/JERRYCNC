const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const S=require('../paket.js'),B=require('../belege.js'),F=require('../firma.js'),{jsPDF}=require('../vendor/jspdf-4.2.1.min.js'),fonts=require('../vendor/pdf-fonts.js');
// CRC-32 Prüfwert
assert.equal(S.crc32(new TextEncoder().encode('123456789')),0xCBF43926);
// ZIP lässt sich mit einem fremden Programm öffnen (Python), mit Umlauten im Namen
const z=S.zip([{name:'a/Größe.txt',data:'Hallo Welt'},{name:'b.bin',data:new Uint8Array([0,1,2,250,255])}],new Date(2026,11,4,12,0,0));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zip-'));fs.writeFileSync(path.join(dir,'t.zip'),z);
const py="import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print('|'.join(z.namelist()));print(z.read('a/Größe.txt').decode())";
const out=execFileSync('python3',['-I','-c',py,path.join(dir,'t.zip')],{encoding:'utf-8'});assert.equal(out,'a/Größe.txt|b.bin\nHallo Welt\n');
// CSV
const c=S.csv([{date:'2026-11-03',number:'RE-1',title:'Teil; "A"',type:'Einnahme',net:100,vat:22,gross:122,rate:22,status:'bezahlt'}]);
assert.ok(c.startsWith('﻿Datum;Nummer'));assert.ok(c.includes('"Teil; ""A"""'));assert.ok(c.includes('100,00;22,00;122,00;22;bezahlt'));
// Paket für einen Monat mit zwei Rechnungen, eine ohne Auftrag
const db={settings:[{id:'cncos-document-profile',documentProfile:{appName:'X',company:'Rohling',contact:'Weg 1\n39049 Sterzing',taxId:'IT123',iban:'IT00X',payDays:'30',vatStd:'22'}}],customers:[],
 orders:[{id:'o1',number:'A-1',title:'Teil',qty:2,price:50,customer:'Kunde GmbH'},{id:'o2',number:'A-2',title:'Teil 2',qty:1,price:80,customer:'Kunde GmbH'}],finance:[]};
const f1=B.createInvoice(db,db.orders[0],'2026-11-10');const f2=B.createInvoice(db,db.orders[1],'2026-11-20');B.markPaid(db,f2,'2026-11-25');
db.finance.push({id:'waise',number:'RE-X',title:'Waise',type:'Einnahme',amount:10,date:'2026-12-01',status:'Offen',docKind:'Rechnung',invoiceFor:'gibtsnicht',invoiceDate:'2026-11-15',vat:'22'});
db.finance.push({id:'dez',number:'RE-D',title:'Dezember',type:'Einnahme',amount:10,date:'2026-12-31',status:'Offen',docKind:'Rechnung',invoiceFor:'o1',invoiceDate:'2026-12-05',vat:'22'});
assert.deepEqual(S.invoicesOfMonth(db,'2026-11').map(f=>f.id),[f1.id,f2.id,'waise'].sort((a,b)=>String(db.finance.find(x=>x.id===a).number).localeCompare(String(db.finance.find(x=>x.id===b).number),'de',{numeric:true})));
const r=S.build(db,'2026-11',{CncBelege:B,CncFirma:F,jsPDF,fonts,today:'2026-12-04'});
assert.equal(r.invoices,2);assert.equal(r.invoicesTotal,3);assert.equal(r.problems.length,1);assert.ok(r.problems[0].includes('RE-X'));
assert.equal(r.name,'Rohling_Steuerberater_2026-11.zip');
fs.writeFileSync(path.join(dir,'p.zip'),r.zip);
const names=execFileSync('python3',['-I','-c',"import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print('\\n'.join(sorted(z.namelist())));print(z.read('LIESMICH.txt').decode('utf-8'))",path.join(dir,'p.zip')],{encoding:'utf-8'});
assert.ok(names.includes('Monatsuebersicht_2026-11.pdf')&&names.includes('Buchungen_2026-11.csv')&&names.includes('LIESMICH.txt'));
assert.equal((names.match(/Rechnungen\/Rechnung_/g)||[]).length,2);assert.ok(names.includes('Nicht enthalten')&&names.includes('RE-X'));
// Leerer Monat und ungültiger Monat
const leer=S.build({...db,finance:[]},'2026-10',{CncBelege:B,CncFirma:F,jsPDF,fonts,today:'2026-12-04'});assert.equal(leer.invoices,0);assert.ok(leer.zip.length>500);
assert.throws(()=>S.build(db,'2026-13',{CncBelege:B,CncFirma:F,jsPDF,fonts}),/Monat/);
console.log('PASS: Paket B Steuerberater-ZIP (ZIP gültig, CSV, Rechnungen, Fehlerliste).');
