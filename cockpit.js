// Rohling Cockpit: Überblick oben auf der Startseite und Finanz-Überblick auf der Geld-Seite.
// Rechnet nur aus vorhandenen Daten (Aufträge, Finanzen). Keine erfundenen Werte.
(function(root){
'use strict';
const list=a=>Array.isArray(a)?a:[];
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
const DONE=['Ausgeliefert','Bezahlt'],DEAD=['Abgelehnt','Storniert'];
const MON=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
const day=s=>String(s||'').slice(0,10);
const ym=s=>String(s||'').slice(0,7);
function months(today,n){const y=+today.slice(0,4),m=+today.slice(5,7)-1,out=[];for(let i=n-1;i>=0;i--){const d=new Date(Date.UTC(y,m-i,1));out.push(d.toISOString().slice(0,7))}return out}
function addDays(d,n){const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
function orderValue(o){if(Array.isArray(o.positions)&&o.positions.length)return o.positions.reduce((s,p)=>s+num(p.qty)*num(p.price),0);return num(o.qty)*num(o.price)}
function doneDay(o){return day(o.deliveredAt||o.paidAt||o.shippedAt||o.due||o.createdAt||o.date)}
function createdDay(o){return day(o.createdAt||o.date)}
const isIncome=f=>f&&f.type==='Einnahme'&&f.status!=='Storniert';
const isExpense=f=>f&&f.type==='Ausgabe'&&f.status!=='Storniert';
const perMonth={Monatlich:1,'Vierteljährlich':1/3,Halbjährlich:1/6,'Jährlich':1/12};

// ---------- Rechnen ----------
function compute(db,today,opts={}){
 today=day(today);const M=months(today,6),cur=M[5],prev=M[4];
 const orders=list(db&&db.orders),fin=list(db&&db.finance);
 const series={
  umsatz:M.map(m=>orders.filter(o=>DONE.includes(o.status)&&ym(doneDay(o))===m).reduce((s,o)=>s+orderValue(o),0)),
  eingang:M.map(m=>orders.filter(o=>!DEAD.includes(o.status)&&o.status!=='Anfrage'&&ym(createdDay(o))===m).reduce((s,o)=>s+orderValue(o),0)),
  zahlungen:M.map(m=>fin.filter(f=>isIncome(f)&&f.status==='Bezahlt'&&ym(f.paidAt||f.date)===m).reduce((s,f)=>s+num(f.amount),0))
 };
 const kind=series[opts.kind]?opts.kind:'umsatz',vals=series[kind],now=vals[5],before=vals[4];
 const delta=before>0?Math.round((now-before)/before*100):null;
 // Monatsziel: eigenes Ziel, sonst Vorschlag aus dem Schnitt der letzten 3 Monate mit Umsatz
 const past=series.umsatz.slice(2,5).filter(v=>v>0),avg=past.length?past.reduce((a,b)=>a+b,0)/past.length:0;
 const own=num(opts.target),target=own>0?own:avg>0?Math.max(500,Math.round(avg*1.1/500)*500):0;
 const y=+today.slice(0,4),mo=+today.slice(5,7),dim=new Date(Date.UTC(y,mo,0)).getUTCDate(),dd=+today.slice(8,10);
 const goal={target,own:own>0,reached:series.umsatz[5],pct:target>0?series.umsatz[5]/target:0,pace:dd/dim,daysLeft:dim-dd,
  perDay:target>series.umsatz[5]&&dim-dd>0?(target-series.umsatz[5])/(dim-dd+1):0};
 // Anfragen der letzten 8 Wochen
 const weeks=[];for(let i=7;i>=0;i--){const to=addDays(today,-7*i),from=addDays(to,-6);weeks.push(orders.filter(o=>{const c=createdDay(o);return c>=from&&c<=to}).length)}
 // Zusagequote der letzten 90 Tage: zugesagt / (zugesagt + abgelehnt + Angebot offen)
 const since=addDays(today,-90),recent=orders.filter(o=>createdDay(o)>=since&&o.status!=='Anfrage'&&o.status!=='Storniert');
 const won=recent.filter(o=>!['Angebot','Abgelehnt'].includes(o.status)).length,quote=recent.length?won/recent.length:null;
 const ow=fin.filter(f=>isIncome(f)&&f.status==='Offen'&&!(f.repeat&&f.repeat!=='Einmalig'));
 const owed=ow.reduce((s,f)=>s+num(f.amount),0),late=ow.filter(f=>day(f.dueDate||f.date)<today);
 return {today,months:M,cur,prev,kind,series,vals,now,before,delta,goal,weeks,newWeek:weeks[7],newPrev:weeks[6],quote,won,offered:recent.length,
  owed,owedCount:ow.length,late:late.length,lateSum:late.reduce((s,f)=>s+num(f.amount),0)};
}

function financeCompute(db,today){
 today=day(today);const M=months(today,8),y=today.slice(0,4),fin=list(db&&db.finance),orders=list(db&&db.orders);
 const inc=M.map(m=>fin.filter(f=>isIncome(f)&&f.status==='Bezahlt'&&ym(f.paidAt||f.date)===m).reduce((s,f)=>s+num(f.amount),0)+0);
 const done=M.map(m=>orders.filter(o=>DONE.includes(o.status)&&ym(doneDay(o))===m).reduce((s,o)=>s+orderValue(o),0));
 const yearDone=orders.filter(o=>DONE.includes(o.status)&&doneDay(o).slice(0,4)===y).reduce((s,o)=>s+orderValue(o),0);
 const open=fin.filter(f=>isIncome(f)&&f.status==='Offen'&&!(f.repeat&&f.repeat!=='Einmalig')),owed=open.reduce((s,f)=>s+num(f.amount),0);
 const paidMonth=fin.filter(f=>isIncome(f)&&f.status==='Bezahlt'&&ym(f.paidAt||f.date)===M[7]).reduce((s,f)=>s+num(f.amount),0);
 // Feste Kosten pro Monat nach Art (wiederkehrende Ausgaben auf den Monat umgerechnet)
 const cats={};let fixed=0;
 for(const f of fin.filter(isExpense)){const k=perMonth[f.repeat];if(!k)continue;const v=num(f.amount)*k;fixed+=v;const c=String(f.category||'Sonstiges').replace(/^Auto:.*/,'Auto');cats[c]=(cats[c]||0)+v}
 const parts=Object.entries(cats).sort((a,b)=>b[1]-a[1]);const top=parts.slice(0,4);const rest=parts.slice(4).reduce((s,x)=>s+x[1],0);if(rest>0)top.push(['Sonstiges',rest]);
 const oneOff=fin.filter(f=>isExpense(f)&&(!f.repeat||f.repeat==='Einmalig')&&ym(f.date)===M[7]).reduce((s,f)=>s+num(f.amount),0);
 return {months:M,done,inc,yearDone,owed,owedCount:open.length,paidMonth,fixed,parts:top,oneOff,margin:done[7]-fixed-oneOff};
}

// ---------- Zeichnen ----------
const sh=v=>{const a=Math.abs(v);return (v<0?'-':'')+(a>=1e6?(a/1e6).toFixed(1).replace('.',',')+' Mio':a>=1e4?Math.round(a/1e3)+' T':a>=1e3?(a/1e3).toFixed(1).replace('.',',')+' T':String(Math.round(a)))};
// narrow: Handy-Format, damit die Achsenschrift nicht auf 6 px schrumpft
function area(vals,labels,narrow){
 const W=narrow?340:640,H=narrow?170:190,pl=narrow?34:40,pr=narrow?8:10,pt=14,pb=26,pw=W-pl-pr,ph=H-pt-pb,mx=Math.max(1,...vals)*1.12,n=vals.length;
 const x=i=>pl+(n===1?pw/2:pw*i/(n-1)),yv=v=>pt+ph-v/mx*ph;
 let d='';vals.forEach((v,i)=>{const X=x(i),Y=yv(v);if(!i)d='M'+X+','+Y;else{const px=x(i-1),py=yv(vals[i-1]),cx=(px+X)/2;d+=' C'+cx+','+py+' '+cx+','+Y+' '+X+','+Y}});
 let g='';[0,.5,1].forEach(f=>{const Y=pt+ph-f*ph/1.12;g+='<line class="ck-grid" x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y+'" y2="'+Y+'"/><text class="ck-ax" x="'+(pl-6)+'" y="'+Y+'" text-anchor="end" dominant-baseline="middle">'+sh(mx/1.12*f)+'</text>'});
 labels.forEach((l,i)=>{g+='<text class="ck-ax'+(i===n-1?' ck-now':'')+'" x="'+x(i)+'" y="'+(H-6)+'" text-anchor="middle">'+l+'</text>'});
 const last=vals[n-1];
 return '<svg class="ck-area" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Verlauf der letzten '+n+' Monate"><defs><linearGradient id="ckFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".35"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>'+g+
  '<path class="ck-fill" d="'+d+' L'+x(n-1)+','+(pt+ph)+' L'+x(0)+','+(pt+ph)+' Z" fill="url(#ckFill)"/><path class="ck-line" d="'+d+'" fill="none"/>'+
  '<circle class="ck-dot" cx="'+x(n-1)+'" cy="'+yv(last)+'" r="5"/><circle class="ck-dot-ring" cx="'+x(n-1)+'" cy="'+yv(last)+'" r="10"/></svg>';
}
function gauge(pct,pace){
 const R=80,cx=100,cy=96,p=Math.max(0,Math.min(1,pct)),a=t=>Math.PI*(1-t),pt=t=>[cx+R*Math.cos(a(t)),cy-R*Math.sin(a(t))];
 const arc=(t0,t1)=>{const [x0,y0]=pt(t0),[x1,y1]=pt(t1);return 'M'+x0.toFixed(1)+','+y0.toFixed(1)+' A'+R+','+R+' 0 0 1 '+x1.toFixed(1)+','+y1.toFixed(1)};
 let ticks='';for(let i=0;i<=10;i++){const t=i/10,o=[cx+(R+9)*Math.cos(a(t)),cy-(R+9)*Math.sin(a(t))],q=[cx+(R+14)*Math.cos(a(t)),cy-(R+14)*Math.sin(a(t))];ticks+='<line class="ck-tick" x1="'+o[0].toFixed(1)+'" y1="'+o[1].toFixed(1)+'" x2="'+q[0].toFixed(1)+'" y2="'+q[1].toFixed(1)+'"/>'}
 const [px,py]=pt(Math.max(0,Math.min(1,pace)));
 return '<svg class="ck-gauge" viewBox="0 0 200 116" role="img" aria-label="'+Math.round(pct*100)+' Prozent vom Monatsziel">'+ticks+
  '<path class="ck-g-track" d="'+arc(0,1)+'"/>'+(p>0?'<path class="ck-g-val" d="'+arc(0,Math.max(.001,p))+'"/>':'')+
  '<circle class="ck-g-pace" cx="'+px.toFixed(1)+'" cy="'+py.toFixed(1)+'" r="5"><title>Soll heute</title></circle>'+
  '<g class="ck-needle" style="--ck-rot:'+(p*180-90)+'deg"><line x1="'+cx+'" y1="'+cy+'" x2="'+cx+'" y2="'+(cy-R+18)+'"/><circle cx="'+cx+'" cy="'+cy+'" r="6"/></g>'+
  '<text class="ck-g-pct" x="'+cx+'" y="'+(cy-30)+'" text-anchor="middle">'+Math.round(pct*100)+'%</text></svg>';
}
function spark(vals){const W=120,H=34,mx=Math.max(1,...vals),n=vals.length,x=i=>4+(W-8)*i/(n-1),y=v=>H-4-(v/mx)*(H-10);const d=vals.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+','+y(v).toFixed(1)).join(' ');
 return '<svg class="ck-spark" viewBox="0 0 '+W+' '+H+'" aria-hidden="true"><path d="'+d+'" fill="none"/><circle cx="'+x(n-1)+'" cy="'+y(vals[n-1])+'" r="3"/></svg>'}

function greet(h){return h<11?'Guten Morgen':h<18?'Guten Tag':'Guten Abend'}

// ctx: {esc, money, name, hour, dateLabel, kind, todo:[{n,label,nav|short}], groups:[[key,label,count]], canMoney}
function html(c,ctx){
 const e=ctx.esc,m=ctx.money,K=[['umsatz','Umsatz'],['eingang','Auftragseingang'],['zahlungen','Zahlungseingang']];
 const labels=c.months.map(x=>MON[+x.slice(5,7)-1]);
 const todoN=ctx.todo.reduce((s,t)=>s+t.n,0);
 const sub=todoN?ctx.todo.filter(t=>t.n).map(t=>'<button type="button" class="ck-todo" '+t.attr+'><b>'+t.n+'</b> '+e(t.label)+'</button>').join(''):'<span class="ck-calm">Heute ist nichts dringend.</span>';
 const dl=c.delta===null?'':'<span class="ck-delta '+(c.delta>=0?'up':'down')+'">'+ico(c.delta>=0?'up':'down',12)+Math.abs(c.delta)+' %</span>';
 const kindName=K.find(k=>k[0]===c.kind)[1];
 let out='<section class="ck" aria-label="Überblick">';
 out+='<div class="ck-head"><div><div class="eyebrow">'+e(ctx.dateLabel)+'</div><h1 class="ck-hello">'+greet(ctx.hour)+(ctx.name?', <em>'+e(ctx.name)+'</em>':'')+'</h1><div class="ck-todos">'+sub+'</div></div>'+(ctx.actions||'')+'</div>';
 if(ctx.lead)out+=ctx.lead;
 if(ctx.canMoney){
  const g=c.goal;
  out+='<div class="ck-grid-top">';
  out+='<article class="ck-card ck-hero"><div class="ck-card-head"><div><div class="ck-label">'+e(kindName)+' · '+e(MON[+c.cur.slice(5,7)-1])+'</div><div class="ck-big"><strong>'+m(c.now)+'</strong>'+dl+'</div><div class="ck-note">'+(c.before>0?'Vormonat '+m(c.before):'Vormonat noch ohne Wert')+'</div></div>'+
   '<div class="ck-chips" role="tablist" aria-label="Kennzahl">'+K.map(([k,l])=>'<button type="button" role="tab" data-ck-kind="'+k+'" aria-selected="'+(k===c.kind)+'" class="'+(k===c.kind?'on':'')+'">'+l+'</button>').join('')+'</div></div>'+
   (c.vals.some(v=>v>0)?area(c.vals,labels,ctx.narrow):'<p class="ck-empty">Noch keine Werte in den letzten 6 Monaten. Sobald Aufträge ausgeliefert sind, wächst hier die Kurve.</p>')+'</article>';
  out+='<article class="ck-card ck-goal"><div class="ck-card-head"><div><div class="ck-label">Monatsziel</div><div class="ck-note">'+(g.target?(g.own?'Dein Ziel ':'Vorschlag ')+m(g.target):'Noch kein Ziel')+'</div></div><button type="button" class="ck-mini-btn" data-ck-target="1">'+(g.own?'Ändern':'Ziel setzen')+'</button></div>'+
   (g.target?gauge(g.pct,g.pace)+'<div class="ck-goal-row"><div><b>'+m(g.reached)+'</b><small>erreicht</small></div><div><b>'+m(Math.max(0,g.target-g.reached))+'</b><small>fehlt noch</small></div><div><b>'+g.daysLeft+'</b><small>Tage übrig</small></div></div>'+
    '<p class="ck-pace '+(g.pct>=g.pace?'ok':'low')+'">'+(g.pct>=1?'Ziel erreicht.':g.pct>=g.pace?'Du liegst vor dem Soll für heute.':'Du liegst hinter dem Soll für heute'+(g.perDay?': etwa '+m(g.perDay)+' pro Tag nötig.':'.'))+'</p>'
    :'<p class="ck-empty">Lege ein Umsatzziel für den Monat fest. Der Tacho zeigt dann, ob du im Plan bist.</p>')+'</article>';
  out+='</div>';
 }
 const tot=ctx.groups.reduce((s,g)=>s+g[2],0);
 out+='<div class="ck-grid-mini">';
 out+='<button type="button" class="ck-card ck-mini" data-order-shortcut="office"><div class="ck-label">Neue Anfragen · 7 Tage</div><div class="ck-mid"><strong>'+c.newWeek+'</strong>'+(c.newPrev||c.newWeek?'<span class="ck-delta '+(c.newWeek>=c.newPrev?'up':'down')+'">'+ico(c.newWeek>=c.newPrev?'up':'down',12)+Math.abs(c.newWeek-c.newPrev)+'</span>':'')+'</div>'+spark(c.weeks)+'<small>letzte 8 Wochen</small></button>';
 out+='<button type="button" class="ck-card ck-mini" data-nav="orders"><div class="ck-label">Zusagequote · 90 Tage</div><div class="ck-mid"><strong>'+(c.quote===null?'–':Math.round(c.quote*100)+' %')+'</strong></div><div class="ck-bar"><i style="width:'+Math.round((c.quote||0)*100)+'%"></i></div><small>'+(c.offered?c.won+' von '+c.offered+' Angeboten zugesagt':'noch keine Angebote')+'</small></button>';
 out+='<button type="button" class="ck-card ck-mini" data-nav="orders"><div class="ck-label">Offene Aufträge</div><div class="ck-mid"><strong>'+tot+'</strong></div><div class="ck-seg">'+ctx.groups.map((g,i)=>g[2]?'<i class="s'+i+'" style="flex:'+g[2]+'" title="'+e(g[1])+': '+g[2]+'"></i>':'').join('')+(tot?'':'<i class="s-empty" style="flex:1"></i>')+'</div><small class="ck-legend">'+ctx.groups.map((g,i)=>'<span><i class="s'+i+'"></i>'+e(g[1])+' '+g[2]+'</span>').join('')+'</small></button>';
 if(ctx.canMoney)out+='<button type="button" class="ck-card ck-mini'+(c.late?' warn':'')+'" data-nav="finance"><div class="ck-label">Offene Rechnungen</div><div class="ck-mid"><strong>'+m(c.owed)+'</strong></div><div class="ck-bar'+(c.late?' warn':'')+'"><i style="width:'+(c.owed?Math.round(c.lateSum/c.owed*100):0)+'%"></i></div><small>'+(c.owedCount?c.owedCount+' offen'+(c.late?' · '+c.late+' überfällig':' · keine überfällig'):'alles bezahlt')+'</small></button>';
 out+='</div></section>';
 return out;
}

function financeHtml(f,ctx){
 const e=ctx.esc,m=ctx.money,labels=f.months.map(x=>MON[+x.slice(5,7)-1]),mx=Math.max(1,...f.done);
 const tot=f.parts.reduce((s,p)=>s+p[1],0);
 const kpi=(icon,v,l,n,cls)=>'<article class="ck-card ck-kpi'+(cls?' '+cls:'')+'"><div class="ck-kpi-ico" aria-hidden="true">'+icon+'</div><strong>'+v+'</strong><div class="ck-label">'+e(l)+'</div><small>'+e(n)+'</small></article>';
 let cols='<div class="ck-cols" role="img" aria-label="Umsatz pro Monat">'+f.done.map((v,i)=>'<div class="ck-col'+(i===f.done.length-1?' now':'')+'"><span class="ck-col-v">'+(v?sh(v):'')+'</span><i style="height:'+Math.max(2,Math.round(v/mx*100))+'%"></i><span class="ck-col-l">'+labels[i]+'</span></div>').join('')+'</div>';
 let ring='';if(tot>0){const C=2*Math.PI*42;let off=0;ring='<svg class="ck-ring" viewBox="0 0 110 110" aria-hidden="true"><circle class="ck-ring-bg" cx="55" cy="55" r="42"/>'+f.parts.map((p,i)=>{const len=p[1]/tot*C,s='<circle class="ck-ring-s r'+i+'" cx="55" cy="55" r="42" stroke-dasharray="'+len.toFixed(2)+' '+(C-len).toFixed(2)+'" stroke-dashoffset="'+(-off).toFixed(2)+'"/>';off+=len;return s}).join('')+'<text x="55" y="52" text-anchor="middle" class="ck-ring-big">'+sh(tot)+'</text><text x="55" y="68" text-anchor="middle" class="ck-ring-sm">pro Monat</text></svg>'}
 return '<section class="ck ck-fin" aria-label="Finanz-Überblick"><div class="ck-grid-kpi">'+
  kpi(ico('euro',20),m(f.done[7]),'Umsatz diesen Monat','ausgelieferte Aufträge')+
  kpi(ico('hourglass',20),m(f.owed),'Offene Forderungen',f.owedCount+' Rechnung'+(f.owedCount===1?'':'en')+' offen')+
  kpi(ico('check',20),m(f.paidMonth),'Bezahlt diesen Monat','Zahlungseingänge')+
  kpi(ico('trend',20),m(f.margin),'Nach festen Kosten','Umsatz minus feste und einmalige Kosten im Monat',f.margin<0?'neg':'')+
  '</div><div class="ck-grid-fin"><article class="ck-card"><div class="ck-card-head"><div><div class="ck-label">Umsatz pro Monat</div><div class="ck-note">Jahr bisher '+m(f.yearDone)+'</div></div></div>'+cols+'</article>'+
  '<article class="ck-card"><div class="ck-card-head"><div><div class="ck-label">Feste Kosten nach Art</div><div class="ck-note">wiederkehrende Ausgaben, auf den Monat gerechnet</div></div></div>'+(tot?'<div class="ck-ring-wrap">'+ring+'<ul class="ck-ring-list">'+f.parts.map((p,i)=>'<li><i class="r'+i+'"></i><span>'+e(p[0])+'</span><b>'+m(p[1])+'</b></li>').join('')+'</ul></div>':'<p class="ck-empty">Noch keine wiederkehrenden Ausgaben eingetragen.</p>')+'</article></div></section>';
}


// ---------- Kurz-Statistik je Bereich ----------
// Jede Kachel: {icon,label,value,note,viz,tone,attr}; viz: {t:'spark',v:[...]}|{t:'bar',p:0..1}|{t:'seg',v:[[wert,klasse]...]}
function weekly(items,dayOf,today,n,val){const out=[];for(let i=n-1;i>=0;i--){const to=addDays(today,-7*i),from=addDays(to,-6);out.push(items.filter(x=>{const d=dayOf(x);return d>=from&&d<=to}).reduce((s,x)=>s+(val?val(x):1),0))}return out}
const lowStock=x=>x&&x.qty!==''&&x.qty!=null&&Number.isFinite(+x.qty)&&num(x.min)>0&&num(x.qty)<num(x.min);
const fmtDay=d=>d?d.slice(8,10)+'.'+d.slice(5,7)+'.':'';
const OPEN_BUY=x=>!['Erhalten','Geliefert','Eingegangen','Storniert','Abgeschlossen'].includes(x.status);
function areaStats(kind,db,today,extra={}){
 today=day(today);const L=k=>list(db&&db[k]);const T=[];
 if(kind==='resources'){
  const mats=L('materials'),tools=L('tools'),mv=mats.reduce((s,x)=>s+num(x.qty)*num(x.cost),0),tv=tools.reduce((s,x)=>s+num(x.qty)*num(x.cost),0);
  const low=[...mats,...tools].filter(lowStock),items=mats.length+tools.length;
  const q=mats.reduce((s,x)=>s+num(x.qty),0),r=mats.reduce((s,x)=>s+num(x.reserved),0);
  const buy=L('purchasing').filter(OPEN_BUY).sort((a,b)=>String(a.due||'9').localeCompare(String(b.due||'9')));
  T.push({icon:'box',label:'Lagerwert',value:{money:mv+tv},note:'Material '+Math.round(mv).toLocaleString('de-DE')+' € · Werkzeug '+Math.round(tv).toLocaleString('de-DE')+' €',viz:{t:'seg',v:[[mv,'s0'],[tv,'s3']]}});
  T.push({icon:'alert',label:'Unter Mindestbestand',value:{n:low.length},note:low.length?low.slice(0,2).map(x=>String(x.title||'').replace(/^DEMO\s+/i,'')).join(', ')+(low.length>2?' …':''):'alles ausreichend da',viz:{t:'bar',p:items?low.length/items:0},tone:low.length?'warn':'ok',attr:'data-nav="materials"'});
  T.push({icon:'lock',label:'Für Aufträge reserviert',value:{pct:q?r/q:0},note:Math.round(r)+' von '+Math.round(q)+' Einheiten Material',viz:{t:'bar',p:q?r/q:0}});
  T.push({icon:'truck',label:'Offene Bestellungen',value:{n:buy.length},note:buy.length?(buy[0].due&&day(buy[0].due)<today?'Lieferung überfällig seit '+fmtDay(day(buy[0].due)):'nächste Lieferung '+(buy[0].due?'am '+fmtDay(day(buy[0].due)):'ohne Termin')):'nichts bestellt',tone:buy.some(x=>x.due&&day(x.due)<today)?'warn':'',attr:'data-nav="purchasing"'});
 }
 if(kind==='production'){
  const time=L('time'),wk=time.filter(x=>day(x.date)>addDays(today,-7)&&day(x.date)<=today).reduce((s,x)=>s+num(x.hours),0);
  const steps=L('planning').filter(x=>x.status!=='Abgeschlossen'),running=list(db&&db.orders).filter(o=>['In Fertigung','Qualitätsprüfung','Prüfen'].includes(o.status)).length;
  const qa=L('quality'),qOk=qa.filter(x=>/bestanden|i\.?\s?o/i.test(String(x.status||x.result))&&!/nicht/i.test(String(x.status))).length,qOpen=qa.filter(x=>/offen|geplant/i.test(String(x.status||''))).length;
  const mt=L('maintenance').filter(x=>!/erledigt|abgeschlossen/i.test(String(x.status||''))).sort((a,b)=>String(a.due||'9').localeCompare(String(b.due||'9'))),late=mt.filter(x=>x.due&&day(x.due)<today).length;
  T.push({icon:'clock',label:'Stunden · 7 Tage',value:{h:wk},note:'gebucht, letzte 8 Wochen im Verlauf',viz:{t:'spark',v:weekly(time,x=>day(x.date),today,8,x=>num(x.hours))},attr:'data-nav="time"'});
  T.push({icon:'gear',label:'Offene Arbeitsgänge',value:{n:steps.length},note:running+' Auftr'+(running===1?'ag':'äge')+' in Fertigung',viz:{t:'bar',p:L('planning').length?1-steps.length/L('planning').length:0},attr:'data-nav="planning"'});
  T.push({icon:'check',label:'Prüfungen',value:{n:qa.length},note:qa.length?qOk+' bestanden'+(qOpen?' · '+qOpen+' offen':''):'noch keine Prüfung',viz:{t:'seg',v:[[qOk,'s0'],[qOpen,'s3'],[Math.max(0,qa.length-qOk-qOpen),'s4']]},tone:qOpen?'warn':'',attr:'data-nav="quality"'});
  T.push({icon:'wrench',label:'Wartung',value:{n:mt.length},note:mt.length?(late?late+' überfällig seit '+fmtDay(day(mt[0].due)):'nächste '+(mt[0].due?'am '+fmtDay(day(mt[0].due)):'ohne Termin')):'nichts geplant',tone:late?'warn':'',attr:'data-nav="maintenance"'});
 }
 if(kind==='files'){
  const pdm=L('pdm'),cam=L('cam'),rel=a=>a.filter(x=>/freigegeben/i.test(String(x.status||''))).length,wait=list(db&&db.orders).filter(o=>o.status==='CAM offen').length;
  T.push({icon:'file',label:'Zeichnungen',value:{n:pdm.length},note:rel(pdm)+' freigegeben',viz:{t:'bar',p:pdm.length?rel(pdm)/pdm.length:0},attr:'data-nav="pdm"'});
  T.push({icon:'code',label:'CNC-Programme',value:{n:cam.length},note:rel(cam)+' freigegeben',viz:{t:'bar',p:cam.length?rel(cam)/cam.length:0},attr:'data-nav="cam"'});
  T.push({icon:'alert',label:'Aufträge warten auf CAM',value:{n:wait},note:wait?'Programm fehlt noch':'kein Auftrag wartet',tone:wait?'warn':'ok'});
  T.push({icon:'book',label:'Anleitungen',value:{n:L('knowledge').length},note:'für die Werkstatt',viz:{t:'spark',v:weekly([...pdm,...cam,...L('knowledge')],x=>day(x.createdAt),today,8)},attr:'data-nav="knowledge"'});
 }
 if(kind==='office'){
  const cu=L('customers'),neu=cu.filter(x=>day(x.createdAt)>addDays(today,-30)).length,y=today.slice(0,4),by={};
  for(const o of list(db&&db.orders))if(DONE.includes(o.status)&&doneDay(o).slice(0,4)===y&&o.customer)by[o.customer]=(by[o.customer]||0)+orderValue(o);
  const top=Object.entries(by).sort((a,b)=>b[1]-a[1]),sum=top.reduce((s,x)=>s+x[1],0);
  const sup=L('suppliers'),lead=sup.filter(x=>num(x.lead)>0),buy=L('purchasing').filter(OPEN_BUY);
  T.push({icon:'users',label:'Kunden',value:{n:cu.length},note:neu?'+'+neu+' in 30 Tagen':'keine neuen in 30 Tagen',viz:{t:'spark',v:weekly(cu,x=>day(x.createdAt),today,8)},attr:'data-nav="customers"'});
  T.push({icon:'star',label:'Top-Kunde '+y,value:{text:top.length?String(top[0][0]).replace(/^DEMO\s+/i,''):'–'},note:top.length?Math.round(top[0][1]).toLocaleString('de-DE')+' € · '+Math.round(top[0][1]/sum*100)+' % vom Umsatz':'noch kein Umsatz',viz:top.length?{t:'seg',v:top.slice(0,4).map((x,i)=>[x[1],'s'+i])}:null});
  T.push({icon:'truck',label:'Lieferanten',value:{n:sup.length},note:lead.length?'Ø '+Math.round(lead.reduce((s,x)=>s+num(x.lead),0)/lead.length)+' Tage Lieferzeit':'Lieferzeit nicht eingetragen',attr:'data-nav="suppliers"'});
  T.push({icon:'cart',label:'Bestellt, noch offen',value:{money:buy.reduce((s,x)=>s+num(x.amount),0)},note:buy.length+' Bestellung'+(buy.length===1?'':'en'),attr:'data-nav="purchasing"'});
 }
 if(kind==='admin'){
  const emp=L('employees'),roles=L('roles'),keys=['orders','materials','tools','customers','suppliers','machines','finance','time','pdm','cam','planning','quality','maintenance','purchasing','employees','knowledge'];
  const all=keys.reduce((s,k)=>s+L(k).length,0),saved=day(extra.lastSaved),ago=saved?Math.round((Date.parse(today)-Date.parse(saved))/864e5):null;
  T.push({icon:'users',label:'Mitarbeiter',value:{n:emp.length},note:extra.team?extra.team+' im Team-Konto':'im Betrieb angelegt',attr:'data-nav="employees"'});
  T.push({icon:'key',label:'Rollen',value:{n:roles.length},note:'legen fest, wer was sieht',attr:'data-nav="roles"'});
  T.push({icon:'db',label:'Einträge gesamt',value:{n:all},note:L('orders').length+' Aufträge · '+(L('materials').length+L('tools').length)+' Lagerartikel',viz:{t:'seg',v:[[L('orders').length,'s0'],[L('materials').length+L('tools').length,'s1'],[L('finance').length,'s2'],[Math.max(0,all-L('orders').length-L('materials').length-L('tools').length-L('finance').length),'s4']]}});
  T.push({icon:'shield',label:'Letzte Sicherung',value:{text:saved?(ago<=0?'heute':ago===1?'gestern':'vor '+ago+' Tagen'):'noch nie'},note:saved?'am '+fmtDay(saved)+saved.slice(0,4):'Sicherung unter Daten erstellen',tone:ago===null||ago>14?'warn':'ok',attr:'data-nav="data"'});
 }
 return T;
}
const ico=(n,z)=>'<svg viewBox="0 0 24 24" width="'+(z||18)+'" height="'+(z||18)+'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONS[n]||'')+'</svg>';
const ICONS={euro:'<path d="M17.5 6.5A6.5 6.5 0 1 0 17.5 17.5M4 10h9M4 14h9"/>',hourglass:'<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9m10-18c0 5-5 6-5 9s5 4 5 9"/>',trend:'<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',up:'<path d="M12 19V6m-6 6 6-6 6 6"/>',down:'<path d="M12 5v13m-6-6 6 6 6-6"/>',box:'<path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/>',alert:'<path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5"/><path d="M12 18h.01"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',truck:'<path d="M3 6h11v10H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',check:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',wrench:'<path d="M14.7 6.3a4 4 0 00-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 005.4-5.4l-2.5 2.5-2.5-.5-.5-2.5 2.5-2.5z"/>',file:'<path d="M14 3H6v18h12V7l-4-4z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 17h6"/>',code:'<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13 6l-2 12"/>',book:'<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5z"/><path d="M4 19a2 2 0 012-2h13"/>',users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14a6 6 0 013.5 6"/>',star:'<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9L12 3z"/>',cart:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 002 1.6h8.6a2 2 0 002-1.6L22 7H6"/>',key:'<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L21 2M17 6l3 3M15 8l2 2"/>',db:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'};
function stripHtml(tiles,ctx){
 if(!tiles||!tiles.length)return '';const e=ctx.esc,m=ctx.money;
 const val=v=>v.money!=null?m(v.money):v.pct!=null?Math.round(v.pct*100)+' %':v.h!=null?(Math.round(v.h*10)/10).toLocaleString('de-DE')+' h':v.n!=null?String(v.n):e(v.text);
 const viz=z=>{if(!z)return '';if(z.t==='spark'&&z.v&&z.v.length>1)return spark(z.v);if(z.t==='bar')return '<div class="ck-bar"><i style="width:'+Math.round(Math.max(0,Math.min(1,z.p))*100)+'%"></i></div>';
  if(z.t==='seg'){const tot=z.v.reduce((s,x)=>s+Math.max(0,x[0]),0);return '<div class="ck-seg">'+(tot?z.v.filter(x=>x[0]>0).map(x=>'<i class="'+x[1]+'" style="flex:'+x[0]+'"></i>').join(''):'<i class="s-empty" style="flex:1"></i>')+'</div>'}return ''};
 return '<section class="ck ck-strip" aria-label="Kurz-Statistik">'+tiles.map(t=>{const tag=t.attr?'button type="button" '+t.attr:'article';
  return '<'+tag+' class="ck-card ck-stat'+(t.tone?' '+t.tone:'')+(t.value.text!=null?' is-text':'')+'"><div class="ck-stat-top"><span class="ck-stat-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+(ICONS[t.icon]||'')+'</svg></span><span class="ck-label">'+e(t.label)+'</span></div><strong>'+val(t.value)+'</strong>'+viz(t.viz)+'<small>'+e(t.note||'')+'</small></'+(t.attr?'button':'article')+'>'}).join('')+'</section>';
}

const api={compute,financeCompute,html,financeHtml,areaStats,stripHtml,_months:months};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.CncCockpit=api;
})(typeof window!=='undefined'?window:globalThis);
