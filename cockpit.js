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
function area(vals,labels,cur){
 const W=640,H=190,pl=40,pr=10,pt=14,pb=26,pw=W-pl-pr,ph=H-pt-pb,mx=Math.max(1,...vals)*1.12,n=vals.length;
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
 const dl=c.delta===null?'':'<span class="ck-delta '+(c.delta>=0?'up':'down')+'">'+(c.delta>=0?'▲ ':'▼ ')+Math.abs(c.delta)+' %</span>';
 const kindName=K.find(k=>k[0]===c.kind)[1];
 let out='<section class="ck" aria-label="Überblick">';
 out+='<div class="ck-head"><div><div class="eyebrow">'+e(ctx.dateLabel)+'</div><h1 class="ck-hello">'+greet(ctx.hour)+(ctx.name?', '+e(ctx.name):'')+'</h1><div class="ck-todos">'+sub+'</div></div>'+(ctx.actions||'')+'</div>';
 if(ctx.canMoney){
  const g=c.goal;
  out+='<div class="ck-grid-top">';
  out+='<article class="ck-card ck-hero"><div class="ck-card-head"><div><div class="ck-label">'+e(kindName)+' · '+e(MON[+c.cur.slice(5,7)-1])+'</div><div class="ck-big"><strong>'+m(c.now)+'</strong>'+dl+'</div><div class="ck-note">'+(c.before>0?'Vormonat '+m(c.before):'Vormonat noch ohne Wert')+'</div></div>'+
   '<div class="ck-chips" role="tablist" aria-label="Kennzahl">'+K.map(([k,l])=>'<button type="button" role="tab" data-ck-kind="'+k+'" aria-selected="'+(k===c.kind)+'" class="'+(k===c.kind?'on':'')+'">'+l+'</button>').join('')+'</div></div>'+
   (c.vals.some(v=>v>0)?area(c.vals,labels):'<p class="ck-empty">Noch keine Werte in den letzten 6 Monaten. Sobald Aufträge ausgeliefert sind, wächst hier die Kurve.</p>')+'</article>';
  out+='<article class="ck-card ck-goal"><div class="ck-card-head"><div><div class="ck-label">Monatsziel</div><div class="ck-note">'+(g.target?(g.own?'Dein Ziel ':'Vorschlag ')+m(g.target):'Noch kein Ziel')+'</div></div><button type="button" class="ck-mini-btn" data-ck-target="1">'+(g.own?'Ändern':'Ziel setzen')+'</button></div>'+
   (g.target?gauge(g.pct,g.pace)+'<div class="ck-goal-row"><div><b>'+m(g.reached)+'</b><small>erreicht</small></div><div><b>'+m(Math.max(0,g.target-g.reached))+'</b><small>fehlt noch</small></div><div><b>'+g.daysLeft+'</b><small>Tage übrig</small></div></div>'+
    '<p class="ck-pace '+(g.pct>=g.pace?'ok':'low')+'">'+(g.pct>=1?'Ziel erreicht.':g.pct>=g.pace?'Du liegst vor dem Soll für heute.':'Du liegst hinter dem Soll für heute'+(g.perDay?': etwa '+m(g.perDay)+' pro Tag nötig.':'.'))+'</p>'
    :'<p class="ck-empty">Lege ein Umsatzziel für den Monat fest. Der Tacho zeigt dann, ob du im Plan bist.</p>')+'</article>';
  out+='</div>';
 }
 const tot=ctx.groups.reduce((s,g)=>s+g[2],0);
 out+='<div class="ck-grid-mini">';
 out+='<button type="button" class="ck-card ck-mini" data-order-shortcut="office"><div class="ck-label">Neue Anfragen · 7 Tage</div><div class="ck-mid"><strong>'+c.newWeek+'</strong>'+(c.newPrev||c.newWeek?'<span class="ck-delta '+(c.newWeek>=c.newPrev?'up':'down')+'">'+(c.newWeek>=c.newPrev?'▲ ':'▼ ')+Math.abs(c.newWeek-c.newPrev)+'</span>':'')+'</div>'+spark(c.weeks)+'<small>letzte 8 Wochen</small></button>';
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
  kpi('€',m(f.done[7]),'Umsatz diesen Monat','ausgelieferte Aufträge')+
  kpi('⏳',m(f.owed),'Offene Forderungen',f.owedCount+' Rechnung'+(f.owedCount===1?'':'en')+' offen')+
  kpi('✓',m(f.paidMonth),'Bezahlt diesen Monat','Zahlungseingänge')+
  kpi('↗',m(f.margin),'Nach festen Kosten','Umsatz minus feste und einmalige Kosten im Monat',f.margin<0?'neg':'')+
  '</div><div class="ck-grid-fin"><article class="ck-card"><div class="ck-card-head"><div><div class="ck-label">Umsatz pro Monat</div><div class="ck-note">Jahr bisher '+m(f.yearDone)+'</div></div></div>'+cols+'</article>'+
  '<article class="ck-card"><div class="ck-card-head"><div><div class="ck-label">Feste Kosten nach Art</div><div class="ck-note">wiederkehrende Ausgaben, auf den Monat gerechnet</div></div></div>'+(tot?'<div class="ck-ring-wrap">'+ring+'<ul class="ck-ring-list">'+f.parts.map((p,i)=>'<li><i class="r'+i+'"></i><span>'+e(p[0])+'</span><b>'+m(p[1])+'</b></li>').join('')+'</ul></div>':'<p class="ck-empty">Noch keine wiederkehrenden Ausgaben eingetragen.</p>')+'</article></div></section>';
}

const api={compute,financeCompute,html,financeHtml,_months:months};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.CncCockpit=api;
})(typeof window!=='undefined'?window:globalThis);
