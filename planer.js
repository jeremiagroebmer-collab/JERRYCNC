/* Rohling Maschinen-Planer: Was kostet eine geplante Maschine pro Stunde, und wie viele Stunden im Jahr müssen verkauft werden? Reine Funktionen, ohne Oberfläche. */
(function(root){
'use strict';
const num=v=>{if(v===null||v===undefined||v==='')return null;const n=Number(String(v).replace(',','.'));return Number.isFinite(n)?n:null};
const r2=n=>Math.round(n*100+1e-9)/100;
// Felder: [Name, Beschriftung, Hinweis, Standardwert]
const fields=[
 ['title','Name der geplanten Maschine','z. B. 3D-Drucker oder Fräse',''],
 ['purchase','Kaufpreis (€)','',''],
 ['lifeYears','Abschreibung über (Jahre)','Wie lange hält sie, bis sie ersetzt wird?','8'],
 ['annualHours','Verkaufte Stunden pro Jahr','Ehrlich schätzen. 1500 h sind schon sehr viel.','1000'],
 ['maintenanceYear','Wartung und Ersatzteile pro Jahr (€)','','0'],
 ['power','Leistungsaufnahme (W)','Durchschnitt beim Arbeiten','0'],
 ['electricity','Strompreis (€/kWh)','','0.30'],
 ['overheadHour','Raum und Verwaltung pro Stunde (€)','Anteil an Miete, Versicherung, Internet','0'],
 ['laborHour','Bediener pro Stunde (€)','0 = ihr arbeitet ohne Lohn','0'],
 ['debt','Kredit für die Maschine (€)','0 = ohne Kredit','0'],
 ['debtInterest','Zinssatz des Kredits (% pro Jahr)','','0'],
 ['fixedMonth','Weitere feste Kosten pro Monat (€)','z. B. Platz, den nur diese Maschine braucht','0'],
 ['sell','Verkaufspreis pro Stunde (€)','Was ihr dem Kunden pro Maschinenstunde berechnet','']
];
const defaults=()=>Object.fromEntries(fields.map(f=>[f[0],f[3]]));
// Gerundete Budgetannahmen, kein bestätigter Bestellpreis.
const x1Budget=Object.freeze([['Flood Ultimate Bundle',5250],['MPG-Handrad',120],['Versandreserve (Italien)',370],['Reserve für Einrichtung und Zubehör',260]].map(Object.freeze));
const x1=()=>({...defaults(),title:'ToolDance X1 · Flood Ultimate + Handrad',purchase:x1Budget.reduce((sum,[,amount])=>sum+amount,0),lifeYears:5,annualHours:250,maintenanceYear:250,power:1200,electricity:0.30,overheadHour:5,laborHour:25});

function clean(input){
 const i={...defaults(),...input},o={title:String(i.title||'').trim()};
 for(const [k] of fields){if(k==='title')continue;o[k]=num(i[k])}
 return o;
}
// Rechnet alles aus. Wirft einen Fehler mit deutschem Text, wenn eine Angabe fehlt oder unsinnig ist.
function plan(input){
 const m=clean(input),need=['purchase','lifeYears','annualHours'];
 for(const k of need)if(m[k]===null)throw Error('Bitte '+fields.find(f=>f[0]===k)[1]+' eintragen.');
 for(const [k] of fields){if(k==='title'||m[k]===null)continue;if(m[k]<0)throw Error('Keine negativen Werte eintragen: '+fields.find(f=>f[0]===k)[1]+'.')}
 if(m.lifeYears<=0||m.annualHours<=0)throw Error('Abschreibungsjahre und Stunden pro Jahr müssen größer als 0 sein.');
 const z=k=>m[k]||0,h=m.annualHours;
 const parts=[
  ['Abschreibung',z('purchase')/z('lifeYears')/h],
  ['Wartung und Ersatzteile',z('maintenanceYear')/h],
  ['Strom',z('power')/1000*z('electricity')],
  ['Raum und Verwaltung',z('overheadHour')],
  ['Bediener',z('laborHour')],
  ['Zinsen',z('debt')*z('debtInterest')/100/h]
 ].map(([label,value])=>({label,value:r2(value)}));
 const rate=r2(parts.reduce((a,p)=>a+p.value,0));
 const fixedYear=z('purchase')/z('lifeYears')+z('maintenanceYear')+z('debt')*z('debtInterest')/100+z('fixedMonth')*12;
 const variableHour=z('power')/1000*z('electricity')+z('overheadHour')+z('laborHour');
 const out={input:m,parts,rate,fixedYear:r2(fixedYear),variableHour:r2(variableHour),costYear:r2(rate*h+z('fixedMonth')*12)};
 if(m.sell!==null&&m.sell>0){
  out.margin=r2(m.sell-rate);
  out.profitYear=r2(m.sell*h-out.costYear);
  const net=m.sell-variableHour;
  out.breakEvenHours=net>0?Math.ceil(fixedYear/net):null;
  out.breakEvenShare=out.breakEvenHours===null?null:Math.round(out.breakEvenHours/h*100);
  out.breakEvenMonthly=out.breakEvenHours===null?null:Math.ceil(out.breakEvenHours/12);
 }
 return out;
}
// Werte für einen neuen Maschinen-Eintrag in der App (gleiche Felder wie in Maschinenkosten)
function toMachine(input){
 const p=plan(input),m=p.input;
 return {title:m.title||'Geplante Maschine',type:'',status:'Verfügbar',purchase:m.purchase,debt:m.debt||0,debtInterest:m.debtInterest||0,power:m.power||0,electricity:m.electricity??0.3,lifeYears:m.lifeYears,annualHours:m.annualHours,maintenanceYear:m.maintenanceYear||0,overheadHour:m.overheadHour||0,laborHour:m.laborHour||0,rate:null,notes:'Aus dem Maschinen-Planer übernommen. Prüfen, ob die Werte stimmen.'};
}
const api={fields,defaults,plan,toMachine,x1,x1Budget};
if(typeof module!=='undefined')module.exports=api;
root.CncPlaner=api;
})(typeof window!=='undefined'?window:globalThis);
