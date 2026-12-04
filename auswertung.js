(function(root){'use strict';
/* Rohling: Abbezahlung, Monatsprognose und Steuerberater-Übersicht.
   Reine Rechenfunktionen ohne Zugriff auf die Oberfläche. Es werden keine Zahlen erfunden:
   fehlt eine Angabe, steht das Ergebnis auf null und im PDF "offen". */
const num=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))?Number(v):null;
const day=v=>/^\d{4}-\d{2}-\d{2}/.test(String(v||''))?String(v).slice(0,10):'';
const dayNum=d=>Math.floor(new Date(d+'T12:00:00Z').getTime()/86400000);
const addMonths=(key,n)=>{const [y,m]=key.split('-').map(Number),t=y*12+(m-1)+n;return Math.floor(t/12)+'-'+String(t%12+1).padStart(2,'0')};
const r2=n=>Math.round(n*100+1e-9)/100;
const SCEN=[['expected','Erwartet'],['better','Besser'],['worse','Schlechter']];

/* input: {today, windowMonths, spread, machines:[{id,title,purchase,debt,debtInterest,lifeYears,annualHours}],
           orders:[{date,machineId,revenue,cost,hours}]}  (revenue/cost = null wenn unbekannt) */
function payback(input){
 const today=input.today,win=input.windowMonths||12,spread=input.spread??0.25,from=addMonths(today.slice(0,7),-win)+today.slice(7);
 const factor={expected:1,better:1+spread,worse:Math.max(0,1-spread)};
 const known=o=>num(o.revenue)!==null&&num(o.cost)!==null&&day(o.date);
 const priced=(input.orders||[]).filter(known);
 const span=(list)=>{if(!list.length)return 1;const first=list.map(o=>day(o.date)).sort()[0],start=first>from?first:from,d=dayNum(today)-dayNum(start);return Math.max(1,d/30.4375)};
 const machines=(input.machines||[]).map(m=>{
  const purchase=num(m.purchase),life=num(m.lifeYears),hoursYear=num(m.annualHours),debt=num(m.debt)>0?num(m.debt):0,ip=num(m.debtInterest)>0?num(m.debtInterest):0;
  const dep=purchase!==null&&life>0&&hoursYear>0?purchase/life/hoursYear:0;
  const all=priced.filter(o=>o.machineId===m.id),inWin=all.filter(o=>day(o.date)>=from);
  const contrib=o=>num(o.revenue)-num(o.cost)+(num(o.hours)||0)*dep;
  const cumAll=all.reduce((s,o)=>s+contrib(o),0),hoursAll=all.reduce((s,o)=>s+(num(o.hours)||0),0);
  const sp=span(inWin),monthly=inWin.reduce((s,o)=>s+contrib(o),0)/sp,monthlyHours=inWin.reduce((s,o)=>s+(num(o.hours)||0),0)/sp;
  const interest=debt*ip/100/12,capacity=hoursYear>0?hoursYear/12:null;
  const remaining=purchase===null?null:Math.max(0,purchase-Math.max(0,cumAll));
  const monthsFor=net=>remaining===null?null:remaining===0?0:net>0?remaining/net:null;
  const scenarios={};
  for(const [k] of SCEN){const net=monthly*factor[k]-interest;scenarios[k]={monthly:net,months:inWin.length?monthsFor(net):null}}
  const perHour=hoursAll>0?cumAll/hoursAll:null,potMonthly=capacity!==null&&perHour!==null?capacity*perHour-interest:null;
  return {id:m.id,title:m.title||'Maschine',purchase,remaining,orders:all.length,ordersInWindow:inWin.length,cumulative:cumAll,
   monthly,monthlyHours,utilization:capacity?monthlyHours/capacity:null,interest,debt,rateInterest:ip,scenarios,
   potential:{monthly:potMonthly,months:potMonthly===null?null:monthsFor(potMonthly)},
   missing:[purchase===null?'Kaufpreis':'',!(life>0)?'Abschreibungsdauer':'',!(hoursYear>0)?'Produktive Stunden pro Jahr':'',!all.length?'Aufträge mit Erlös und Kosten':''].filter(Boolean)};
 });
 const inWinAll=priced.filter(o=>day(o.date)>=from),sp=span(inWinAll);
 const revenue=inWinAll.reduce((s,o)=>s+num(o.revenue),0)/sp,cost=inWinAll.reduce((s,o)=>s+num(o.cost),0)/sp;
 const monthly={revenue,cost,result:revenue-cost,orders:inWinAll.length,scenarios:{}};
 for(const [k] of SCEN)monthly.scenarios[k]={revenue:revenue*factor[k],cost:cost*factor[k],result:(revenue-cost)*factor[k]};
 const withMachine=machines.filter(m=>m.purchase!==null);
 const rem=withMachine.reduce((s,m)=>s+m.remaining,0),total={purchase:withMachine.reduce((s,m)=>s+m.purchase,0),remaining:rem,scenarios:{}};
 for(const [k] of SCEN){const net=withMachine.reduce((s,m)=>s+m.scenarios[k].monthly,0);total.scenarios[k]={monthly:net,months:withMachine.length&&inWinAll.length?(rem===0?0:net>0?rem/net:null):null}}
 return {today,windowMonths:win,spread,machines,monthly,total,scenarios:SCEN.map(x=>x[0])};
}
const payDate=(today,months)=>months===null||months===undefined?null:addMonths(today.slice(0,7),Math.ceil(months));
function monthsText(m){if(m===null||m===undefined)return 'nicht erreichbar';if(m===0)return 'bereits abbezahlt';if(m>=1200)return 'über 100 Jahre';const y=Math.floor(m/12),mo=Math.ceil(m-y*12);return y>0?y+' J. '+(mo%12)+' Mon.':Math.max(1,Math.ceil(m))+' Mon.'}

