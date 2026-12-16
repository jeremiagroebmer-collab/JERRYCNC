(function(root){'use strict';
// Kalender & Chat: reine Rechenlogik ohne Oberfläche (testbar in Node).
// Einträge: {id, owner, ownerName, kind, title, start, end (JJJJ-MM-TT), allDay, from, to (HH:MM), visibility, note, location, attendees:[{user,name,status}]}
const list=v=>Array.isArray(v)?v:[];
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
const known=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
const isDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d||''));
const isTime=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(String(t||''));
// [Schlüssel, Name, Standard-Sichtbarkeit]
const KINDS=[['urlaub','Urlaub','team'],['krank','Krank','busy'],['termin','Termin','busy'],['meeting','Meeting','team'],['sonstiges','Privat','private']];
const KIND_KEYS=KINDS.map(k=>k[0]);
const VIS=[['private','Nur ich'],['busy','Andere sehen nur „belegt“'],['team','Team sieht den Eintrag']];
const ABSENT=['urlaub','krank'];
const STATUS=['offen','zugesagt','abgesagt'];
function kindLabel(k){return (KINDS.find(x=>x[0]===k)||[k,'Eintrag'])[1]}
function addDays(d,n){const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
function diffDays(a,b){return Math.round((new Date(b+'T12:00:00Z')-new Date(a+'T12:00:00Z'))/864e5)}
function weekday(d){return (new Date(d+'T12:00:00Z').getUTCDay()+6)%7} // 0 = Montag
function weekend(d){return weekday(d)>4}
function isoWeek(d){const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+3-weekday(d));const y=new Date(Date.UTC(x.getUTCFullYear(),0,4));return 1+Math.round(((x-y)/864e5-3+((y.getUTCDay()+6)%7))/7)}
function shiftMonth(ym,n){let [y,m]=ym.split('-').map(Number);m+=n;while(m<1){m+=12;y--}while(m>12){m-=12;y++}return y+'-'+String(m).padStart(2,'0')}
// Monatsraster, Woche beginnt Montag. Nur so viele Wochen wie nötig (4 bis 6).
function monthGrid(ym){const first=ym+'-01',last=addDays(shiftMonth(ym,1)+'-01',-1);let d=addDays(first,-weekday(first));const weeks=[];
  while(d<=last){const w=[];for(let i=0;i<7;i++){w.push({date:d,inMonth:d.slice(0,7)===ym,weekend:i>4});d=addDays(d,1)}weeks.push({week:isoWeek(w[0].date),days:w})}
  return {month:ym,first,last,from:weeks[0].days[0].date,to:weeks[weeks.length-1].days[6].date,weeks}}
function workdays(from,to){let n=0;for(let d=from;d<=to;d=addDays(d,1))if(!weekend(d))n++;return n}
function normalize(e){const kind=KIND_KEYS.includes(e.kind)||(e.masked&&(e.kind==='abwesend'||e.kind==='belegt'))?e.kind:'termin',start=isDay(e.start)?e.start:'',end=isDay(e.end)&&e.end>=start?e.end:start;
  const allDay=e.allDay===true||!(isTime(e.from)&&isTime(e.to));const vis=VIS.some(v=>v[0]===e.visibility)?e.visibility:(KINDS.find(k=>k[0]===kind)||[])[2]||'busy';
  return {...e,kind,start,end,allDay,from:allDay?'':e.from,to:allDay?'':e.to,visibility:vis,title:String(e.title||'').trim().slice(0,120)||kindLabel(kind),
    attendees:list(e.attendees).filter(a=>a&&a.user).map(a=>({user:String(a.user),name:String(a.name||''),status:STATUS.includes(a.status)?a.status:'offen'}))}}
function validate(e){const err=[];if(!isDay(e.start))err.push('Bitte ein Startdatum wählen.');if(e.end&&isDay(e.end)&&e.end<e.start)err.push('Das Enddatum liegt vor dem Startdatum.');
  if(e.allDay===false){if(!isTime(e.from)||!isTime(e.to))err.push('Bitte Beginn und Ende als Uhrzeit angeben.');else if(e.to<=e.from&&(!e.end||e.end===e.start))err.push('Das Ende liegt vor dem Beginn.')}
  if(e.start&&e.end&&diffDays(e.start,e.end)>366)err.push('Ein Eintrag darf höchstens ein Jahr lang sein.');return err}
const involved=(e,me)=>!!me&&(e.owner===me||list(e.attendees).some(a=>a.user===me));
// Was jemand anderes von einem Eintrag sieht. Krank wird nie im Klartext gezeigt (Gesundheitsdaten).
function forViewer(e,me){if(involved(e,me))return {...e,mine:e.owner===me,invited:e.owner!==me};
  if(e.visibility==='private')return null;
  if(e.visibility==='busy'||e.kind==='krank'){const away=ABSENT.includes(e.kind);return {id:e.id,owner:e.owner,ownerName:e.ownerName,kind:away?'abwesend':'belegt',title:away?'Abwesend':'Belegt',start:e.start,end:e.end,allDay:e.allDay,from:e.from,to:e.to,visibility:'busy',masked:true,attendees:[]}}
  return {...e,note:e.kind==='meeting'?e.note:'',masked:false}}
