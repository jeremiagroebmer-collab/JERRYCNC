(function(root){'use strict';
const num=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))?Number(v):null;
const ym=d=>String(d||'').slice(0,7);
const addMonths=(key,n)=>{const [y,m]=key.split('-').map(Number),t=y*12+(m-1)+n;return Math.floor(t/12)+'-'+String(t%12+1).padStart(2,'0')};
const monthsBetween=(a,b)=>{const [y1,m1]=a.split('-').map(Number),[y2,m2]=b.split('-').map(Number);return (y2*12+m2)-(y1*12+m1)};
const recurring=f=>['Monatlich','Vierteljährlich','Jährlich'].includes(f.repeat);
const stepOf=f=>f.repeat==='Monatlich'?1:f.repeat==='Vierteljährlich'?3:12;
const net=f=>Math.max(0,num(f.amount)??0);
let defVat=22;const setDefaultVat=v=>{const n=Number(v);defVat=Number.isFinite(n)&&n>=0&&n<=30?n:22};
const vatRate=f=>{const v=num(f.vat);return v===null?(f.type==='Einnahme'?defVat:0):Math.max(0,v)};
const vatOf=f=>net(f)*vatRate(f)/100;
const gross=f=>net(f)+vatOf(f);
const isIncome=f=>f.type==='Einnahme';
const cancelled=f=>f&&f.status==='Storniert';
const live=db=>({...db,finance:(db.finance||[]).filter(f=>!cancelled(f))});
const isInvoice=f=>f&&f.docKind==='Rechnung'&&f.type==='Einnahme';
// Umsatzsteuer: normal ab Rechnungsdatum (fattura), auf Wunsch erst bei Zahlung (IVA per cassa)
function vatBasis(db){return (db.settings||[]).find(x=>x.id==='cncos-document-profile')?.documentProfile?.vatBasis==='cassa'?'cassa':'fattura'}
const invoiceMonth=f=>ym(f.invoiceDate||f.dueDate||f.date);
// Steueranteil eines Monats: bei „fattura“ zählen Rechnungen nach Rechnungsdatum, alles andere wie gebucht
function vatSplit(db){if(vatBasis(db)==='cassa')return {rest:db,inv:[]};const fin=(db.finance||[]).filter(f=>!cancelled(f));return {rest:{...db,finance:fin.filter(f=>!isInvoice(f))},inv:fin.filter(isInvoice)}}
const invoiceVat=(inv,key)=>inv.filter(f=>invoiceMonth(f)===key).reduce((s,f)=>s+vatOf(f),0);
// Kommt eine wiederkehrende Buchung im Monat key vor?
function occurs(f,key){if(!recurring(f))return false;const start=ym(f.date);if(!start)return false;const d=monthsBetween(start,key);return d>=0&&d%stepOf(f)===0}
// Beträge eines Monats. mode 'paid': nur Gebuchtes + Vorlagen; 'plan': alles Offene/Geplante + Vorlagen
function flows(db,key,mode,currentKey){db=live(db);const r={inNet:0,outNet:0,inGross:0,outGross:0,vatIn:0,vatOut:0};const temps=(db.finance||[]).filter(recurring);const same=(a,b)=>a.type===b.type&&String(a.title||'').trim()!==''&&String(a.title).trim().toLowerCase()===String(b.title||'').trim().toLowerCase();for(const f of db.finance||[]){let hit=false;if(recurring(f))hit=occurs(f,key);else{if(temps.some(t=>same(t,f)&&occurs(t,key)))continue;const d=ym(f.date);if(mode==='paid')hit=d===key&&f.status==='Bezahlt';else hit=f.status!=='Bezahlt'&&!!d&&(d===key||(key===currentKey&&d<key))}if(!hit)continue;if(isIncome(f)){r.inNet+=net(f);r.inGross+=gross(f);r.vatIn+=vatOf(f)}else{r.outNet+=net(f);r.outGross+=gross(f);r.vatOut+=vatOf(f)}}
return r}
const debtRates=(db,key)=>(db.debts||[]).filter(d=>(num(d.balance)??0)>0&&(!key||!d.endDate||ym(d.endDate)>=key)).reduce((s,d)=>s+Math.max(0,num(d.payment)??0),0);
const debtTotal=db=>(db.debts||[]).reduce((s,d)=>s+Math.max(0,num(d.balance)??0),0);
// Feste Kosten pro Monat (netto): wiederkehrende Ausgaben + Kreditraten
function fixedPerMonth(db,today){let s=0;for(const f of db.finance||[])if(recurring(f)&&!isIncome(f))s+=net(f)/stepOf(f);const k=today?ym(today):null;return {costs:s,rates:debtRates(db,k),total:s+debtRates(db,k)}}
// Umsatzsteuer-Rücklage für das laufende Quartal (aus gebuchten Beträgen)
function vatReserve(db,today){const cur=ym(today),mo=Number(today.slice(5,7)),q0=Math.floor((mo-1)/3)*3+1,start=today.slice(0,4)+'-'+String(q0).padStart(2,'0');const from=(mo===q0&&Number(today.slice(8,10))<=10)?addMonths(start,-3):start;const sp=vatSplit(db);let due=0;for(let k=from;k<=cur;k=addMonths(k,1)){const f=flows(sp.rest,k,'paid');due+=f.vatIn-f.vatOut+invoiceVat(sp.inv,k)}return Math.max(0,due)}
function balance(db){const e=(db.settings||[]).find(s=>String(s.title||'').trim().toLowerCase()==='kontostand');if(!e)return null;const v=num(String(e.value??'').replace(',','.'));return v===null?null:{value:v,date:e.notes||''}}
// Umsatzsteuer-Zahlung. Modi: IT-Q Italien vierteljährlich (16.5., 20.8., 16.11., 16.3. mit 1 % Zuschlag außer März), IT-M Italien monatlich (16. des Folgemonats), DE-Q Deutschland vierteljährlich (10. Jan/Apr/Jul/Okt)
function vatMode(db){const m=(db.settings||[]).find(x=>x.id==='cncos-document-profile')?.documentProfile?.vatMode;return ['IT-Q','IT-M','DE-Q'].includes(m)?m:'IT-Q'}
function vatOfMonth(db,k,cur){const sp=vatSplit(db),base=sp.rest;let r=flows(base,k,k<cur?'paid':'plan',cur),d=r.vatIn-r.vatOut;if(k===cur){const nr={...base,finance:(base.finance||[]).filter(x=>!recurring(x))},g=flows(nr,k,'paid');d+=g.vatIn-g.vatOut}return d+invoiceVat(sp.inv,k)}
// Welche Monate werden im Zahlmonat key abgerechnet, welcher Tag, welcher Zuschlag
function vatPlan(db,key){const mode=vatMode(db),mo=Number(key.slice(5,7));
 if(mode==='DE-Q')return [1,4,7,10].includes(mo)?{months:[-3,-2,-1].map(n=>addMonths(key,n)),day:10,rate:0}:null;
 if(mode==='IT-M')return {months:[addMonths(key,-1)],day:16,rate:0};
 if(mo===5||mo===8||mo===11)return {months:[-4,-3,-2].map(n=>addMonths(key,n)),day:mo===8?20:16,rate:0.01};
 if(mo===3)return {months:[-5,-4,-3].map(n=>addMonths(key,n)),day:16,rate:0};
 return null}