/* Laufende Kosten nach Kategorie (netto, pro Monat). F = CncFirma. Kreditraten kommen als eigene Gruppe dazu. */
const STEP={'Monatlich':1,'Vierteljährlich':3,'Jährlich':12};
function costOverview(db,F,today){
 const by={};
 for(const f of db.finance||[]){if(f.type!=='Ausgabe'||!STEP[f.repeat])continue;const mo=F.net(f)/STEP[f.repeat],cat=String(f.category||'').trim()||'Ohne Kategorie';
  const g=by[cat]||(by[cat]={category:cat,monthly:0,items:[]});g.monthly+=mo;g.items.push({title:f.title||'Ohne Namen',monthly:mo,repeat:f.repeat,amount:F.net(f)})}
 const groups=Object.values(by).sort((x,y)=>y.monthly-x.monthly);
 const costs=groups.reduce((s,g)=>s+g.monthly,0),rates=F.debtRates(db,today?today.slice(0,7):null);
 return {groups,costs,rates,total:costs+rates,yearly:(costs+rates)*12};
}

/* Steuerberater-Übersicht. F = CncFirma. ctx: {today, company, vatLabel, orders:{count,revenue,cost,missing}, pay} */
function steuer(db,F,ctx){
 const today=ctx.today,cur=today.slice(0,7),year=today.slice(0,4);
 const eur=n=>n===null||n===undefined?'offen':(n<0?'-':'')+Math.abs(n).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' EUR';
 const dDE=d=>d?d.slice(8,10)+'.'+d.slice(5,7)+'.'+d.slice(0,4):'offen';
 const gaps=[],sections=[];
 const rows=[];let t={i:0,o:0,v:0,w:0};
 for(let k=year+'-01';k<=cur;k=addMonths(k,1)){const f=F.flows(db,k,'paid',cur);rows.push([k.slice(5)+'/'+k.slice(0,4),eur(r2(f.inNet)),eur(r2(f.outNet)),eur(r2(f.inNet-f.outNet)),eur(r2(f.vatIn)),eur(r2(f.vatOut)),eur(r2(f.vatIn-f.vatOut))]);t.i+=f.inNet;t.o+=f.outNet;t.v+=f.vatIn;t.w+=f.vatOut}
 rows.push(['Summe',eur(r2(t.i)),eur(r2(t.o)),eur(r2(t.i-t.o)),eur(r2(t.v)),eur(r2(t.w)),eur(r2(t.v-t.w))]);
 sections.push({title:'Einnahmen und Ausgaben '+year+' (bezahlt, netto)',kind:'table',head:['Monat','Einnahmen','Ausgaben','Ergebnis','USt','Vorsteuer','USt-Saldo'],widths:[22,28,28,28,24,24,26],right:[1,2,3,4,5,6],bold:'last',rows,note:'Nur gebuchte, bezahlte Beträge und wiederkehrende Posten bis heute. Offene Rechnungen siehe unten.'});
 const bal=F.balance(db),fx=F.fixedPerMonth(db,today),debt=F.debtTotal(db),vat=F.vatReserve(db,today);
 const rec=(db.finance||[]).filter(x=>x.type==='Einnahme'&&x.status==='Offen'&&!F.recurring(x)),recSum=rec.reduce((s,x)=>s+F.gross(x),0);
 if(!bal)gaps.push('Kontostand ist nicht eingetragen (Einstellungen, Titel "Kontostand").');
 if(F.noVat&&F.noVat(db))gaps.push(F.noVat(db)+' Ausgaben ohne Umsatzsteuer-Angabe.');
 sections.push({title:'Stand und Liquidität am '+dDE(today),kind:'kv',rows:[
  ['Kontostand',bal?eur(bal.value)+(bal.date?' (Stand '+dDE(bal.date)+')':''):'offen'],
  ['Offene Forderungen (Rechnungen, brutto)',eur(r2(recSum))+' ('+rec.length+' Posten)'],
  ['Offene Verbindlichkeiten (brutto)',eur(r2(F.openPayables(db)))],
  ['Umsatzsteuer-Rücklage laufendes Quartal',eur(r2(vat))],
  ['Umsatzsteuer-Modus',ctx.vatLabel||'offen'],
  ['Feste Kosten pro Monat (ohne Raten)',eur(r2(fx.costs))],
  ['Kreditraten pro Monat',eur(r2(fx.rates))],
  ['Schulden gesamt (Restschuld)',eur(r2(debt))]]});
 const fc=F.forecast(db,today,bal?bal.value:null,3);
 sections.push({title:'Vorschau nächste 3 Monate (brutto)',kind:'table',head:['Monat','Einnahmen','Ausgaben inkl. Raten und USt','Kontostand Ende'],widths:[26,40,70,44],right:[1,2,3],rows:fc.map(r=>[r.key.slice(5)+'/'+r.key.slice(0,4),eur(r2(r.inflow)),eur(r2(r.outflow)),r.end===null?'offen':eur(r2(r.end))])});
 const ds=db.debts||[];
 sections.push({title:'Kredite und Finanzierungen',kind:'table',head:['Bezeichnung','Restschuld','Rate / Monat','Zins p.a.','Läuft bis'],widths:[62,32,30,24,32],right:[1,2,3],rows:ds.length?ds.map(d=>[d.title||'Ohne Namen',eur(num(d.balance)),eur(num(d.payment)),num(d.interest)===null?'offen':String(num(d.interest)).replace('.',',')+' %',d.endDate?dDE(day(d.endDate)):'offen']):[['Keine Finanzierung eingetragen','','','','']]});
 const pay=ctx.pay,ms=(db.machines||[]);
 const mrows=ms.map(m=>{const p=pay.machines.find(x=>x.id===m.id),pu=num(m.purchase),life=num(m.lifeYears),deb=num(m.debt),ip=num(m.debtInterest);
  if(pu===null)gaps.push('Maschine "'+(m.title||'?')+'": Kaufpreis fehlt.');else if(!(life>0))gaps.push('Maschine "'+(m.title||'?')+'": Abschreibungsdauer fehlt.');
  return [m.title||'Maschine',eur(pu),life>0?String(life).replace('.',',')+' J.':'offen',pu!==null&&life>0?eur(r2(pu/life)):'offen',eur(deb),deb>0&&ip>0?eur(r2(deb*ip/100)):deb>0?'offen':eur(0),p?monthsText(p.scenarios.expected.months):'offen']});
 sections.push({title:'Maschinen und Abschreibung (linear nach Plandaten)',kind:'table',head:['Maschine','Kaufpreis','Dauer','Abschr. / Jahr','Restschuld','Zinsen / Jahr','Abbezahlung'],widths:[38,26,16,26,26,26,22],right:[1,2,3,4,5],rows:mrows.length?mrows:[['Keine Maschine eingetragen','','','','','','']],note:'Abschreibung nach den Angaben in der Maschinenkarte (Kaufpreis geteilt durch Dauer). Das steuerliche Anlagenverzeichnis ersetzt das nicht; Kaufdatum wird nicht erfasst.'});
 const co=costOverview(db,F,today);
 sections.push({title:'Laufende Kosten nach Kategorie (netto)',kind:'table',head:['Kategorie','Pro Monat','Pro Jahr'],widths:[100,40,40],right:[1,2],bold:'last',rows:[...co.groups.map(g=>[g.category+' ('+g.items.map(i=>i.title).slice(0,3).join(', ')+(g.items.length>3?' ...':'')+')',eur(r2(g.monthly)),eur(r2(g.monthly*12))]),...(co.rates?[['Kreditraten',eur(r2(co.rates)),eur(r2(co.rates*12))]]:[]),['Summe laufende Kosten',eur(r2(co.total)),eur(r2(co.yearly))]],note:'Nur wiederkehrende Ausgaben. Einmalige Ausgaben stehen in der Monatstabelle oben.'});
 if(!co.groups.length)gaps.push('Keine wiederkehrenden Kosten (Miete, Strom, Versicherung ...) eingetragen.');
 sections.push({title:'Aufträge (Kalkulation)',kind:'kv',rows:[
  ['Aufträge mit bekanntem Erlös und Plankosten',String(ctx.orders.count)],
  ['Erlös netto',eur(r2(ctx.orders.revenue))],['Plankosten',eur(r2(ctx.orders.cost))],['Planergebnis',eur(r2(ctx.orders.revenue-ctx.orders.cost))],
  ['Aufträge ohne vollständige Kalkulation',String(ctx.orders.missing)]]});
 if(ctx.orders.missing)gaps.push(ctx.orders.missing+' Aufträge ohne vollständigen Erlös oder Plankosten sind nicht enthalten.');
 const mo=pay.monthly;
 sections.push({title:'Prognose Auftragsergebnis pro Monat (Schnitt der letzten '+pay.windowMonths+' Monate)',kind:'table',head:['Fall','Erlös','Kosten','Ergebnis'],widths:[50,43,43,44],right:[1,2,3],rows:SCEN.map(([k,n])=>[n+(k==='expected'?'':k==='better'?' (+'+Math.round(pay.spread*100)+' % Menge)':' (-'+Math.round(pay.spread*100)+' % Menge)'),eur(r2(mo.scenarios[k].revenue)),eur(r2(mo.scenarios[k].cost)),eur(r2(mo.scenarios[k].result))]),note:'Fortschreibung des bisherigen Tempos, keine Zusage. Feste Kosten und Kreditraten sind darin nicht abgezogen.'});
 sections.push({title:'Gesamtbild pro Monat nach laufenden Kosten und Raten',kind:'table',head:['Fall','Auftragsergebnis','Laufende Kosten und Raten','Rest'],widths:[50,43,43,44],right:[1,2,3],rows:SCEN.map(([k,n])=>[n,eur(r2(mo.scenarios[k].result)),eur(r2(-co.total)),eur(r2(mo.scenarios[k].result-co.total))]),note:'Kann sich teilweise überschneiden, wenn Löhne oder Raumkosten auch schon in den Maschinenstundensätzen stecken.'});
 const dl=F.deadlines(db,today,90);
 sections.push({title:'Fristen (nächste 90 Tage)',kind:'table',head:['Fällig','Frist','Stand'],widths:[30,110,40],rows:dl.length?dl.map(x=>[dDE(x.due),x.f.title||'Ohne Namen',x.diff<0?'überfällig ('+(-x.diff)+' Tage)':x.diff===0?'heute':'in '+x.diff+' Tagen']):[['','Keine Frist in den nächsten 90 Tagen','']]});
 return {title:'Übersicht für den Steuerberater',subtitle:ctx.company||'Firma',date:today,sections,gaps,
  disclaimer:'Diese Übersicht stammt aus den Eingaben in Rohling (Erfassungs- und Planwerte). Sie ist keine Buchhaltung, keine Steuererklärung und keine Steuerberatung. Alle Werte bitte vom Steuerberater prüfen.',
  name:'Steuerberater_Uebersicht_'+today+'.pdf'};
}