function onDay(e,d){return e.start<=d&&d<=(e.end||e.start)}
function expand(events,from,to){const out={};for(const e of list(events)){if(!e||!isDay(e.start))continue;let d=e.start<from?from:e.start;const end=(e.end||e.start)>to?to:(e.end||e.start);
  for(;d<=end;d=addDays(d,1))(out[d]||(out[d]=[])).push(e)}
  for(const d of Object.keys(out))out[d].sort((a,b)=>(a.allDay===b.allDay?0:a.allDay?-1:1)||String(a.from||'').localeCompare(String(b.from||''))||String(a.title).localeCompare(String(b.title)));return out}
const isAway=e=>ABSENT.includes(e.kind)||e.kind==='abwesend';
function absent(events,d){const seen=new Map();for(const e of list(events))if(isAway(e)&&onDay(e,d)&&!seen.has(e.owner))seen.set(e.owner,{user:e.owner,name:e.ownerName||'',kind:e.kind});return [...seen.values()]}
function mins(t){const [h,m]=String(t).split(':').map(Number);return h*60+m}
function overlap(a,b){const s=a.start>b.start?a.start:b.start,e=(a.end||a.start)<(b.end||b.start)?(a.end||a.start):(b.end||b.start);if(s>e)return false;
  if(a.allDay||b.allDay||!a.from||!b.from)return true;if((a.end||a.start)!==a.start||(b.end||b.start)!==b.start)return true;return mins(a.from)<mins(b.to)&&mins(b.from)<mins(a.to)}
// Wer aus der Einladung (Besitzer + Gäste) hat zur gleichen Zeit schon etwas? Abgesagte Einladungen zählen nicht.
function conflicts(events,draft){const people=[{user:draft.owner,name:draft.ownerName},...list(draft.attendees)].filter(p=>p.user);const out=[];
  for(const p of people)for(const e of list(events)){if(!e||e.id===draft.id||!overlap(draft,e))continue;const att=list(e.attendees).find(a=>a.user===p.user);
    if(e.owner!==p.user&&!(att&&att.status!=='abgesagt'))continue;out.push({user:p.user,name:p.name||e.ownerName||'',event:e,away:isAway(e)})}
  const seen=new Set();return out.filter(c=>{const k=c.user+'|'+c.event.id;if(seen.has(k))return false;seen.add(k);return true})}
function vacationDays(events,owner,year){let n=0;const from=year+'-01-01',to=year+'-12-31';const days=new Set();for(const e of list(events)){if(e.owner!==owner||e.kind!=='urlaub')continue;
  for(let d=e.start<from?from:e.start;d<=((e.end||e.start)>to?to:(e.end||e.start));d=addDays(d,1))if(!weekend(d))days.add(d)}n=days.size;return n}
// Tageswerte für den Betriebskalender.
// opts.week = Ergebnis von CncWorkflow.week (Plan ab heute), opts.today.
// Vergangenheit: gebuchte Stunden aus der Zeiterfassung. Ab heute: eingeplante Reststunden aus dem Wochenplan.
function dayStats(db,from,to,opts){opts=opts||{};const out={},today=opts.today||'',ms=list(db.machines),steps=new Map(list(db.planning).map(p=>[p.id,p])),orders=list(db.orders);
  const day=d=>out[d]||(out[d]={date:d,machines:{},planned:0,booked:0,worked:0,income:0,expense:0,due:[],maintenance:[],deadlines:[]});
  const mach=(s,id,title)=>{const k=id||'none';return s.machines[k]||(s.machines[k]={id:k,title:title||'Ohne Maschine',planned:0,booked:0,items:[]})};
  const machineOf=t=>{const p=t.stepId&&steps.get(t.stepId);let m=p&&p.machineId&&ms.find(x=>x.id===p.machineId);if(!m&&p&&p.machine)m=ms.find(x=>x.title===p.machine);if(!m&&t.machine)m=ms.find(x=>x.title===t.machine||x.id===t.machine);return m||null};
  for(const t of list(db.time)){if(!isDay(t.date)||t.date<from||t.date>to)continue;const h=num(t.hours);if(!(h>0))continue;const s=day(t.date),m=machineOf(t),mm=mach(s,m&&m.id,m&&m.title);
    mm.booked+=h;s.booked+=h;const it=mm.items.find(x=>x.order===(t.order||'')&&x.kind==='booked');if(it)it.h+=h;else mm.items.push({order:t.order||'',kind:'booked',h});
    const rate=known(t.hourlyRate)?num(t.hourlyRate):m&&known(m.rate)?num(m.rate):0;s.worked+=known(t.costAmount)?num(t.costAmount):h*rate}
  const w=opts.week;if(w&&Array.isArray(w.days))w.days.forEach((d,i)=>{if(d<from||d>to||(today&&d<today))return;for(const m of list(w.machines)){const c=m.cells&&m.cells[i];if(!c||!(c.h>0))continue;const s=day(d),mm=mach(s,m.id,m.title);
    mm.planned+=c.h;s.planned+=c.h;for(const it of list(c.items))mm.items.push({order:it.order,orderId:it.orderId,kind:'planned',h:it.h})}});
  for(const f of list(db.finance)){if(!isDay(f.date)||f.date<from||f.date>to||f.status!=='Bezahlt')continue;const a=num(f.amount);if(f.type==='Einnahme')day(f.date).income+=a;else if(f.type==='Ausgabe')day(f.date).expense+=a}
  const done=['Ausgeliefert','Bezahlt','Abgelehnt','Storniert'];
  for(const o of orders)if(isDay(o.due)&&o.due>=from&&o.due<=to&&!done.includes(o.status))day(o.due).due.push({id:o.id,number:o.number||'',title:o.title||'',customer:o.customer||'',status:o.status||''});
  for(const x of list(db.maintenance))if(isDay(x.due)&&x.due>=from&&x.due<=to&&!/erledigt/i.test(String(x.status||'')))day(x.due).maintenance.push({id:x.id,title:x.title||'',machine:x.machine||''});
  for(const x of list(db.deadlines))if(isDay(x.date)&&x.date>=from&&x.date<=to)day(x.date).deadlines.push({id:x.id,title:x.title||''});
  return out}
