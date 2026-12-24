/* Rohling Gesellschafter-Konto für die OHG: Anteile, Einlagen, Entnahmen, Arbeitsstunden,
   Gewinnverteilung und Rücklage für Steuer und INPS. Reine Funktionen, ohne Oberfläche.
   Rechenhilfe, kein Steuerrat: die Regeln stehen im Gesellschaftsvertrag. */
(function(root){
'use strict';
const ID='cncos-partners';
const KINDS={einlage:'Einlage',entnahme:'Entnahme',stunden:'Arbeitsstunden'};
const list=v=>Array.isArray(v)?v:[];
const r2=n=>Math.round(n*100)/100;
const day=d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d||''))&&!Number.isNaN(Date.parse(d+'T12:00:00Z'));
const uid=p=>p+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);
function row(db){return list(db&&db.settings).find(x=>x&&x.id===ID)||null}
function get(db){const r=row(db)||{};return {partners:list(r.partners),entries:list(r.entries),hourRate:Number(r.hourRate)||0,reservePct:Number.isFinite(Number(r.reservePct))&&r.reservePct!==''&&r.reservePct!==null&&r.reservePct!==undefined?Number(r.reservePct):40}}
function ensure(db){db.settings=list(db.settings);let r=row(db);if(!r){r={id:ID,number:'GESELLSCHAFTER',title:'Gesellschafter-Konto',partners:[],entries:[],hourRate:0,reservePct:40};db.settings.push(r)}r.partners=list(r.partners);r.entries=list(r.entries);return r}
function num(v){const n=Number(String(v===undefined||v===null?'':v).trim().replace(/\s/g,'').replace(',','.'));return String(v===undefined||v===null?'':v).trim()===''?null:n}
function addPartner(db,{name,share}){
 const n=String(name||'').replace(/\s+/g,' ').trim();if(!n||n.length>60)throw Error('Bitte einen Namen mit höchstens 60 Zeichen eingeben.');
 const s=num(share);if(s===null||!Number.isFinite(s)||s<0||s>100)throw Error('Der Anteil muss zwischen 0 und 100 % liegen.');
 const r=ensure(db);if(r.partners.some(p=>p.name.toLowerCase()===n.toLowerCase()))throw Error('Diesen Gesellschafter gibt es schon.');
 const sum=r.partners.reduce((a,p)=>a+(Number(p.share)||0),0);if(sum+s>100.001)throw Error('Zusammen wären es '+r2(sum+s).toString().replace('.',',')+' %. Mehr als 100 % geht nicht.');
 const p={id:uid('ges'),name:n,share:r2(s)};r.partners.push(p);return p}
function removePartner(db,id){const r=ensure(db);if(r.entries.some(e=>e.partner===id))throw Error('Zu diesem Gesellschafter gibt es Buchungen. Bitte zuerst die Buchungen löschen.');const i=r.partners.findIndex(p=>p.id===id);if(i<0)throw Error('Gesellschafter nicht gefunden.');r.partners.splice(i,1)}
function addEntry(db,{partner,kind,date,value,note}){
 const r=ensure(db);if(!r.partners.some(p=>p.id===partner))throw Error('Bitte einen Gesellschafter wählen.');
 if(!Object.hasOwn(KINDS,kind))throw Error('Unbekannte Buchungsart.');if(!day(date))throw Error('Bitte ein gültiges Datum wählen.');
 const v=num(value);if(v===null||!Number.isFinite(v)||v<=0)throw Error(kind==='stunden'?'Bitte die Stunden als Zahl über 0 eingeben.':'Bitte einen Betrag über 0 eingeben.');
 if(kind==='stunden'&&v>400)throw Error('Mehr als 400 Stunden in einer Buchung? Bitte aufteilen.');if(kind!=='stunden'&&v>10000000)throw Error('Der Betrag ist zu groß.');
 const e={id:uid('gb'),partner,kind,date,[kind==='stunden'?'hours':'amount']:r2(v),note:String(note||'').trim().slice(0,120)};r.entries.push(e);return e}