function render(m,options){
 const {jsPDF,fonts}=options,pdf=new jsPDF({unit:'mm',format:'a4',compress:true});
 if(fonts){pdf.addFileToVFS('CncRegular.ttf',fonts.regular);pdf.addFont('CncRegular.ttf','Cnc','normal');pdf.addFileToVFS('CncBold.ttf',fonts.bold);pdf.addFont('CncBold.ttf','Cnc','bold')}
 const face=fonts?'Cnc':'helvetica',clean=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[‐-―]/g,'-');
 const font=(sz=9,bold=false,c=[36,51,58])=>{pdf.setFont(face,bold?'bold':'normal');pdf.setFontSize(sz);pdf.setTextColor(...c)};
 const dDE=m.date.slice(8,10)+'.'+m.date.slice(5,7)+'.'+m.date.slice(0,4);
 let y=0;
 const head=first=>{pdf.setFillColor(22,108,101);pdf.rect(0,0,210,4,'F');y=15;if(first){font(10,true);pdf.text(clean(m.subtitle),15,y);y+=8;font(18,true,[22,108,101]);pdf.text(clean(m.title),15,y);y+=6;font(8,false,[86,101,111]);pdf.text('Stand '+dDE,15,y);y+=4;pdf.setDrawColor(214,225,226);pdf.line(15,y,195,y);y+=8}else{font(8,false,[86,101,111]);pdf.text(clean(m.title+' · '+m.subtitle),15,y);y+=8}};
 const need=h=>{if(y+h>275){pdf.addPage();head(false)}};
 const title=t=>{need(24);font(11,true,[22,108,101]);pdf.text(clean(t),15,y);y+=6};
 head(true);
 for(const s of m.sections){
  title(s.title);
  if(s.kind==='kv'){for(const [k,v] of s.rows){need(7);font(9);pdf.text(clean(k),15,y);font(9,true);pdf.text(clean(v),195,y,{align:'right'});pdf.setDrawColor(235,240,240);pdf.line(15,y+1.8,195,y+1.8);y+=6}}
  else{
   const xs=[];let x=15;s.widths.forEach(w=>{xs.push(x);x+=w});const right=s.right||[];
   const cell=(row,i,bold)=>{const w=s.widths[i]-3,txt=clean(row[i]);const lines=right.includes(i)?[txt]:pdf.splitTextToSize(txt,w);return lines};
   const th=()=>{pdf.setFillColor(237,244,244);pdf.rect(15,y-4,180,6,'F');font(8,true);s.head.forEach((h,i)=>right.includes(i)?pdf.text(clean(h),xs[i]+s.widths[i]-2,y,{align:'right'}):pdf.text(clean(h),xs[i]+1,y));y+=6};
   need(18);th();
   s.rows.forEach((row,ri)=>{const bold=s.bold==='last'&&ri===s.rows.length-1;font(8,bold);const cells=row.map((_,i)=>cell(row,i,bold)),n=Math.max(1,...cells.map(c=>c.length));if(y+n*4+2>275){pdf.addPage();head(false);th();font(8,bold)}
    cells.forEach((lines,i)=>{font(8,bold);if(right.includes(i))pdf.text(lines[0]||'',xs[i]+s.widths[i]-2,y,{align:'right'});else pdf.text(lines,xs[i]+1,y)});
    y+=n*4;pdf.setDrawColor(235,240,240);pdf.line(15,y-2.6,195,y-2.6);y+=1.6});
  }
  if(s.note){need(10);font(7.5,false,[86,101,111]);const l=pdf.splitTextToSize(clean(s.note),180);pdf.text(l,15,y+1);y+=l.length*3.6+1}
  y+=6;
 }
 title('Lücken in den Daten');
 const gl=m.gaps.length?m.gaps:['Keine Lücken bekannt.'];
 gl.forEach(g=>{const l=pdf.splitTextToSize('- '+clean(g),180);need(l.length*4+2);font(8.5);pdf.text(l,15,y);y+=l.length*4+1});
 y+=4;need(20);font(8,false,[86,101,111]);const dl=pdf.splitTextToSize(clean(m.disclaimer),180);pdf.text(dl,15,y);
 const total=pdf.getNumberOfPages();for(let i=1;i<=total;i++){pdf.setPage(i);pdf.setDrawColor(214,225,226);pdf.line(15,284,195,284);font(7,false,[86,101,111]);pdf.text(clean(m.subtitle)+' · '+clean(m.title),15,289);pdf.text(i+' / '+total,195,289,{align:'right'})}
 pdf.setProperties({title:m.title+' '+dDE,subject:'Übersicht aus Rohling',author:m.subtitle,creator:'Rohling'});
 return {pdf,name:m.name};
}
const api={costOverview,payback,payDate,monthsText,steuer,render,addMonths,scenarios:SCEN};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CncAuswertung=api;
})(typeof window!=='undefined'?window:globalThis);
