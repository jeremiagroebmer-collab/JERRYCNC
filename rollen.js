(function(root){'use strict';
// Rollen: wer welche Bereiche sieht, welche Maschinen dazugehören und welche Nachrichten ankommen.
// Rollen steuern die Ansicht auf einem Gerät. Sie sind keine Zugriffsrechte: wer das Gerät hat, kann umschalten (mit Stammdaten-Passwort, falls gesetzt).
const list=v=>Array.isArray(v)?v:[];
const known=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
const AREAS=[['home','Start'],['orders','Aufträge'],['resources','Lager & Werkzeug'],['production','Arbeit & Termine'],['files','Zeichnungen & Programme'],['office','Kunden & Einkauf'],['costs','Geld & Firma'],['admin','Einstellungen & Daten']];
const EVENTS=[
  ['materialLow','Material nachbestellen','Ein Material liegt unter dem Mindestbestand.'],
  ['toolLow','Werkzeug nachbestellen','Ein Werkzeug liegt unter dem Mindestbestand.'],
  ['inquiry','Neue Anfrage','Ein Auftrag steht auf „Anfrage“ und hat noch kein Angebot.'],
  ['overdue','Liefertermin überschritten','Ein offener Auftrag ist nach seinem Liefertermin.'],
  ['program','NC-Programm freigeben','Ein Arbeitsschritt wartet auf ein freigegebenes NC-Programm.'],
  ['stepReady','Arbeit bereit','Ein Arbeitsschritt kann starten, an einer Maschine dieser Rolle.'],
  ['maintenance','Wartung fällig','Eine Wartung ist heute fällig oder überfällig.']
];
const EVENT_KEYS=EVENTS.map(e=>e[0]),AREA_KEYS=AREAS.map(a=>a[0]);
const DONE_STATES=['Ausgeliefert','Bezahlt','Abgelehnt','Storniert','Fertig'];
function defaults(){return [
  {id:'role-buero',number:'RO-001',title:'Büro & Leitung',areas:AREA_KEYS.slice(),machines:[],events:['inquiry','overdue','materialLow','toolLow'],email:['inquiry'],notes:''},
  {id:'role-fertigung',number:'RO-002',title:'Fertigung',areas:['home','orders','production','files','resources'],machines:[],events:['stepReady','program','maintenance'],email:[],notes:''},
  {id:'role-lager',number:'RO-003',title:'Lager & Einkauf',areas:['home','resources','office'],machines:[],events:['materialLow','toolLow'],email:['materialLow','toolLow'],notes:''}
]}
function normalize(r,db){const machines=new Set(list(db&&db.machines).map(m=>m.id));const pick=(v,allowed)=>[...new Set(list(v).filter(x=>allowed.includes(x)))];
  const areas=pick(r.areas,AREA_KEYS);if(!areas.includes('home'))areas.unshift('home');const events=pick(r.events,EVENT_KEYS);
  return {...r,title:String(r.title||'').trim().slice(0,60)||'Neue Rolle',areas,machines:list(r.machines).filter(id=>!db||machines.has(id)),events,email:pick(r.email,EVENT_KEYS).filter(e=>events.includes(e))}}
const sameTitle=(a,b)=>String(a||'').trim().toLowerCase()===String(b||'').trim().toLowerCase();
function members(db,role){return list(db.employees).filter(e=>role&&sameTitle(e.role,role.title))}
function emails(db,role){return [...new Set(members(db,role).map(e=>String(e.email||'').trim()).filter(e=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)))]}
function canSee(role,area){return !role||area==='home'||list(role.areas).includes(area)}
function onMachine(role,p){const ms=list(role&&role.machines);return !ms.length||ms.includes(p.machineId)}
// ctx: today (JJJJ-MM-TT), state(o,p) für Arbeitsschritte (optional), money(n) (optional)
function messages(db,role,ctx){ctx=ctx||{};const today=ctx.today||new Date().toISOString().slice(0,10),ev=new Set(list(role&&role.events)),out=[];
  const add=(event,key,title,detail,target)=>{if(ev.has(event))out.push({event,key:event+':'+key,title,detail,target,email:list(role.email).includes(event)})};
  for(const [k,event] of [['materials','materialLow'],['tools','toolLow']])for(const x of list(db[k])){if(!known(x.qty)||!known(x.min)||!(Number(x.min)>0)||!(Number(x.qty)<Number(x.min)))continue;const miss=Number(x.min)-Number(x.qty),unit=x.unit||'Stk.';
    add(event,x.id,(k==='materials'?'Material bestellen: ':'Werkzeug bestellen: ')+(x.title||x.number||'ohne Namen'),'Bestand '+fmt(x.qty)+' '+unit+', Mindestbestand '+fmt(x.min)+' '+unit+' · fehlen '+fmt(miss)+' '+unit+(x.supplier?' · Lieferant: '+x.supplier:''),{k,id:x.id})}
  const open=list(db.orders).filter(o=>!DONE_STATES.includes(o.status));
  for(const o of open){if(o.status==='Anfrage'&&!o.offerSnapshot)add('inquiry',o.id,'Neue Anfrage: '+(o.number||'')+' '+(o.title||''),[o.customer,o.qty?o.qty+' Stück':''].filter(Boolean).join(' · ')||'Noch ohne Angebot',{k:'orders',id:o.id});
    if(o.due&&o.due<today)add('overdue',o.id,'Überfällig: '+(o.number||'')+' '+(o.title||''),'Liefertermin war '+de(o.due)+(o.customer?' · '+o.customer:''),{k:'orders',id:o.id})}
  const machineName=id=>(list(db.machines).find(m=>m.id===id)||{}).title||'';
  if(ctx.state)for(const p of list(db.planning)){const o=list(db.orders).find(x=>x.id===p.orderId||(!p.orderId&&p.order&&x.number===p.order));if(!o||DONE_STATES.includes(o.status)||p.status==='Abgeschlossen')continue;const s=ctx.state(o,p);
    if(s==='Wartet auf NC-Freigabe'&&onMachine(role,p))add('program',p.id,'NC-Programm freigeben: '+(p.title||p.kind||'Schritt'),(o.number||'')+' '+(o.title||'')+(machineName(p.machineId)?' · '+machineName(p.machineId):''),{k:'orders',id:o.id});
    if(s==='Zu erledigen'&&p.machineId&&onMachine(role,p))add('stepReady',p.id,'Bereit: '+(p.title||p.kind||'Schritt')+' an '+(machineName(p.machineId)||p.machine||'Maschine'),(o.number||'')+' '+(o.title||'')+(o.due?' · Termin '+de(o.due):''),{k:'orders',id:o.id})}
  for(const w of list(db.maintenance)){if(!w.due||w.due>today||/erledigt|abgeschlossen/i.test(String(w.status||'')))continue;const mid=w.machineId||(list(db.machines).find(m=>sameTitle(m.title,w.machine))||{}).id;if(mid&&!onMachine(role,{machineId:mid}))continue;add('maintenance',w.id,'Wartung fällig: '+(w.title||w.number||''),(w.machine?w.machine+' · ':'')+'fällig '+de(w.due),{k:'maintenance',id:w.id})}
  return out}
function fmt(n){const v=Number(n);return Number.isInteger(v)?String(v):v.toFixed(2).replace('.',',')}
function de(d){return d?d.slice(8,10)+'.'+d.slice(5,7)+'.'+d.slice(0,4):''}
// Fertiger Mailtext. Automatisch verschickt wird nichts: der Knopf öffnet das Mailprogramm.
function mailto(db,role,msgs,company){const to=emails(db,role),only=list(msgs).filter(m=>m.email);if(!to.length||!only.length)return '';
  const subject='Rohling'+(company?' · '+company:'')+': '+(only.length===1?only[0].title:only.length+' Hinweise für '+role.title);
  const body='Hallo,\n\n'+only.map(m=>'• '+m.title+'\n  '+m.detail).join('\n')+'\n\nGesendet aus Rohling ('+role.title+').';
  return 'mailto:'+to.map(encodeURIComponent).join(',')+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body)}
root.CncRollen={AREAS,EVENTS,defaults,normalize,members,emails,canSee,messages,mailto,sameTitle};
})(typeof window!=='undefined'?window:globalThis);
