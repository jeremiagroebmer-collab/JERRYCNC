// Werkzeugprüfung: Länge mit Spannzange, Löschsperren für Werkzeug, Komplettwerkzeug und Maschine.
const vm=require('node:vm'),assert=require('node:assert/strict'),T=require('../tooling.js');
const machine={id:'ma',title:'Fräse',spindle:'SK40'};
const chuck={id:'c',role:'Aufnahme/Futter',system:'Spannzangenfutter',inKind:'Maschinenkegel',inSize:'SK40',outKind:'ER-Spannsystem',outSize:'ER32',projection:70,qty:1};
const collet={id:'z',role:'Spannmittel',system:'Spannzange',inKind:'ER-Spannsystem',inSize:'ER32',outKind:'Zylinderschaft',minDiameter:11,maxDiameter:12,acceptShaft:'glatt',qty:1};
const mill={id:'f',role:'Schneidwerkzeug',inKind:'Zylinderschaft',inSize:'12',shaftType:'glatt',diameter:12,totalLength:75,projection:40,qty:2};
const asm={id:'a',machineId:'ma',components:[{id:'c',qty:1},{id:'z',qty:1},{id:'f',qty:1}]};
const tdb={machines:[machine],tools:[chuck,collet,mill],toolassemblies:[asm]};
assert.equal(T.chain(tdb,asm).complete,true);
assert.equal(T.length(tdb,asm).value,110,'Spannzange ohne Angabe verlängert nicht');
assert.equal(T.length(tdb,{...asm,stickout:35}).value,105,'Ausspannlänge ersetzt den Längenbeitrag des Fräsers');
assert.equal(T.length({...tdb,tools:[chuck,{...collet,projection:2},mill]},asm).value,112,'eingetragener Wert der Spannzange zählt');
assert.equal(T.length({...tdb,tools:[{...chuck,projection:null},collet,mill]},asm).value,null,'fehlender Wert am Futter bleibt unbekannt');
assert.deepEqual(T.balance(tdb,mill),{total:2,used:1,free:1,short:0});

const html=require('./quelle.cjs')(),source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const storage=new Map([['cncos_demo_cleanup_v1','1']]),el=new Map(),element=id=>{if(!el.has(id))el.set(id,{innerHTML:'',textContent:'',style:{},append(){},appendChild(){},insertAdjacentHTML(){},querySelectorAll(){return []}});return el.get(id)};
const notes=[];
const sb={CncPack:require('../speicher.js'),CncWorkflow:require('../workflow.js'),CncDisciplines:require('../disciplines.js'),CncGuide:require('../app-guide.js'),CncStock:require('../inventory-model.js'),CncTooling:T,CncIcons:require('../icons.js'),console,Date,Intl,URL,Blob,structuredClone,crypto:require('node:crypto').webcrypto,setTimeout(){},clearTimeout(){},alert:m=>notes.push(m),confirm:()=>true,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},document:{getElementById:element,createElement:()=>({style:{}}),addEventListener(){}},window:{addEventListener(){}},location:{hash:'',href:'https://example.com/'}};
vm.createContext(sb);
vm.runInContext(source.slice(0,source.indexOf('// Workspace enhancements share'))+`
globalThis.t={deleteRecord,setDB(data){db=Object.fromEntries(keys.map(k=>[k,structuredClone(data[k]||[])]))},getDB(){return db},quiet(){toast=(m,f)=>{globalThis.lastUndo=f};notify=m=>globalThis.__notes.push(m);render=()=>{}}};})();`,sb);
sb.__notes=notes;const a=sb.t;a.quiet();
const order=(x={})=>({id:'o',number:'CNC-1',title:'Teil',status:'In Fertigung',...x});
// Werkzeug in Kalkulation oder Arbeitsplan: nicht löschbar
a.setDB({tools:[{...mill,id:'x'}],orders:[order({quoteTools:[{id:'x',qty:1}]})]});a.deleteRecord('tools','x');assert.equal(a.getDB().tools.length,1);
a.setDB({tools:[{...mill,id:'x'}],orders:[order()],planning:[{id:'p',order:'CNC-1',toolIds:['x']}]});a.deleteRecord('tools','x');assert.equal(a.getDB().tools.length,1);
a.setDB({tools:[{...mill,id:'x'}],orders:[order()]});a.deleteRecord('tools','x');assert.equal(a.getDB().tools.length,0,'unbenutztes Werkzeug lässt sich löschen');
// Komplettwerkzeug in offenem Auftrag: nicht löschbar; in abgeschlossenem: Verweise werden aufgeräumt und beim Rückgängig wiederhergestellt
a.setDB({...tdb,orders:[order({assemblyIds:['a']})]});a.deleteRecord('toolassemblies','a');assert.equal(a.getDB().toolassemblies.length,1);
a.setDB({...tdb,orders:[order({status:'Bezahlt',assemblyIds:['a']})]});a.deleteRecord('toolassemblies','a');
assert.equal(a.getDB().toolassemblies.length,0);assert.deepEqual([...a.getDB().orders[0].assemblyIds],[]);
sb.lastUndo();assert.deepEqual([...a.getDB().orders[0].assemblyIds],['a']);assert.equal(a.getDB().toolassemblies.length,1);
// Maschine mit aufgebauten Komplettwerkzeugen: nicht löschbar
a.setDB(tdb);a.deleteRecord('machines','ma');assert.equal(a.getDB().machines.length,1);
assert.equal(notes.length,4);
console.log('PASS: Werkzeugprüfung (Länge mit Spannzange, Löschsperren für Werkzeug, Komplettwerkzeug und Maschine).');
// Wendeschneidplatte: Standzeit je Ecke
assert.equal(T.lifePerPiece({role:'Wendeschneidplatte',life:25,edges:4}),100);
assert.equal(T.lifePerPiece({role:'Wendeschneidplatte',life:25}),25,'ohne Angabe eine Ecke');
assert.equal(T.lifePerPiece({role:'Schneidwerkzeug',life:90,edges:4}),90,'Ecken nur bei Wendeplatten');
assert.equal(T.lifePerPiece({role:'Wendeschneidplatte',life:25,edges:4},10),40,'Standzeit aus der Kalkulation hat Vorrang');
assert.equal(require('../blaetter.js').toolWear({tools:[{role:'Wendeschneidplatte',life:25,edges:4,usedMin:90,title:'P'}]})[0].pct,90);
console.log('PASS: Wendeschneidplatten-Standzeit je Ecke.');
// Spannzange: ER-Form mit Normmaßen (ISO 15488)
{const K=require('../werkzeugskizze.js');const d=K.draw({toolKind:'Spannzange',componentType:'Spannzange',role:'Spannmittel',interface:'ER32',minDiameter:11,maxDiameter:12},'collet');
 const r=Object.fromEntries(d.rows.map(x=>[x.key,x.value]));
 require('node:assert/strict').equal(r.outerDiameter,'33 mm (ER32)');require('node:assert/strict').equal(r.totalLength,'40 mm (Norm ER32)');require('node:assert/strict').equal(r.minDiameter,'11–12 mm');
 require('node:assert/strict').match(d.svg,/30°/);
 const own=K.draw({toolKind:'Spannzange',componentType:'Spannzange',interface:'ER16',minDiameter:6,totalLength:27},'collet');require('node:assert/strict').equal(own.rows.find(x=>x.key==='totalLength').value,'27 mm');
 console.log('PASS: Spannzange ER-Zeichnung.')}