function sum(stats,from,to){const r={planned:0,booked:0,worked:0,income:0,expense:0,due:0,days:0};for(const s of Object.values(stats||{})){if(from&&s.date<from||to&&s.date>to)continue;r.planned+=s.planned;r.booked+=s.booked;r.worked+=s.worked;r.income+=s.income;r.expense+=s.expense;r.due+=s.due.length;if(s.booked>0)r.days++}return r}
// Chat
function dmChannel(a,b){return 'dm:'+[String(a),String(b)].sort().join(':')}
function partner(channel,me){if(!String(channel).startsWith('dm:'))return '';const p=channel.slice(3).split(':');return p[0]===me?p[1]:p[0]}
function unread(msgs,channel,lastRead,me){return list(msgs).filter(m=>m.channel===channel&&m.sender!==me&&String(m.at)>String(lastRead||'')).length}
// Text in Stücke zerlegen: bekannte Auftragsnummern werden zu Verweisen.
function tokens(text,numbers){const s=String(text||''),nums=list(numbers).filter(n=>n&&String(n).length>=3).map(String).sort((a,b)=>b.length-a.length);if(!nums.length)return [{t:'text',v:s}];
  const rx=new RegExp('(^|[^\\w-])('+nums.map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')(?![\\w-])','g');const out=[];let last=0,m;
  while((m=rx.exec(s))){const at=m.index+m[1].length;if(at>last)out.push({t:'text',v:s.slice(last,at)});out.push({t:'order',v:m[2]});last=at+m[2].length}if(last<s.length)out.push({t:'text',v:s.slice(last)});return out}
// iCalendar-Datei für Handy- und Outlook-Kalender.
function icsText(s){return String(s||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n')}
function ics(events,opts){opts=opts||{};const stamp=(opts.now||new Date().toISOString()).replace(/[-:]/g,'').replace(/\.\d+/,'').slice(0,15)+'Z';const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Rohling//Kalender//DE','CALSCALE:GREGORIAN','X-WR-CALNAME:'+icsText(opts.name||'Rohling')];
  for(const e of list(events)){if(!isDay(e.start))continue;const d=x=>x.replace(/-/g,'');L.push('BEGIN:VEVENT','UID:'+icsText(e.id)+'@rohling','DTSTAMP:'+stamp);
    if(e.allDay||!e.from){L.push('DTSTART;VALUE=DATE:'+d(e.start),'DTEND;VALUE=DATE:'+d(addDays(e.end||e.start,1)))}else{L.push('DTSTART:'+d(e.start)+'T'+e.from.replace(':','')+'00','DTEND:'+d(e.end||e.start)+'T'+e.to.replace(':','')+'00')}
    L.push('SUMMARY:'+icsText(e.title));if(e.location)L.push('LOCATION:'+icsText(e.location));if(e.note)L.push('DESCRIPTION:'+icsText(e.note));if(e.kind==='urlaub'||e.kind==='krank')L.push('TRANSP:OPAQUE');L.push('END:VEVENT')}
  L.push('END:VCALENDAR');return L.map(fold).join('\r\n')+'\r\n'}
function fold(line){if(line.length<=74)return line;const out=[];let s=line;out.push(s.slice(0,74));s=s.slice(74);while(s.length){out.push(' '+s.slice(0,73));s=s.slice(73)}return out.join('\r\n')}
const api={KINDS,VIS,ABSENT,kindLabel,addDays,diffDays,weekday,weekend,isoWeek,shiftMonth,monthGrid,workdays,normalize,validate,forViewer,onDay,expand,absent,overlap,conflicts,vacationDays,dayStats,sum,dmChannel,partner,unread,tokens,ics,isDay,isTime};
if(typeof module!=='undefined')module.exports=api;root.CncKalender=api;
})(typeof window!=='undefined'?window:globalThis);
