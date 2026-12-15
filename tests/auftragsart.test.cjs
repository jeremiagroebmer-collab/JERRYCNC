// Auftragsart: Leistungen wählen, Zusatzschritte, grober Arbeitsplan.
const assert=require('node:assert/strict'),A=require('../auftragsart.js');
const keys=s=>A.build(s).map(p=>p.key);
// CNC: Zuschnitt automatisch an, CAM vor dem Fräsen, Zuschnitt parallel zu CAM
{const b=A.build({services:['cam','cnc']}),by=Object.fromEntries(b.map(p=>[p.key,p]));
 assert.deepEqual(keys({services:['cam','cnc']}),['cam','saw','cnc','check','pack','ship']);
 assert.deepEqual(by.cnc.after.sort(),['cam','saw']);assert.equal(by.cnc.requiresProgram,true);assert.deepEqual(by.saw.after,[]);
 assert.equal(by.saw.runMin,3);assert.equal(by.saw.timeBasis,'piece');assert.equal(by.cnc.setupMin,30);}
// Material geliefert: kein Zuschnitt, auch wenn er angehakt wäre
assert.deepEqual(keys({services:['cnc'],materialSupplied:true,options:{saw:true}}),['cnc','check','pack','ship']);
// Nacharbeit wählbar, immer gleich gerechnet, sitzt nach der Fertigung
{const b=A.build({services:['print'],options:{finish:true}});assert.deepEqual(b.map(p=>p.key),['print','finish','check','pack','ship']);
 const f=b.find(p=>p.key==='finish');assert.deepEqual([f.setupMin,f.runMin,f.timeBasis,f.after],[5,2,'piece',['print']]);}
// Kombinationen: CAD + 3D-Druck, CAD + CAM + CNC
assert.deepEqual(A.build({services:['cad','print']}).find(p=>p.key==='print').after,['cad']);
assert.deepEqual(A.build({services:['cad','cam','cnc']}).find(p=>p.key==='cam').after,['cad']);
assert.deepEqual(A.build({services:['cad','cnc']}).find(p=>p.key==='cnc').after.sort(),['cad','saw'],'ohne CAM wartet die Fräse auf die Zeichnung');
// Nur Zeichnen: keine Fertigungs-Zusatzschritte, auch wenn welche übergeben werden
assert.deepEqual(keys({services:['cad'],options:{saw:true,check:true,ship:true}}),['cad']);
assert.equal(A.physical(['cad','cam']),false);
// Zeiten aus Details, Komma erlaubt; Fehler bei Unsinn und leerer Auswahl
{const b=A.build({services:['cad','cam','cnc'],details:{cadHours:'1,5',camHours:2,cncMin:'4,5',cncSetupMin:0,cncProcess:'Drehen'}});
 assert.equal(b[0].runMin,90);assert.equal(b.find(p=>p.key==='cam').runMin,120);const c=b.find(p=>p.key==='cnc');assert.deepEqual([c.title,c.runMin,c.setupMin],['Drehen',4.5,0]);}
assert.equal(A.build({services:['cnc']}).find(p=>p.key==='cnc').runMin,null,'ohne Angabe bleibt die Zeit offen');
assert.throws(()=>A.build({services:[]}),/mindestens eine Leistung/);
assert.throws(()=>A.build({services:['cad'],details:{cadHours:'-1'}}),/CAD-Stunden/);
// Vorschau und Kundenseite
assert.equal(A.preview({services:['cam','cnc'],options:{finish:true}}),'CAM-Programmierung + Zuschnitt → Fräsen → Nacharbeit → Prüfen → Verpacken → Versand');
assert.deepEqual(A.fromInquiry('cnc').services,['cam','cnc']);assert.deepEqual(A.fromInquiry('print').services,['print']);assert.equal(A.label({services:['cad','print']}),'CAD-Zeichnung + 3D-Druck');
// Plan ist gültig für den Workflow (keine Kreise, alle Vorgänger vorhanden)
{const W=require('../workflow.js');for(const s of [['cad'],['cnc'],['cad','cam','cnc'],['cad','print'],['print','cnc']]){const b=A.build({services:s,options:{finish:true}});W.validate(b.map(p=>({id:p.key,dependsOn:p.after})))}}
console.log('PASS: Auftragsart.');
{// Gemessene Zeiten lernen
const L=A.learn([{key:'saw',pieceMin:5,qty:10},{key:'saw',hours:(10+4*20)/60,qty:20,setupMin:10},{key:'saw',pieceMin:6,qty:3},{key:'saw',hours:9,planTime:true,qty:10},{key:'pack',hours:0.5},{key:'cnc',hours:3}]);
assert.strictEqual(L.saw.n,3);assert.strictEqual(L.saw.avg,5);assert.strictEqual(L.saw.current,3);assert.strictEqual(L.saw.diffPct,67);assert.strictEqual(L.saw.suggest,true);
assert.strictEqual(L.pack.avg,30);assert.strictEqual(L.pack.suggest,false);assert.ok(!L.cnc);
const L2=A.learn([{key:'check',pieceMin:1.05},{key:'check',pieceMin:1},{key:'check',pieceMin:0.95}]);assert.strictEqual(L2.check.suggest,false,'kleine Abweichung kein Vorschlag');
const own=A.adopt({finish:{setupMin:7,runMin:2}},'saw',5);assert.strictEqual(own.saw.runMin,5);assert.strictEqual(own.saw.setupMin,10);assert.strictEqual(own.finish.setupMin,7);assert.strictEqual(A.times(own).saw.runMin,5);
const own2=A.adopt(null,'ship',22);assert.strictEqual(A.times(own2).ship.runMin,22);assert.strictEqual(A.times(own2).ship.setupMin,0);
assert.throws(()=>A.adopt(null,'cnc',3));
console.log('PASS: Zeiten lernen');}
