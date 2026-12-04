/* Rohling Kalkulationsblatt: internes PDF mit Kostenaufbau, Preis, Gewinn und Soll/Ist. Reines Modell + PDF-Ausgabe. */
(function(root){
'use strict';
const list=v=>Array.isArray(v)?v:[];
const known=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
const r2=n=>Math.round(n*100+1e-9)/100;
const eur=n=>(n<0?'-':'')+Math.abs(n).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' EUR';
const dec=n=>Number(n).toLocaleString('de-DE',{maximumFractionDigits:2});
const dateDE=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))?String(v).slice(8,10)+'.'+String(v).slice(5,7)+'.'+String(v).slice(0,4):'';

// o = Auftrag, c = Ergebnis von quoteCalc, opts = {today, company, customer, steps:[{title,hours,rate,cost}], offer, actual}
function model(o,c,opts={}){
 if(!o||!c)throw Error('Auftrag oder Kalkulation fehlt.');
 const q=Number(c.q)||0,rows=[],warn=[];
 const add=(label,value,note,kind)=>rows.push({label,value:known(value)?r2(Number(value)):null,note:note||'',kind:kind||''});
 const matNote=c.mat?[dec(c.need)+' '+(c.mat.unit||'')+' '+(c.mat.title||''),Number(c.scrap)>0?'inkl. '+dec(c.scrap)+' % Ausschuss':''].filter(Boolean).join(', '):(o.noMaterial?'kein Materialverbrauch':'');
 add('Material',c.matCost,matNote);
 add('Maschine und Arbeitszeit',c.mc,c.h>0?dec(c.h)+' h':list(opts.steps).length?list(opts.steps).length+' Arbeitsgänge':'');
 if(known(c.setupCost)&&c.setupCost>0)add('Rüsten',c.setupCost,'');
 add('Werkzeuge',c.toolCost,list(c.tools).length?list(c.tools).length+' Position(en)':'keine');
 add('Zusatzkosten',c.other,'');
 const parts=[c.matCost,c.mc,c.setupCost,c.toolCost,c.other].map(v=>v===undefined?0:v);
 const sub=parts.every(known)&&q>0?parts.reduce((s,v)=>s+Number(v),0):null;
 add('Zwischensumme',sub,'','sum');
 add('Risikozuschlag',c.riskCost,Number(c.riskPct)>0?dec(c.riskPct)+' %':'kein Zuschlag');
 add('Selbstkosten gesamt',c.total,'','total');
 add('Selbstkosten je Stück',known(c.total)&&q>0?c.total/q:null,q>0?q+' Stück':'');
 const rev=known(c.revenue)?Number(c.revenue):null,profit=rev!==null&&known(c.total)?r2(rev-c.total):null;
 add('Verkaufspreis netto gesamt',rev,'','total');
 add('Verkaufspreis je Stück',rev!==null&&q>0?rev/q:null,'');
 add('Gewinn',profit,profit!==null&&rev>0?dec(profit/rev*100)+' % vom Verkaufspreis':'');
 add('Empfohlener Preis je Stück',c.suggested,'Aufschlag '+dec(known(c.markup)?c.markup:20)+' %'+(Number(c.minProfit)>0?', Mindestgewinn '+eur(c.minProfit):''));
 if(!known(c.total))warn.push('Die Kosten sind unvollständig (Material, Zeiten, Sätze oder Werkzeugpreise fehlen). Summen sind deshalb offen.');
 if(profit!==null&&profit<0)warn.push('Der Verkaufspreis liegt unter den Selbstkosten.');
 else if(profit!==null&&Number(c.minProfit)>0&&profit<Number(c.minProfit))warn.push('Der gewünschte Mindestgewinn von '+eur(c.minProfit)+' wird nicht erreicht.');
 if(rev===null)warn.push('Es ist noch kein Verkaufspreis eingetragen.');
 const compare=[];const off=opts.offer,act=opts.actual;
 if(off&&known(off.cost))compare.push(['Kosten beim Angebot',r2(off.cost)]);
 if(off&&known(off.revenue))compare.push(['Angebotspreis netto',r2(off.revenue)]);
 if(act){compare.push(['Gebuchte Arbeitskosten',known(act.work)?r2(act.work):null]);compare.push(['Ist-Kosten gesamt',known(act.total)?r2(act.total):null]);
  if(off&&known(off.revenue)&&known(act.total))compare.push(['Ergebnis (Angebot minus Ist)',r2(off.revenue-act.total)]);}
 const steps=list(opts.steps).map(s=>({title:String(s.title||''),hours:known(s.hours)?Number(s.hours):null,rate:known(s.rate)?Number(s.rate):null,cost:known(s.cost)?r2(s.cost):null}));
 return {title:'Kalkulationsblatt',number:'KB-'+(o.number||o.id),date:opts.today||new Date().toISOString().slice(0,10),company:opts.company||'',customer:opts.customer||o.customer||'',order:o.number||'',orderTitle:o.title||'',qty:q,rows,steps,compare,warnings:warn};
}