const vatPayDay=(db,key)=>vatPlan(db,key)?.day||10;
function vatDue(db,key,cur,today){const p=vatPlan(db,key);if(!p)return 0;if(key===cur&&Number(today.slice(8,10))>p.day)return 0;let d=0;for(const k of p.months)d+=vatOfMonth(db,k,cur);return d>0?d*(1+p.rate):0}
function forecast(db,today,start,months=3){const cur=ym(today);let bal=start;const rows=[];for(let i=0;i<months;i++){const key=addMonths(cur,i),f=flows(db,key,'plan',cur),rates=debtRates(db,key),vat=vatDue(db,key,cur,today),inflow=f.inGross,outflow=f.outGross+rates+vat;bal=bal===null?null:bal+inflow-outflow;rows.push({key,inflow,outflow,vat,end:bal})}return rows}
// margin: Anteil (0..1) aus Aufträgen mit bekanntem Erlös und Plankosten
function breakEven(db,margin,today){const fx=fixedPerMonth(db,today);return {...fx,revenue:margin&&margin>0?fx.total/margin:null}}
const clampDay=(k,day)=>{const [y,m]=k.split('-').map(Number),dim=new Date(Date.UTC(y,m,0)).getUTCDate();return k+'-'+String(Math.min(Number(day),dim)).padStart(2,'0')};
function nextDue(f,today){const d=String(f.date||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return null;const done=String(f.lastDone||'').slice(0,10);if(!recurring(f))return done?null:d;let k=ym(d),day=d.slice(8,10),cand=clampDay(k,day),g=0;while(g++<600&&((done&&cand<=done)||(!done&&cand<today))){k=addMonths(k,stepOf(f));cand=clampDay(k,day)}return cand}
function deadlines(db,today,days=60){const limit=new Date(today+'T12:00:00Z');limit.setUTCDate(limit.getUTCDate()+days);const lim=limit.toISOString().slice(0,10);return (db.deadlines||[]).map(f=>{const due=nextDue(f,today);if(!due)return null;const diff=Math.round((new Date(due+'T12:00:00Z')-new Date(today+'T12:00:00Z'))/86400000);return {f,due,diff,level:diff<0?'over':diff<=14?'soon':'ok'}}).filter(x=>x&&(x.diff<0||x.due<=lim)).sort((a,b)=>a.due.localeCompare(b.due))}
function backupAge(iso,today){if(!iso)return null;const t=new Date(iso);if(!Number.isFinite(+t))return null;return Math.floor((new Date(today+'T12:00:00Z')-t)/86400000)}
const wageMissing=db=>!(db.finance||[]).some(f=>recurring(f)&&!isIncome(f)&&/lohn|gehalt|entnahme|unternehmerlohn/i.test(String(f.title||'')));
const noVat=db=>(db.finance||[]).filter(f=>num(f.vat)===null&&f.type==='Ausgabe'&&net(f)>0).length;
const openPayables=db=>(db.finance||[]).filter(f=>f.type==='Ausgabe'&&f.status==='Offen'&&!recurring(f)).reduce((s,f)=>s+gross(f),0);
// Wochenvorschau: einzelne Ereignisse mit Datum, Wochen ab heute. Kreditraten gelten zum Monatsersten, Umsatzsteuer am 10.
function weekly(db,today,start,weeks=10){
 const day0=new Date(today+'T12:00:00Z'),iso=d=>d.toISOString().slice(0,10),end=new Date(day0);end.setUTCDate(end.getUTCDate()+weeks*7-1);const last=iso(end);
 const ev=[],cur=ym(today),temps=(db.finance||[]).filter(recurring);
 const same=(a,b)=>a.type===b.type&&String(a.title||'').trim()!==''&&String(a.title).trim().toLowerCase()===String(b.title||'').trim().toLowerCase();
 const push=(date,amt,label)=>{if(date>last||!amt)return;ev.push({date:date<today?today:date,amt,label})};
 for(let k=cur;k<=ym(last);k=addMonths(k,1)){
  for(const f of db.finance||[]){
   if(recurring(f)){if(!occurs(f,k))continue;const d=clampDay(k,String(f.date).slice(8,10));if(d>=today)push(d,isIncome(f)?gross(f):-gross(f),f.title||'Regelmäßig');continue}
   if(f.status==='Bezahlt'||cancelled(f)||!/^\d{4}-\d{2}-\d{2}$/.test(String(f.date||'')))continue;
   if(ym(f.date)!==k&&!(k===cur&&f.date<today))continue;
   if(temps.some(t=>same(t,f)&&occurs(t,ym(f.date))))continue;
   push(f.date,isIncome(f)?gross(f):-gross(f),f.title||'Buchung');
  }
  const rate=debtRates(db,k);if(rate>0){const d=k+'-01';if(d>=today)push(d,-rate,'Kreditraten')}
  const vat=vatDue(db,k,cur,today);if(vat>0){const d=k+'-'+String(vatPayDay(db,k)).padStart(2,'0');if(d>=today)push(d,-vat,'Umsatzsteuer')}
 }
 const rows=[];let bal=start;
 for(let i=0;i<weeks;i++){const from=new Date(day0);from.setUTCDate(from.getUTCDate()+i*7);const to=new Date(from);to.setUTCDate(to.getUTCDate()+6);const a=iso(from),b=iso(to);
  const items=ev.filter(e=>e.date>=a&&e.date<=b),inflow=items.filter(e=>e.amt>0).reduce((s,e)=>s+e.amt,0),outflow=-items.filter(e=>e.amt<0).reduce((s,e)=>s+e.amt,0);
  bal=bal===null?null:bal+inflow-outflow;rows.push({from:a,to:b,inflow,outflow,end:bal,items})}
 return rows;
}
// Alle Buchungen eines Monats für den Steuerberater (bezahlt + regelmäßige Vorlagen)
function monthLines(db,key){
 const accrual=vatBasis(db)==='fattura',temps=(db.finance||[]).filter(recurring),out=[];
 const same=(a,b)=>a.type===b.type&&String(a.title||'').trim()!==''&&String(a.title).trim().toLowerCase()===String(b.title||'').trim().toLowerCase();
 for(const x of db.finance||[]){
  let line=null;
  if(cancelled(x))continue;
  if(recurring(x)){if(occurs(x,key))line={date:clampDay(key,String(x.date).slice(8,10)),status:'regelmäßig'}}
  else if(accrual&&isInvoice(x)){if(invoiceMonth(x)===key)line={date:x.invoiceDate||x.date,status:x.status==='Bezahlt'?'bezahlt':'offen (Steuer fällig)'}}
  else if(ym(x.date)===key&&x.status==='Bezahlt'&&!temps.some(t=>same(t,x)&&occurs(t,key)))line={date:x.date,status:'bezahlt'};
  if(!line)continue;
  out.push({...line,number:x.number||'',title:x.title||'',type:x.type,net:net(x),vat:vatOf(x),gross:gross(x),rate:vatRate(x)});
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date));
}
const api={vatBasis,cancelled,setDefaultVat,vatMode,monthLines,weekly,wageMissing,noVat,openPayables,num,ym,addMonths,recurring,net,vatOf,gross,flows,fixedPerMonth,debtRates,debtTotal,vatReserve,balance,forecast,breakEven,nextDue,deadlines,backupAge};
if(typeof module!=='undefined')module.exports=api;root.CncFirma=api;
})(typeof window!=='undefined'?window:globalThis);
