const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..');
// kein alter Name mehr im Quelltext (außer ausdrücklich in Tests)
const skip=new Set(['node_modules','vendor','tests','.git','docs']);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>skip.has(e.name)?[]:e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
for(const f of walk(root).filter(f=>/\.(html|js|cjs|css|md|sql|py|json|webmanifest|svg)$/.test(f))){const t=fs.readFileSync(f,'utf8');assert.ok(!/CNC[ -]?OS\b/i.test(t.replace(/cncos/gi,'')),'alter Name in '+path.relative(root,f))}
// Alte gespeicherte App-Namen werden automatisch zu Rohling
const B=require('../belege.js'),F=require('../firma.js'),St=require('../stammdaten.js'),P=require('../pdf-engine.js'),{jsPDF}=require('../vendor/jspdf-4.2.1.min.js'),fonts=require('../vendor/pdf-fonts.js');
const db={settings:[{id:'cncos-document-profile',documentProfile:{appName:'CNC OS',company:'Muster GmbH',contact:'Weg 1\n39049 Sterzing',taxId:'IT1',iban:'IT0',payDays:'30',vatStd:'22'}}],customers:[],orders:[{id:'o1',number:'A-1',title:'Teil',qty:1,price:50,customer:'K'}],finance:[]};
assert.equal(St.profile(db).appName,'Rohling');assert.equal(P.profile(db).appName,'Rohling');assert.equal(B.profile(db).appName,'Rohling');
// PDFs enthalten den alten Namen nicht
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nm-')),txt=pdf=>{const f=path.join(dir,Math.random()+'.pdf');fs.writeFileSync(f,Buffer.from(pdf.output('arraybuffer')));return execFileSync('pdftotext',[f,'-'],{encoding:'utf-8'})};
const inv=B.createInvoice(db,db.orders[0],'2026-11-10'),m=B.model(db,'rechnung','o1',{today:'2026-12-04',invoiceId:inv.id}),t1=txt(B.render(m,{jsPDF,fonts}).pdf);
const rep=B.monthReport(F.monthLines(db,'2026-11'),B.profile(db),'2026-11',[],{jsPDF,fonts}),t2=txt(rep.pdf);
for(const t of[t1,t2]){assert.ok(!/CNC\s*-?OS/i.test(t));assert.ok(/Rohling|Muster GmbH/.test(t))}
assert.ok(t2.includes('Erstellt mit Rohling'));
console.log('PASS: Name Rohling (Quelltext, alte Profile, PDFs).');
{const B=require('../belege.js'),P=require('../pdf-engine.js'),St=require('../stammdaten.js');
for(const n of['CNC OS · DEMO','CNC OS · ÜBUNG','cnc-os','CNC OS']){const db={settings:[{id:'cncos-document-profile',documentProfile:{appName:n,company:'X'}}]};for(const M of[B,P,St])assert.ok(M.profile(db).appName.startsWith('Rohling'),n)}
assert.equal(St.profile({settings:[{id:'cncos-document-profile',documentProfile:{appName:'Meine Firma',company:'X'}}]}).appName,'Meine Firma');
console.log('PASS: auch Demo- und Übungsnamen werden zu Rohling.')}
