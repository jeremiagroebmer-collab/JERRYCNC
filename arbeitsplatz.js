(function(root){'use strict';
// Arbeitsplatz-Ansicht (wie SAP): pro Arbeitsplatz Fortschritt, Ampel, spätester Start und das, was dieser Arbeitsbereich braucht.
const known=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
const list=v=>Array.isArray(v)?v:[];
const RANK={red:4,yellow:3,wait:2,green:1,idle:0};
const worst=(a,b)=>RANK[b]>RANK[a]?b:a;
const dayAdd=(day,n)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return y+'-'+String(mo).padStart(2,'0')+'-'+String(da).padStart(2,'0')}
const holCache=new Map();
function holidays(y){if(holCache.has(y))return holCache.get(y);const f=['01-01','01-06','04-25','05-01','06-02','08-15','11-01','12-08','12-25','12-26'].map(x=>y+'-'+x);f.push(dayAdd(easter(y),1));const s=new Set(f);holCache.set(y,s);return s}
const isHoliday=day=>holidays(Number(day.slice(0,4))).has(day);
// Betriebsurlaub: Liste aus Einzeltagen "2026-12-24" oder Bereichen "2026-12-24..2026-12-31"
function closedSet(text){const s=new Set();String(text||'').split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean).forEach(t=>{const m=t.match(/^(\d{4}-\d{2}-\d{2})(?:\s*(?:\.\.|bis|–|-{1,2})\s*(\d{4}-\d{2}-\d{2}))?$/);if(!m)return;let d=m[1];const e=m[2]||m[1];for(let i=0;i<400&&d<=e;i++){s.add(d);d=dayAdd(d,1)}});return s}
function calendar(cfg,name){const g=(cfg&&cfg.places&&cfg.places[name])||{},days=Math.min(7,Math.max(1,Number(g.weekDays)||5)),hours=Math.min(24,Math.max(0.5,Number(g.dayHours)||8)),closed=closedSet(cfg&&cfg.closed);
  const isWork=day=>{const w=new Date(day+'T12:00:00Z').getUTCDay()||7;return w<=days&&!isHoliday(day)&&!closed.has(day)};return {dayHours:hours,weekDays:days,week:hours*days,isWork}}
function workBack(day,n,isWork){isWork=isWork||(d=>{const w=new Date(d+'T12:00:00Z').getUTCDay();return w!==0&&w!==6&&!isHoliday(d)});let d=day,g=0;while(!isWork(d)&&g++<800)d=dayAdd(d,-1);let k=n;while(k>0&&g++<2000){d=dayAdd(d,-1);if(isWork(d))k--}return d}
const dde=d=>d?d.slice(8,10)+'.'+d.slice(5,7)+'.':'';
function hoursOf(db,o,p,wf){const w=o&&wf&&wf.hours?wf.hours(p,o):null;const h=w!==null&&w!==undefined?w:Number(p.hours);return Number.isFinite(h)&&h>0?h:0}
function orderOf(db,p){return list(db.orders).find(o=>o.id===p.orderId||(!p.orderId&&p.order&&o.number===p.order))||null}
function placeName(db,p){const m=list(db.machines).find(x=>x.id===p.machineId);return (m&&m.title)||p.machine||p.kind||'Ohne Arbeitsplatz'}
// Art des Arbeitsbereichs aus Name oder Arbeitsgang
function classify(text){const t=String(text||'').toLowerCase();
  if(/säg|zuschn/.test(t))return 'saege';if(/cam|programm/.test(t))return 'cam';if(/fräs|bohr|mill|achs/.test(t))return 'fraesen';if(/dreh|turn/.test(t))return 'drehen';
  if(/schleif/.test(t))return 'schleifen';if(/entgrat/.test(t))return 'entgraten';if(/prüf|mess/.test(t))return 'pruefen';if(/verpack/.test(t))return 'verpacken';if(/versand/.test(t))return 'versand';return ''}
