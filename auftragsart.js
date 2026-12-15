/* Rohling Auftragsart: Was ist zu tun (CAD, CAM, CNC, 3D-Druck, kombinierbar) und welche Zusatzschritte (Zuschnitt, Nacharbeit, Prüfen, Verpacken, Versand)?
   Daraus entsteht der grobe Arbeitsplan. Reine Funktionen, ohne Oberfläche. */
(function(root){
'use strict';
// [Schlüssel, Name, kurze Erklärung]
const services=[
 ['cad','CAD-Zeichnung','Teil konstruieren oder Zeichnung erstellen'],
 ['cam','CAM-Programm','NC-Programm für die Fräse schreiben'],
 ['cnc','CNC-Fertigung','Fräsen oder Drehen an der Maschine'],
 ['print','3D-Druck','Teile auf dem Drucker herstellen']
];
// Zusatzschritte. Feste Standardzeiten: immer gleich gerechnet, im Arbeitsplan einzeln änderbar.
const options=[
 ['saw','Zuschnitt','Rohmaterial sägen. Aus, wenn der Kunde zugeschnittenes Material liefert.'],
 ['finish','Nacharbeit','Entgraten, Stützen entfernen, Kanten brechen'],
 ['check','Prüfen','Maße und Oberfläche kontrollieren'],
 ['pack','Verpacken',''],
 ['ship','Versand','Aus, wenn der Kunde abholt']
];
const standard=Object.freeze({
 saw:{setupMin:10,runMin:3,timeBasis:'piece'},
 finish:{setupMin:5,runMin:2,timeBasis:'piece'},
 check:{setupMin:5,runMin:1,timeBasis:'piece'},
 pack:{setupMin:0,runMin:15,timeBasis:'lot'},
 ship:{setupMin:0,runMin:10,timeBasis:'lot'},
 cncSetupMin:30,
 printSetupMin:10
});
const SKEYS=services.map(s=>s[0]),OKEYS=options.map(o=>o[0]);
const num=v=>{if(v===null||v===undefined||String(v).trim()==='')return null;const n=Number(String(v).replace(',','.'));return Number.isFinite(n)&&n>=0?n:NaN};
const physical=svc=>svc.includes('cnc')||svc.includes('print');
// Welche Zusatzschritte sind bei dieser Auswahl sinnvoll und standardmäßig an?
function available(svc){const p=physical(svc);return {saw:svc.includes('cnc'),finish:p,check:p,pack:p,ship:p}}
function defaults(svc,materialSupplied){const a=available(svc);return {saw:a.saw&&!materialSupplied,finish:false,check:a.check,pack:a.pack,ship:a.ship}}
// Bringt eine Auswahl in eine saubere Form. Nicht passende Zusatzschritte werden abgeschaltet.
function normalize(input){
 const i=input||{},svc=SKEYS.filter(k=>(i.services||[]).includes(k)),a=available(svc),ms=!!i.materialSupplied,given=i.options||null;
 const opt={};for(const k of OKEYS)opt[k]=!!a[k]&&(given&&k in given?!!given[k]:defaults(svc,ms)[k]);
 if(ms)opt.saw=false;
 const d=i.details||{},det={};
 for(const k of ['cadHours','camHours','cncMin','cncSetupMin','printMin'])det[k]=num(d[k]);
 det.cncProcess=d.cncProcess==='Drehen'?'Drehen':'Fräsen';
 det.cncMachineId=String(d.cncMachineId||'');det.printMachineId=String(d.printMachineId||'');
 return {services:svc,options:opt,materialSupplied:ms,details:det};
}
function check(sel){
 const s=normalize(sel);
 if(!s.services.length)throw Error('Bitte mindestens eine Leistung wählen: CAD, CAM, CNC oder 3D-Druck.');
 const labels={cadHours:'CAD-Stunden',camHours:'CAM-Stunden',cncMin:'Bearbeitungszeit pro Stück',cncSetupMin:'Rüstzeit',printMin:'Druckzeit pro Stück'};
 for(const k in labels)if(Number.isNaN(s.details[k]))throw Error(labels[k]+': bitte eine Zahl ab 0 eintragen.');
 return s;
}
// Grober Arbeitsplan: Liste von Schritten mit Schlüssel, Name, Zeiten und Vorgängern (als Schlüssel).
// Eigene Standardzeiten (aus den Einstellungen) über die festen Werte legen. Ungültige Werte werden ignoriert.
function times(own){const o=own||{},ok=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0,t={};for(const k of ['saw','finish','check','pack','ship']){const x=o[k]||{};t[k]={setupMin:ok(x.setupMin)?Number(x.setupMin):standard[k].setupMin,runMin:ok(x.runMin)?Number(x.runMin):standard[k].runMin,timeBasis:standard[k].timeBasis}}t.cncSetupMin=ok(o.cncSetupMin)?Number(o.cncSetupMin):standard.cncSetupMin;t.printSetupMin=ok(o.printSetupMin)?Number(o.printSetupMin):standard.printSetupMin;return t}
function build(sel,own){
 const T=times(own),s=check(sel),d=s.details,has=k=>s.services.includes(k),on=k=>s.options[k],out=[];
 const add=(key,title,kind,t,after,extra)=>{out.push({key,title,kind,setupMin:t.setupMin,runMin:t.runMin,timeBasis:t.timeBasis,after:after.filter(Boolean),...(extra||{})});return key};
 const cad=has('cad')?add('cad','CAD-Zeichnung','CAD-Konstruktion',{setupMin:0,runMin:d.cadHours===null?null:Math.round(d.cadHours*60),timeBasis:'lot'},[],{office:true}):null;
 const cam=has('cam')?add('cam','CAM-Programmierung','CAM-Programmierung',{setupMin:0,runMin:d.camHours===null?null:Math.round(d.camHours*60),timeBasis:'lot'},[cad],{office:true}):null;
 const saw=has('cnc')&&on('saw')?add('saw','Zuschnitt','Sägen',T.saw,[]):null;
 const prod=[];
 if(has('cnc'))prod.push(add('cnc',d.cncProcess,d.cncProcess,{setupMin:d.cncSetupMin===null?T.cncSetupMin:d.cncSetupMin,runMin:d.cncMin,timeBasis:'piece'},[cam||cad,saw],{requiresProgram:!!cam,machineId:d.cncMachineId,station:'cnc'}));
 if(has('print'))prod.push(add('print','3D-Druck','3D-Druck',{setupMin:T.printSetupMin,runMin:d.printMin,timeBasis:'piece'},[cad],{machineId:d.printMachineId,station:'print'}));
 let last=prod.length?prod:[cam||cad];
 for(const [k,title,kind] of [['finish','Nacharbeit','Entgraten'],['check','Prüfen','Prüfen'],['pack','Verpacken','Verpacken'],['ship','Versand','Versand']])if(on(k)){add(k,title,kind,T[k],last);last=[k]}
 return out;
}
// Kurzer Text für Vorschau und Übersicht, z. B. "CAD-Zeichnung → CAM-Programmierung + Zuschnitt → Fräsen → Prüfen".
function preview(sel,own){let steps;try{steps=build(sel,own)}catch(e){return ''}const done=new Set(),rows=[];let left=steps.slice();while(left.length){const ready=left.filter(p=>p.after.every(a=>done.has(a)));if(!ready.length)break;rows.push(ready.map(p=>p.title).join(' + '));ready.forEach(p=>done.add(p.key));left=left.filter(p=>!done.has(p.key))}return rows.join(' → ')}
function label(sel){const s=normalize(sel);return s.services.map(k=>services.find(x=>x[0]===k)[1]).join(' + ')}
// Aus einer Leistung der Kundenseite (cad, print, cnc) die Auswahl ableiten.
function fromInquiry(service){return normalize({services:service==='cad'?['cad']:service==='print'?['print']:service==='cnc'?['cam','cnc']:[]})}
// Gemessene Zeiten auswerten: samples = [{key, hours, pieceMin, qty, setupMin, planTime}] je abgeschlossenem Schritt.
// Planzeit-Buchungen zählen nicht (sie bestätigen nur die Schätzung). Vorschlag ab 3 Messungen und 15 % Abweichung.
function learn(samples,own){const T=times(own),acc={};for(const s of samples||[]){if(!s||s.planTime||!T[s.key]||!options.some(([k])=>k===s.key))continue;const t=T[s.key];let v=null;if(t.timeBasis==='piece'){const pm=Number(s.pieceMin),h=Number(s.hours),q=Number(s.qty);if(Number.isFinite(pm)&&pm>0)v=pm;else if(Number.isFinite(h)&&h>0&&q>0){const x=(h*60-(Number(s.setupMin)||0))/q;if(x>0)v=x}}else{const h=Number(s.hours);if(Number.isFinite(h)&&h>0)v=h*60}if(v===null)continue;(acc[s.key]=acc[s.key]||[]).push(v)}
const out={};for(const [k,vals] of Object.entries(acc)){const t=T[k],avg=Math.round(vals.reduce((a,b)=>a+b,0)/vals.length*10)/10,cur=t.timeBasis==='piece'?t.runMin:t.setupMin+t.runMin,diff=cur>0?Math.round((avg-cur)/cur*100):null;out[k]={avg,n:vals.length,current:cur,basis:t.timeBasis,diffPct:diff,suggest:vals.length>=3&&(diff===null||Math.abs(diff)>=15)}}return out}
// Vorschlag übernehmen: liefert neue eigene Zeiten (nur der eine Schlüssel ändert sich).
function adopt(own,key,avg){const T=times(own),r={};for(const [k] of options)r[k]={setupMin:T[k].setupMin,runMin:T[k].runMin};r.cncSetupMin=T.cncSetupMin;r.printSetupMin=T.printSetupMin;if(!r[key])throw Error('Unbekannter Schritt.');const v=Math.round(Number(avg)*10)/10;if(!Number.isFinite(v)||v<0)throw Error('Ungültige Zeit.');if(T[key].timeBasis==='piece')r[key].runMin=v;else r[key]={setupMin:0,runMin:v};return r}
const api={services,options,standard,times,available,defaults,normalize,check,build,preview,label,fromInquiry,physical,learn,adopt};
if(typeof module!=='undefined')module.exports=api;
root.CncAuftragsart=api;
})(typeof window!=='undefined'?window:globalThis);