function render(m,options){
 const {jsPDF,fonts}=options;
 const pdf=new jsPDF({unit:'mm',format:'a4',compress:true});
 if(fonts){pdf.addFileToVFS('CncRegular.ttf',fonts.regular);pdf.addFont('CncRegular.ttf','Cnc','normal');pdf.addFileToVFS('CncBold.ttf',fonts.bold);pdf.addFont('CncBold.ttf','Cnc','bold')}
 const face=fonts?'Cnc':'helvetica',clean=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[‐-―]/g,'-').replace(/€/g,'EUR');
 const font=(size=10,bold=false,color=[36,51,58])=>{pdf.setFont(face,bold?'bold':'normal');pdf.setFontSize(size);pdf.setTextColor(...color)};
 const wrap=(s,w,size=10,bold=false)=>{font(size,bold);return pdf.splitTextToSize(clean(s),w)};
 const val=v=>v===null?'offen':eur(v);
 let y=18;
 pdf.setFillColor(22,108,101);pdf.rect(0,0,210,4,'F');
 if(root.CncLogo)CncLogo.drawPdf(pdf,15,y-7.5,10);font(15,true);pdf.text(clean(m.company||'Firma'),root.CncLogo?28:15,y);y+=7;
 font(17,true,[22,108,101]);pdf.text(clean(m.title+'  '+m.number),15,y);y+=6;
 font(9,true,[179,38,30]);pdf.text('INTERN - nicht an Kunden weitergeben',15,y);y+=8;
 font(10);
 const meta=[['Auftrag',[m.order,m.orderTitle].filter(Boolean).join(' · ')],['Kunde',m.customer],['Stückzahl',m.qty>0?String(m.qty):''],['Stand',dateDE(m.date)]].filter(x=>x[1]);
 for(const [k,v] of meta){font(8,false,[86,101,111]);pdf.text(clean(k).toUpperCase(),15,y);font(10,true);pdf.text(wrap(v,150,10,true),50,y);y+=6}
 y+=4;
 const need=h=>{if(y+h>262){pdf.addPage();y=20}};
 const head=(t)=>{need(14);pdf.setFillColor(237,244,244);pdf.rect(15,y-4,180,7,'F');font(9,true);pdf.text(clean(t),17,y+0.5);y+=8};
 head('Kostenaufbau und Preis');
 for(const r of m.rows){const strong=r.kind==='sum'||r.kind==='total',note=wrap(r.note,70,8),h=Math.max(6,note.length*4+2);need(h);
  font(10,strong);pdf.text(clean(r.label),17,y);font(10,strong,r.value===null?[179,38,30]:[36,51,58]);pdf.text(val(r.value),150,y,{align:'right'});
  if(r.note){font(8,false,[86,101,111]);pdf.text(note,155,y-0.4)}
  y+=h;if(strong){pdf.setDrawColor(214,225,226);pdf.line(15,y-3,195,y-3)}}
 if(m.steps.length){y+=3;head('Arbeitsgänge');
  font(8,true);pdf.text('Arbeitsgang',17,y);pdf.text('Zeit',120,y,{align:'right'});pdf.text('Satz je h',155,y,{align:'right'});pdf.text('Kosten',193,y,{align:'right'});y+=5;
  for(const s of m.steps){const t=wrap(s.title,95,10);need(t.length*5+2);font(10);pdf.text(t,17,y);pdf.text(s.hours===null?'offen':dec(s.hours)+' h',120,y,{align:'right'});pdf.text(s.rate===null?'offen':eur(s.rate),155,y,{align:'right'});pdf.text(val(s.cost),193,y,{align:'right'});y+=t.length*5+1}}
 if(m.compare.length){y+=3;head('Angebot gegen Ist');
  for(const [k,v] of m.compare){need(7);font(10);pdf.text(clean(k),17,y);font(10,true,v===null?[179,38,30]:[36,51,58]);pdf.text(val(v),150,y,{align:'right'});y+=6}}
 if(m.warnings.length){y+=3;head('Hinweise');for(const w of m.warnings){const t=wrap(w,175,10);need(t.length*5+2);font(10);pdf.text(t,17,y);y+=t.length*5+2}}
 font(8,false,[86,101,111]);const pages=pdf.getNumberOfPages();
 for(let i=1;i<=pages;i++){pdf.setPage(i);pdf.setDrawColor(214,225,226);pdf.line(15,278,195,278);pdf.text('Internes Dokument, erstellt mit Rohling',15,283);pdf.text('Seite '+i+' von '+pages,195,283,{align:'right'})}
 pdf.setProperties({title:m.title+' '+m.number,author:m.company,creator:'Rohling'});
 return {pdf,name:(m.title+'_'+m.number).replace(/[^A-Za-z0-9ÄÖÜäöüß._-]+/g,'_').slice(0,120)+'.pdf'};
}

const api={model,render};
if(typeof module!=='undefined')module.exports=api;
root.CncKalk=api;
})(typeof window!=='undefined'?window:globalThis);
