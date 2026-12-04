/* Rohling Steuerberater-Paket: ein ZIP mit Monatsübersicht, Buchungsliste (CSV) und den Rechnungs-PDFs des Monats. Reine Funktionen, ohne Oberfläche. */
(function(root){
'use strict';
const list=v=>Array.isArray(v)?v:[];
// ZIP ohne Kompression ("gespeichert"), mit UTF-8-Dateinamen. Läuft in jedem Browser, ohne Zusatzbibliothek.
const crcTable=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=crcTable[(c^u8[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function zip(files,when){
 const enc=new TextEncoder(),d=when instanceof Date&&!Number.isNaN(+when)?when:new Date();
 const time=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1))&0xFFFF,date=(((Math.max(1980,d.getFullYear())-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate())&0xFFFF;
 const locals=[],centrals=[];let offset=0;
 for(const f of files){
  const name=enc.encode(String(f.name)),data=typeof f.data==='string'?enc.encode(f.data):new Uint8Array(f.data),crc=crc32(data);
  const lh=new DataView(new ArrayBuffer(30));lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x0800,true);lh.setUint16(8,0,true);lh.setUint16(10,time,true);lh.setUint16(12,date,true);lh.setUint32(14,crc,true);lh.setUint32(18,data.length,true);lh.setUint32(22,data.length,true);lh.setUint16(26,name.length,true);lh.setUint16(28,0,true);
  locals.push(new Uint8Array(lh.buffer),name,data);
  const ch=new DataView(new ArrayBuffer(46));ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(10,0,true);ch.setUint16(12,time,true);ch.setUint16(14,date,true);ch.setUint32(16,crc,true);ch.setUint32(20,data.length,true);ch.setUint32(24,data.length,true);ch.setUint16(28,name.length,true);ch.setUint32(42,offset,true);
  centrals.push(new Uint8Array(ch.buffer),name);
  offset+=30+name.length+data.length;
 }
 const csize=centrals.reduce((n,p)=>n+p.length,0),end=new DataView(new ArrayBuffer(22));
 end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,csize,true);end.setUint32(16,offset,true);
 const parts=[...locals,...centrals,new Uint8Array(end.buffer)],out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let o=0;for(const p of parts){out.set(p,o);o+=p.length}return out;
}
const de=n=>(Number.isFinite(Number(n))?Number(n):0).toFixed(2).replace('.',',');
const cell=v=>{const s=String(v??'');return /[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
// Buchungsliste für Excel (Semikolon, Dezimalkomma, UTF-8 mit Kennzeichen)
function csv(lines){
 const head=['Datum','Nummer','Bezeichnung','Art','Netto','Umsatzsteuer','Brutto','Steuersatz %','Status'];
 const rows=list(lines).map(l=>[l.date,l.number,l.title,l.type,de(l.net),de(l.vat),de(l.gross),l.rate??'',l.status].map(cell).join(';'));
 return '﻿'+[head.join(';'),...rows].join('\r\n')+'\r\n';
}
const safe=s=>String(s||'').normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9._-]+/g,'_').replace(/^_+|_+$/g,'');
const inMonth=(f,key)=>String(f.invoiceDate||'').slice(0,7)===key;
// Alle Ausgangsrechnungen mit Rechnungsdatum in diesem Monat (ohne stornierte), nach Nummer sortiert
function invoicesOfMonth(db,key){return list(db.finance).filter(f=>f&&f.docKind==='Rechnung'&&f.type==='Einnahme'&&f.status!=='Storniert'&&inMonth(f,key)).sort((a,b)=>String(a.number).localeCompare(String(b.number),'de',{numeric:true}))}
const monthName=key=>{const [y,m]=key.split('-');return ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'][Number(m)-1]+' '+y};
// Baut das Paket. deps: {CncBelege, CncFirma, jsPDF, fonts, today}
function build(db,key,deps){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(key)))throw Error('Bitte einen Monat wählen.');
 const {CncBelege:B,CncFirma:F,jsPDF,fonts}=deps,today=deps.today||new Date().toISOString().slice(0,10),p=B.profile(db),files=[],problems=[];
 const lines=F.monthLines(db,key),open=list(db.finance).filter(f=>f.docKind==='Rechnung'&&f.status==='Offen').map(f=>({...f,gross:F.gross(f)}));
 const rep=B.monthReport(lines,p,key,open,{jsPDF,fonts});files.push({name:'Monatsuebersicht_'+key+'.pdf',data:new Uint8Array(rep.pdf.output('arraybuffer'))});
 files.push({name:'Buchungen_'+key+'.csv',data:csv(lines)});
 const invs=invoicesOfMonth(db,key);let n=0;
 for(const f of invs){
  try{
   const o=list(db.orders).find(x=>x.id===f.invoiceFor);if(!o)throw Error('Auftrag nicht gefunden.');
   const m=B.model(db,'rechnung',o.id,{today,invoiceId:f.id}),out=B.render(m,{jsPDF,fonts});
   files.push({name:'Rechnungen/Rechnung_'+(safe(f.number)||('ohne-Nummer-'+(n+1)))+'.pdf',data:new Uint8Array(out.pdf.output('arraybuffer'))});n++;
  }catch(e){problems.push((f.number||'Rechnung')+': '+e.message)}
 }
 const txt=['Unterlagen für den Steuerberater, '+monthName(key),'Firma: '+(p.company||''),'Erstellt am '+today.split('-').reverse().join('.'),'','Inhalt:','- Monatsuebersicht_'+key+'.pdf: alle Buchungen, Gewinn, Umsatzsteuer und offene Rechnungen','- Buchungen_'+key+'.csv: dieselben Buchungen als Liste für Excel (Semikolon, Dezimalkomma)','- Rechnungen/: '+n+' Rechnungs-PDF'+(n===1?'':'s')+' mit Rechnungsdatum in diesem Monat','','Wichtig: Die PDFs sind Kopien. Rechtsgültig ist in Italien die elektronische Rechnung über SdI.']
  .concat(problems.length?['','Nicht enthalten (Fehler beim Erstellen):',...problems.map(x=>'- '+x)]:[]).join('\r\n')+'\r\n';
 files.push({name:'LIESMICH.txt',data:txt});
 const when=new Date(today+'T12:00:00');
 return {files,problems,invoices:n,invoicesTotal:invs.length,zip:zip(files,when),name:(safe(p.company)||'Firma')+'_Steuerberater_'+key+'.zip'};
}
const api={crc32,zip,csv,safe,invoicesOfMonth,monthName,build};
if(typeof module!=='undefined')module.exports=api;
root.CncSteuer=api;
})(typeof window!=='undefined'?window:globalThis);