function removeEntry(db,id){const r=ensure(db),i=r.entries.findIndex(e=>e.id===id);if(i<0)throw Error('Buchung nicht gefunden.');r.entries.splice(i,1)}
function setRules(db,{hourRate,reservePct}){const r=ensure(db),h=num(hourRate),p=num(reservePct);
 if(h!==null&&(!Number.isFinite(h)||h<0||h>500))throw Error('Die Vergütung pro Stunde muss zwischen 0 und 500 € liegen.');
 if(p!==null&&(!Number.isFinite(p)||p<0||p>80))throw Error('Die Rücklage muss zwischen 0 und 80 % liegen.');
 r.hourRate=h===null?0:r2(h);r.reservePct=p===null?40:r2(p);return r}
// Gewinnverteilung eines Jahres. profit = Gewinn der OHG im Jahr (ohne Umsatzsteuer).
// Mit Vergütung pro Stunde: zuerst Stunden × Satz (gekürzt, wenn der Gewinn nicht reicht), Rest nach Anteilen. Verlust nur nach Anteilen.
function allocate(db,profit,year){
 const g=get(db),P=Number(profit)||0,y=String(year),inYear=e=>String(e.date||'').slice(0,4)===y;
 const sum=g.partners.reduce((a,p)=>a+(Number(p.share)||0),0),n=g.partners.length;
 const quota=p=>sum>0?(Number(p.share)||0)/sum:(n?1/n:0);
 const rows=g.partners.map(p=>{const es=g.entries.filter(e=>e.partner===p.id),ey=es.filter(inYear),s=(k,f)=>r2(ey.filter(e=>e.kind===k).reduce((a,e)=>a+(Number(e[f])||0),0));
  return {id:p.id,name:p.name,share:Number(p.share)||0,quota:quota(p),hours:s('stunden','hours'),einlagen:s('einlage','amount'),entnahmen:s('entnahme','amount'),einlagenGesamt:r2(es.filter(e=>e.kind==='einlage').reduce((a,e)=>a+(Number(e.amount)||0),0)),vorab:0}});
 const wanted=rows.reduce((a,x)=>a+x.hours*g.hourRate,0);
 const factor=P>0&&wanted>0?Math.min(1,P/wanted):0;
 for(const x of rows)x.vorab=r2(x.hours*g.hourRate*factor);
 const rest=P-rows.reduce((a,x)=>a+x.vorab,0);
 for(const x of rows){x.gewinn=r2(x.vorab+rest*x.quota);x.ruecklage=r2(Math.max(0,x.gewinn)*g.reservePct/100);x.saldo=r2(x.einlagen+x.gewinn-x.entnahmen);x.frei=r2(Math.max(0,x.gewinn)-x.ruecklage-x.entnahmen);x.ueberentnahme=x.entnahmen>Math.max(0,x.gewinn)-x.ruecklage+x.einlagen+0.005}
 const warnings=[];
 if(n&&Math.abs(sum-100)>0.001)warnings.push('Die Anteile ergeben zusammen '+r2(sum).toString().replace('.',',')+' % statt 100 %. Gerechnet wird im Verhältnis der Anteile.');
 if(factor>0&&factor<1)warnings.push('Der Gewinn reicht nicht für die volle Vergütung der Arbeitsstunden. Sie wurde für alle gleich gekürzt.');
 for(const x of rows)if(x.ueberentnahme)warnings.push(x.name+' hat mehr entnommen als Gewinnanteil abzüglich Rücklage und Einlagen.');
 return {year:y,profit:r2(P),hourRate:g.hourRate,reservePct:g.reservePct,rows,warnings,shareSum:r2(sum)};
}
// Gewinn eines Jahres aus den Finanzbuchungen: bezahlte Einnahmen minus bezahlte Ausgaben, ohne Steuer, bis einschließlich Monat upTo (JJJJ-MM).
function yearProfit(F,fdb,year,upTo){let s=0;for(let m=1;m<=12;m++){const k=year+'-'+String(m).padStart(2,'0');if(upTo&&k>upTo)break;const f=F.flows(fdb,k,'paid');s+=f.inNet-f.outNet}return r2(s)}
const api={ID,KINDS,get,ensure,addPartner,removePartner,addEntry,removeEntry,setRules,allocate,yearProfit};
if(typeof module!=='undefined')module.exports=api;
root.CncPartner=api;
})(typeof window!=='undefined'?window:globalThis);