function placeType(name,rowsSteps){const n=classify(name);if(n)return n;const c={};rowsSteps.forEach(p=>{const k=classify(p.kind||p.title);if(k)c[k]=(c[k]||0)+1});const best=Object.entries(c).sort((a,b)=>b[1]-a[1])[0];return best?best[0]:'default'}
const MACHINE_TYPES=['fraesen','drehen','schleifen'];
// Spätester Start je Arbeitsgang: vom Liefertermin des Auftrags rückwärts über die Vorgänger
function latestStarts(db,o,wf,steps,capOf){
  const map=new Map();if(!o||!o.due)return map;
  const by=new Map(steps.map(p=>[p.id,p])),succ=new Map(steps.map(p=>[p.id,[]]));
  steps.forEach(p=>list(p.dependsOn).forEach(id=>{if(succ.has(id))succ.get(id).push(p.id)}));
  const visiting=new Set();
  function ls(p){if(map.has(p.id))return map.get(p.id);if(visiting.has(p.id))return '';visiting.add(p.id);
    const h=hoursOf(db,o,p,wf),cp=capOf?capOf(p):{dayHours:8,isWork:null},d=Math.max(1,Math.ceil(h/cp.dayHours));let lf=o.due;
    const wd=Math.ceil((Number(p.waitHours)||0)/24);succ.get(p.id).forEach(id=>{const s=ls(by.get(id));if(s){const e=workBack(s,1+wd,cp.isWork);if(e<lf)lf=e}});
    const v=workBack(workBack(lf,0,cp.isWork),d-1,cp.isWork);visiting.delete(p.id);map.set(p.id,v);return v}
  steps.forEach(p=>ls(p));return map;
}
const HINT_ONLY=['time','qual','date'];
function analyze(db,today,wf){
  db=db||{};
  const Rp=root.CncRepeat||(typeof require!=='undefined'?require('./wiederholung.js'):null);
  const machines=list(db.machines),steps=list(db.planning);
  const names=[];
  machines.forEach(m=>{if(m.title&&!names.includes(m.title))names.push(m.title)});
  steps.forEach(p=>{const n=placeName(db,p);if(!names.includes(n))names.push(n)});
  const cfgRow=list(db.settings).find(x=>x.id==='workplace-config'),cfg=cfgRow||{};
  const calOf=name=>calendar(cfg,name),capOf=p=>calOf(placeName(db,p));
  const horizon=dayAdd(today,6),lsCache=new Map();
  // Indizes: vermeiden, dass für jeden Arbeitsgang alle Aufträge, Zeiten und Arbeitsgänge durchsucht werden
  const ordById=new Map(),ordByNum=new Map();list(db.orders).forEach(o=>{if(!ordById.has(o.id))ordById.set(o.id,o);if(o.number&&!ordByNum.has(o.number))ordByNum.set(o.number,o)});
  const stepsById=new Map(),stepsByNum=new Map();steps.forEach((p,i)=>{const ix={p,i};if(p.orderId){(stepsById.get(p.orderId)||stepsById.set(p.orderId,[]).get(p.orderId)).push(ix)}else if(p.order){(stepsByNum.get(p.order)||stepsByNum.set(p.order,[]).get(p.order)).push(ix)}});
  const osCache=new Map(),shimCache=new Map(),prevCache=new Map(),chkCache=new Map(),camByNum=new Map(),timeBy=new Map();
  list(db.cam).forEach(c=>{if(c.order){(camByNum.get(c.order)||camByNum.set(c.order,[]).get(c.order)).push(c)}});
  list(db.time).forEach(t=>{if(t.stepId)timeBy.set(t.stepId,(timeBy.get(t.stepId)||0)+(Number(t.hours)||0))});
  const orderOfFast=p=>(p.orderId&&ordById.get(p.orderId))||(!p.orderId&&p.order&&ordByNum.get(p.order))||ordById.get(p.orderId)||null;
  const orderSteps=o=>{if(osCache.has(o.id))return osCache.get(o.id);const a=[...(stepsById.get(o.id)||[]),...(stepsByNum.get(o.number)||[])].sort((x,y)=>x.i-y.i).map(x=>x.p);osCache.set(o.id,a);return a};
  const shim=o=>{if(!shimCache.has(o.id))shimCache.set(o.id,{...db,planning:orderSteps(o)});return shimCache.get(o.id)};
  const previousOf=o=>{if(!prevCache.has(o.id))prevCache.set(o.id,Rp?Rp.previous(db,o):[]);return prevCache.get(o.id)};
  const checksOf=o=>{if(!chkCache.has(o.id))chkCache.set(o.id,Rp.checks(db,o));return chkCache.get(o.id)};
  const lsFor=o=>{if(!o)return new Map();if(!lsCache.has(o.id))lsCache.set(o.id,latestStarts(db,o,wf,orderSteps(o),capOf));return lsCache.get(o.id)};
  const places=names.map(name=>{
    const machine=machines.find(m=>m.title===name)||null,isMachine=!!machine;
    const mine=steps.filter(p=>placeName(db,p)===name);
    const type=placeType(name,mine),cap=calOf(name);
    const rows=[];
    mine.forEach(p=>{
      const o=orderOfFast(p);
      if(o&&['Abgelehnt','Storniert'].includes(o.status))return;
      const done=p.status==='Abgeschlossen';
      const state=done?'Abgeschlossen':(o&&o.workflowVersion&&wf?wf.state(shim(o),o,p):(p.status||'Geplant'));
      const h=hoursOf(db,o,p,wf);
      const booked=timeBy.get(p.id)||0;
      const due=p.date||'';
      const sched=lsFor(o),ls=sched.get(p.id)||'';
      const checks={},info={},C=(key,light,text)=>{checks[key]={light,text}};
      let reasons=[],hints=[],light='green',nextText='',waitsText=[];
      if(done){light='done'}
      else{
        const urgent=(!!due&&due<=today)||(!!ls&&ls<=today),all=o?orderSteps(o):[];
        const stepWhen=q=>{const s=sched.get(q.id);return s?' (muss bis '+dde(s)+' starten)':''};
        const late=(due&&due<today)||(o&&o.due&&o.due<today&&!['Ausgeliefert','Bezahlt'].includes(o.status));
        if(late)C('date','red','Termin überschritten');else if(!due)C('date','yellow','Kein Termin');else C('date','green','Termin ok');
        // Spätester Start
        if(!ls)C('start','na','Kein Liefertermin für Rückrechnung');
        else if(p.status==='Läuft'||/^Läuft/.test(state))C('start','green','Läuft');
        else if(ls<today)C('start','red','Hätte bis '+dde(ls)+' starten müssen');
        else if(ls===today)C('start','yellow','Muss heute starten');
        else C('start','green','Start spätestens '+dde(ls));
        // Material
        const ids=[...new Set([...list(p.materialIds),...(o&&!o.noMaterial&&o.quoteMaterialId?[o.quoteMaterialId]:[])])];
        const mats=ids.map(id=>list(db.materials).find(m=>m.id===id)).filter(Boolean);
        const materialStatus=m=>{
          const own=list(o&&o.reservations).filter(r=>r.materialId===m.id).reduce((n,r)=>n+Math.max(0,Number(r.qty)||0),0);
          const booked=list(db.inventory).filter(x=>o&&o.number&&x.order===o.number&&x.type==='Entnahme'&&(x.materialId===m.id||(!x.materialId&&x.article===(m.number||m.title)))).reduce((n,x)=>n+(Number(x.qty)||0),0);
          const need=o&&!o.noMaterial&&m.id===o.quoteMaterialId&&known(o.quoteMaterialQty)?Math.max(0,Number(o.quoteMaterialQty)*(1+(Number(o.quoteScrap)||0)/100)-booked):null;
          const name=m.title||m.number||'Material';
          if(need===0&&booked>0)return ['green','Material bereits entnommen: '+name];
          if(!known(m.qty))return ['yellow','Bestand unbekannt: '+name];
          const stock=Number(m.qty),free=Math.max(0,Math.min(stock,stock-(Number(m.reserved)||0)+own));
          if(stock<=0)return ['red','Material leer: '+name];
          if(free<=0)return [urgent?'red':'yellow','Kein freier Bestand: '+name];
          if(need!==null&&Math.round((need-free)*10000)>0)return [urgent?'red':'yellow','Material reicht nicht: '+name+' · '+((need-free).toFixed(4)*1).toLocaleString('de-DE',{maximumFractionDigits:4})+' '+(m.unit||'Stk.')+' fehlen'];
          return ['green','Material verfügbar: '+name];
        };
        const sawInOrder=all.some(q=>q.id!==p.id&&classify(q.kind||q.title)==='saege');
        if(['cam','pruefen','entgraten','verpacken','versand'].includes(type))C('material','na','Kein Material nötig');
        else if(MACHINE_TYPES.includes(type)&&sawInOrder)C('material','na','Material kommt über den Zuschnitt');
        else if(!ids.length)C('material',o&&o.noMaterial?'na':urgent?'red':'yellow',o&&o.noMaterial?'Kein Material nötig':'Material nicht zugeordnet');
        else if(ids.length){
          const states=mats.map(materialStatus);
          if(mats.length<ids.length)states.push([urgent?'red':'yellow','Verknüpftes Material fehlt im Lager']);
          states.sort((a,b)=>RANK[b[0]]-RANK[a[0]]);
          C('material',states[0][0],states.filter(c=>c[0]!=='green').map(c=>c[1]).join(' · ')||states[0][1]);
        }
        // Zeichnung
        const hasDrawing=list(p.drawingIds).length>0||!!(o&&(o.drawing||list(o.documents).length))||!!(o&&o.partNumber&&(Rp&&Rp.findPart?Rp.findPart(db,o.partNumber):list(db.pdm).find(x=>x.number===o.partNumber||x.drawing===o.partNumber)));
        const needsDrawing=!['verpacken','versand'].includes(type);
        if(!needsDrawing)C('drawing','na','Keine Zeichnung nötig');else C('drawing',hasDrawing?'green':(urgent?'red':'yellow'),hasDrawing?'Zeichnung da':'Zeichnung fehlt');
        // Werkzeuge hergerichtet (Baugruppen einsatzbereit)
        if(!isMachine&&!MACHINE_TYPES.includes(type))C('tool','na','Kein Werkzeug nötig');
        else{
          const ids=new Set([...list(p.assemblyIds),...(o?list(o.assemblyIds):[])]);
          list(db.toolassemblies).forEach(a=>{if(o&&a.order===o.number)ids.add(a.id)});
          const as=[...ids].map(id=>list(db.toolassemblies).find(a=>a.id===id)).filter(Boolean);
          const ready=as.filter(a=>a.status==='Einsatzbereit'),locked=as.filter(a=>a.status==='Gesperrt');
          const single=list(p.toolIds).map(id=>list(db.tools).find(t=>t.id===id)).filter(Boolean),noStock=single.filter(t=>known(t.qty)&&Number(t.qty)<=0);
          if(!as.length&&single.length){if(noStock.length)C('tool',urgent?'red':'yellow','Werkzeug nicht auf Lager: '+noStock.map(t=>t.title).join(', '));else C('tool','green',single.length+' Werkzeug(e) zugeordnet und auf Lager')}
          else if(as.length&&noStock.length&&!locked.length)C('tool',urgent?'red':'yellow','Werkzeug nicht auf Lager: '+noStock.map(t=>t.title).join(', '));
          else if(!as.length)C('tool',urgent?'red':'yellow','Werkzeug fehlt');
          else if(locked.length)C('tool','red','Werkzeug gesperrt: '+(locked[0].number||locked[0].title));
          else if(ready.length===as.length)C('tool','green','Alle Werkzeuge hergerichtet ('+as.length+')');
          else C('tool',urgent?'red':'yellow',ready.length+' von '+as.length+' Werkzeugen hergerichtet');
        }
        // Material zugeschnitten (Säge)
        const saw=all.filter(q=>q.id!==p.id&&classify(q.kind||q.title)==='saege');
        if(!['fraesen','drehen','schleifen'].includes(type))C('cut','na','Kein Zuschnitt nötig');
        else if(!saw.length)C('cut','na','Kein Zuschnitt geplant');
        else{const open=saw.filter(q=>q.status!=='Abgeschlossen');
          if(!open.length)C('cut','green','Material zugeschnitten');
          else{const q=open[0],s=sched.get(q.id);C('cut',(s&&s<today)?'red':'wait',(q.status==='Läuft'?'Zuschnitt läuft':'Wartet auf Zuschnitt')+stepWhen(q))}}
        // Programm gemacht
        const cams=all.filter(q=>q.id!==p.id&&classify(q.kind||q.title)==='cam');
        const progs=o&&wf&&wf.programIds?wf.programIds(shim(o),o,p):[];
        const camAll=o?(camByNum.get(o.number)||[]):[];
        const progList=progs.length?progs:camAll.map(c=>c.id);
        const prev=Rp&&o?previousOf(o):[];
        if(!['fraesen','drehen','schleifen','cam'].includes(type))C('prog','na','Kein Programm nötig');
        else{
          const fr=progList.map(id=>list(db.cam).find(c=>c.id===id)).filter(Boolean),notFree=fr.filter(c=>c.status!=='Freigegeben'),openCam=cams.filter(q=>q.status!=='Abgeschlossen');
          if(fr.length&&!notFree.length&&(type==='cam'||!openCam.length))C('prog','green','Programm fertig und freigegeben');
          else if(fr.length)C('prog',notFree.length?'yellow':'wait',notFree.length?'Programm noch nicht freigegeben':'Wartet auf Programm');
          else if(openCam.length){const q=openCam[0],s=sched.get(q.id);C('prog',(s&&s<today)?'red':'wait','Wartet auf Programm'+stepWhen(q))}
          else if(type==='cam')C('prog',urgent?'red':'yellow','Programm noch nicht erstellt');
          else C('prog',urgent?'red':'yellow','Programm fehlt');
        }
        // Programm neu oder Teil schon gemacht (nur Information, zählt nicht für die Ampel)
        {const had=prev.length?prev[0]:null,progOk=checks.prog.light==='green';
          if(had)info.progNew={light:progOk?'green':'yellow',text:'Schon gemacht: '+had.number+(had.revision?' (Rev. '+had.revision+')':'')+(progOk?'':'. Altes Programm zuordnen.')};
          else info.progNew={light:progOk?'green':'yellow',text:'Neues Teil: Programm '+(progOk?'ist fertig':'muss neu erstellt werden')}}
        // Vorarbeiten
        const waitFor=list(p.dependsOn).map(id=>list(db.planning).find(x=>x.id===id)).filter(x=>x&&x.status!=='Abgeschlossen');
        if(!list(p.dependsOn).length)C('pred','na','Keine Vorarbeit nötig');
        else if(waitFor.length)C('pred','wait','Wartet auf '+waitFor.map(x=>x.title).join(', '));
        else C('pred','green','Vorarbeiten fertig');
        // Prüfung dokumentiert
        {const q=list(db.quality).filter(x=>o&&x.order===o.number&&x.kind!=='Reklamation');
          if(!['versand','verpacken'].includes(type))C('qual','na','Keine Prüfung nötig');
          else if(q.length)C('qual','green','Prüfung dokumentiert');
          else C('qual','yellow','Prüfprotokoll fehlt')}
        // Freigabe
        if(o&&o.workflowVersion){if(!o.productionReleased)C('release','wait','Auftrag noch nicht freigegeben');else if(/Plan prüfen/.test(state))C('release','yellow','Arbeitsplan prüfen');else C('release','green','Auftrag freigegeben')}
        else C('release','na','Keine Freigabe nötig');
        C('time',h?'green':'yellow',h?'Zeit geplant':'Zeit nicht geplant');
        // Revision
        if(Rp&&o&&o.partNumber&&o.revision&&needsDrawing){const rc=checksOf(o),bad=rc.checks.filter(x=>x.light!=='green'&&!(x.id==='pdm'&&/^Keine Zeichnung/.test(x.text)));if(!bad.length)C('rev','green','Revision '+o.revision+' passt');else C('rev',bad.some(x=>x.light==='red')&&!rc.ack?'red':'yellow',bad.map(x=>x.text).join(' '))}else C('rev','na','Keine Revision');
        // Maschine
        if(machine&&machine.status==='Störung')C('machine','red','Maschine gestört');
        else if(machine&&machine.status==='Wartung')C('machine','yellow','Maschine in Wartung');
        else C('machine',isMachine?'green':'na',isMachine?'Maschine verfügbar':'Kein Maschinenstatus');
        // Nachfolger (für Säge / Programmierung: bis wann muss der nächste Bereich starten)
        const nx=all.filter(q=>list(q.dependsOn).includes(p.id)&&q.status!=='Abgeschlossen');
        nextText=nx.map(q=>placeName(db,q)+(sched.get(q.id)?' ab '+dde(sched.get(q.id)):'')).join(', ');
        const ranked=Object.entries(checks).filter(([,c])=>['red','yellow'].includes(c.light)).sort((a,b)=>RANK[b[1].light]-RANK[a[1].light]);
        for(const [k,c] of ranked){if(c.light==='yellow'&&HINT_ONLY.includes(k)){hints.push(c.text);continue}light=worst(light,c.light);reasons.push(c.text)}
        const waits=Object.values(checks).filter(c=>c.light==='wait').map(c=>c.text);
        if(waits.length){light=worst(light,'wait');waitsText=waits}
      }
      const waiting=[...reasons,...waitsText];
      rows.push({place:name,type,repeat:Rp&&o?previousOf(o).length:0,p,order:o,state,hours:h,booked,due,ls,done,light,reasons,waits:waitsText,hints,checks,info,nextText,waiting,missing:done?[]:Object.entries(checks).filter(([k,c])=>['material','drawing','tool'].includes(k)&&(c.light==='yellow'||c.light==='red')).map(([k])=>({material:'Material',drawing:'Zeichnung',tool:'Werkzeug'}[k]))});
    });
    const open=rows.filter(r=>!r.done).sort((a,b)=>(a.ls||a.due||'9999').localeCompare(b.ls||b.due||'9999')||(Number(a.p.sequence)||0)-(Number(b.p.sequence)||0));
    const doneRows=rows.filter(r=>r.done);
    const planOpen=open.reduce((n,r)=>n+r.hours,0),planDone=doneRows.reduce((n,r)=>n+r.hours,0);
    const booked=rows.reduce((n,r)=>n+r.booked,0);
    const todayH=open.filter(r=>r.due===today).reduce((n,r)=>n+r.hours,0);
    const weekH=open.filter(r=>r.due&&r.due>=today&&r.due<=horizon).reduce((n,r)=>n+r.hours,0);
    const maint=list(db.maintenance).filter(m=>m.machine===name&&m.status!=='Erledigt'&&m.due).sort((a,b)=>a.due.localeCompare(b.due));
    const reasons=[];let light=open.length?'green':'idle';
    open.forEach(r=>{light=worst(light,r.light)});
    const nRed=open.filter(r=>r.light==='red').length,nYel=open.filter(r=>r.light==='yellow').length,nWait=open.filter(r=>r.light==='wait').length;
    if(nRed)reasons.push(nRed+(nRed===1?' Arbeitsgang dringend':' Arbeitsgänge dringend'));
    if(nYel)reasons.push('Bei '+nYel+(nYel===1?' Arbeitsgang':' Arbeitsgängen')+' fehlt noch etwas');
    if(nWait)reasons.push(nWait+(nWait===1?' Arbeitsgang wartet':' Arbeitsgänge warten')+' auf Vorarbeit oder Freigabe');
    if(machine&&machine.status==='Störung'){light='red';reasons.unshift('Maschine gestört')}
    else if(machine&&machine.status==='Wartung'){light=worst(light==='idle'?'green':light,'yellow');reasons.unshift('Maschine in Wartung')}
    if(maint.length&&maint[0].due<today){light='red';reasons.splice(machine&&machine.status==='Störung'?1:0,0,'Wartung überfällig: '+maint[0].title)}
    else if(maint.length&&maint[0].due<=horizon){light=worst(light==='idle'?'green':light,'yellow');reasons.push('Wartung bald fällig: '+maint[0].title)}
    if(weekH>cap.week){light=worst(light,'yellow');reasons.push('Woche überbucht ('+Math.round(weekH)+' h von '+cap.week+' h)')}
    if(!reasons.length)reasons.push(open.length?'Alles startklar':'Nichts eingeplant');
    return {name,type,machine,isMachine,light,reasons,steps:open,doneSteps:doneRows,
      counts:{total:rows.length,done:doneRows.length,open:open.length,red:nRed,yellow:nYel,wait:nWait,green:open.length-nRed-nYel-nWait,overdue:open.filter(r=>r.checks.date&&r.checks.date.text==='Termin überschritten').length,running:open.filter(r=>r.p.status==='Läuft'||r.state==='Läuft').length},
      hours:{planOpen,planDone,booked,today:todayH,week:weekH},cap:{dayHours:cap.dayHours,weekDays:cap.weekDays,week:cap.week},
      progress:rows.length?doneRows.length/rows.length:0,
      hourProgress:planOpen+planDone>0?planDone/(planOpen+planDone):0,
      maintenance:maint,next:open[0]||null,attention:[...open].sort((a,b)=>RANK[b.light]-RANK[a.light]).find(r=>r.reasons.length||(r.waits||[]).length)||null,
      orders:[...new Set(open.map(r=>r.order&&r.order.number).filter(Boolean))]};
  });
  const order=(a,b)=>RANK[b.light]-RANK[a.light]||a.name.localeCompare(b.name,'de');
  return {places:places.sort(order),today};
}
const queueText=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ß/g,'ss');
function queueRows(rows,{query='',lane='open',today=''}={}){
  const words=queueText(query).trim().split(/\s+/).filter(Boolean);
  return list(rows).filter(r=>{
    const running=!r.done&&(r.p.status==='Läuft'||/^Läuft/.test(r.state));
    if(lane==='done'?!r.done:r.done)return false;
    if(lane==='running'&&!running)return false;
    if(lane==='start'&&(running||!today||![r.ls,r.due].some(d=>d&&d<=today)))return false;
    if(!words.length)return true;
    const o=r.order||{},p=r.p;
    const line=queueText([o.number,p.order,o.customer,o.title,o.partNumber,p.number,p.title,r.place].join(' '));
    return words.every(w=>line.includes(w));
  });
}
const api={analyze,queueRows,hoursOf,placeName,classify,latestStarts,workBack,easter,isHoliday,closedSet,calendar};
if(typeof module!=='undefined')module.exports=api;root.CncWorkplace=api;
})(typeof window!=='undefined'?window:globalThis);
