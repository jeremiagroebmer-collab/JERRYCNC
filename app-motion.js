// Rohling: Übergänge beim Seitenwechsel.
// Nur wenn die Seite wirklich wechselt (nicht bei jedem Neuzeichnen durch Chat oder Sync):
//  * Inhalt blendet weich ein, Karten kommen nacheinander
//  * große Zahlen zählen hoch
//  * Balken wachsen, Linien zeichnen sich
//  * die Markierung in Seitenleiste und Fußleiste gleitet zum neuen Punkt
// Bei "Bewegung reduzieren" im System passiert nichts davon.
(function(){
'use strict';
if(typeof window==='undefined'||typeof document==='undefined')return;
const reduce=()=>window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let lastPage=null,timer=0,frame=0;
const glidePos={};

// ---------- Zahlen ----------
const NUM=/^([^\d+-]*?)([+-]?\d{1,3}(?:\.\d{3})+|[+-]?\d+)(,\d+)?(\s?(?:€|%|h|Std\.?|Stk\.?|kg|m|min|Tage?)?)$/;
function countUp(root){
 const els=[];
 for(const el of root.querySelectorAll('b,strong,.timer-value,.ch-big,.ck-g-pct')){
  if(el.children.length||els.length>=24)continue;
  const t=(el.textContent||'').trim();const m=t.match(NUM);if(!m)continue;
  if(parseFloat(getComputedStyle(el).fontSize)<18)continue;
  const r=el.getBoundingClientRect();if(!r.width||r.top>innerHeight)continue;
  const grouped=m[2].includes('.'),dec=m[3]?m[3].length-1:0,target=parseFloat(m[2].replace(/\./g,'')+(m[3]?'.'+m[3].slice(1):''));
  if(!isFinite(target)||Math.abs(target)<2&&!dec)continue;
  els.push({el,t,pre:m[1],suf:m[4]||'',grouped,dec,target});
 }
 if(!els.length)return;
 const fmt=(v,o)=>{let s=Math.abs(v).toFixed(o.dec);let [i,f]=s.split('.');if(o.grouped)i=i.replace(/\B(?=(\d{3})+(?!\d))/g,'.');return o.pre+(v<0?'-':'')+i+(f?','+f:'')+o.suf};
 for(const o of els){o.el.style.minWidth=o.el.getBoundingClientRect().width+'px';o.el.style.display=getComputedStyle(o.el).display==='inline'?'inline-block':'';o.el.textContent=fmt(0,o)}
 const t0=performance.now(),D=750;
 const step=now=>{const p=Math.min(1,(now-t0)/D),e=1-Math.pow(1-p,3);
  for(const o of els){if(!o.el.isConnected)continue;o.el.textContent=p>=1?o.t:fmt(o.target*e,o);if(p>=1){o.el.style.minWidth='';o.el.style.display=''}}
  if(p<1)requestAnimationFrame(step)};
 requestAnimationFrame(step);
}

// ---------- Balken und Linien ----------
function grow(root){
 let i=0;
 for(const svg of root.querySelectorAll('svg.chart')){
  const horiz=/Balken/.test(svg.getAttribute('aria-label')||'');
  for(const r of svg.querySelectorAll('rect')){r.classList.add(horiz?'mv-grow-x':'mv-grow-y');r.style.animationDelay=Math.min(i++,20)*28+'ms'}
  for(const p of svg.querySelectorAll('polyline,path')){
   const fill=p.getAttribute('fill');if(fill&&fill!=='none'){p.classList.add('mv-fade');continue}
   let L=0;try{L=p.getTotalLength()}catch(e){}if(!L)continue;
   p.style.strokeDasharray=L;p.style.strokeDashoffset=L;p.getBoundingClientRect();
   p.style.transition='stroke-dashoffset .9s cubic-bezier(.3,.7,.2,1)';p.style.strokeDashoffset='0';
   setTimeout(()=>{if(p.isConnected){p.style.strokeDasharray='';p.style.strokeDashoffset='';p.style.transition=''}},1000);
  }
  for(const c of svg.querySelectorAll('circle'))c.classList.add('mv-fade');
 }
 for(const p of root.querySelectorAll('svg.ck-area .ck-line,svg.ck-spark path,svg.ck-gauge .ck-g-val')){let L=0;try{L=p.getTotalLength()}catch(e){}if(!L)continue;
  p.style.strokeDasharray=L;p.style.strokeDashoffset=L;p.getBoundingClientRect();p.style.transition='stroke-dashoffset 1.1s cubic-bezier(.3,.7,.2,1) .15s';p.style.strokeDashoffset='0';
  setTimeout(()=>{if(p.isConnected){p.style.strokeDasharray='';p.style.strokeDashoffset='';p.style.transition=''}},1400)}
 for(const f of root.querySelectorAll('svg.ck-area .ck-fill,svg.ck-area .ck-dot,svg.ck-spark circle'))f.classList.add('mv-fade-late');
 for(const c of root.querySelectorAll('.ck-col i')){c.classList.add('mv-grow-y');c.style.animationDelay=(150+Math.min(i++,20)*55)+'ms'}
 for(const b of root.querySelectorAll('.ck-bar>i,.ck-seg')){b.classList.add('mv-grow-x');b.style.animationDelay='250ms'}
 for(const b of root.querySelectorAll('.stat-bar-track>div,.wp-bar>i,.forecast-bar>i,.load-bar>i')){b.classList.add('mv-grow-x');b.style.animationDelay=Math.min(i++,20)*28+'ms'}
}

// ---------- Inhalt einblenden ----------
function enter(app){
 const kids=[...app.children].filter(k=>k.nodeType===1);
 kids.forEach((k,n)=>k.style.setProperty('--mv-i',String(Math.min(n,8))));
 // Karten in Rastern einzeln staffeln
 let n=0;for(const g of app.querySelectorAll('.ck-strip>*,.ck-grid-top>*,.ck-grid-mini>*,.ck-grid-kpi>*,.ck-grid-fin>*,.overview-numbers>*,.compact-stats>*,.analytics-metrics>*,.wp-cards>*,.dashboard-columns>*,.guide-links>*'))g.style.setProperty('--mv-j',String(Math.min(n++,10)));
 app.classList.remove('mv-in');void app.offsetWidth;app.classList.add('mv-in');
 clearTimeout(timer);timer=setTimeout(()=>app.classList.remove('mv-in'),650);
}

// ---------- Gleitende Markierung ----------
function glide(box,sel,key){
 const host=document.getElementById(box);if(!host)return;
 const t=host.querySelector(sel);const old=glidePos[key];
 if(!t||!t.getClientRects().length){glidePos[key]=null;return}
 const hr=host.getBoundingClientRect(),r=t.getBoundingClientRect();
 const now={x:r.left-hr.left+host.scrollLeft,y:r.top-hr.top+host.scrollTop,w:r.width,h:r.height};glidePos[key]=now;
 if(!old||Math.abs(old.w-now.w)>12||Math.abs(old.h-now.h)>12||Math.abs(old.x-now.x)+Math.abs(old.y-now.y)<2)return;
 if(getComputedStyle(host).position==='static')host.style.position='relative';
 const g=document.createElement('span');g.className='mv-glide mv-glide-'+key;g.setAttribute('aria-hidden','true');
 const rad=getComputedStyle(t).borderRadius;g.style.borderRadius=rad;
 const set=p=>{g.style.transform='translate('+p.x+'px,'+p.y+'px)';g.style.width=p.w+'px';g.style.height=p.h+'px'};
 set(old);host.append(g);t.classList.add('mv-target');g.getBoundingClientRect();
 // kurz strecken wie ein Tropfen, dann ankommen
 g.style.transition='transform .38s cubic-bezier(.5,0,.15,1),width .38s,height .38s,opacity .2s .3s';
 set(now);
 setTimeout(()=>{g.style.opacity='0';t.classList.remove('mv-target')},340);
 setTimeout(()=>g.remove(),600);
}

function onRender(e){
 const page=e&&e.detail&&e.detail.page;
 const app=document.getElementById('app');if(!app||page==null)return;
 cancelAnimationFrame(frame);frame=0;
 if(page===lastPage){app.classList.remove('mv-in');return}const first=lastPage===null;lastPage=page;
 // Erster Aufbau nach dem Laden: sofort zeigen, nichts einblenden (sonst flackert es)
 if(first||reduce()){glidePos.side=null;glidePos.bottom=null;if(!reduce()){glide('sidebar','.navbtn.active','side');glide('bottom','button.active .nav-icon-tile','bottom')}document.documentElement.classList.add('mv-ready');return}
 const dlg=document.querySelector('dialog[open]');if(dlg)return;
 glide('sidebar','.navbtn.active','side');glide('bottom','button.active .nav-icon-tile','bottom');
 enter(app);
 frame=requestAnimationFrame(()=>{frame=0;if(!reduce()&&lastPage===page){grow(app);countUp(app)}});
}

// Lichtschein auf Karten: folgt Maus oder Finger (nur Position setzen, Rest macht CSS)
const GLOW='.ck-card,.guide-links>button';let gq=null,gEl=null,gX=0,gY=0,touched=null;
function glowAt(el,x,y){const r=el.getBoundingClientRect();el.style.setProperty('--gx',Math.round(x-r.left)+'px');el.style.setProperty('--gy',Math.round(y-r.top)+'px')}
document.addEventListener('pointermove',e=>{const el=e.target.closest&&e.target.closest(GLOW);if(!el)return;gEl=el;gX=e.clientX;gY=e.clientY;if(!gq)gq=requestAnimationFrame(()=>{gq=null;if(gEl)glowAt(gEl,gX,gY)})},{passive:true});
document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;const el=e.target.closest&&e.target.closest(GLOW);if(!el)return;glowAt(el,e.clientX,e.clientY);if(touched&&touched!==el)touched.classList.remove('is-touched');touched=el;el.classList.add('is-touched');clearTimeout(el._gt);el._gt=setTimeout(()=>el.classList.remove('is-touched'),650)},{passive:true});
window.addEventListener('cnc:render',onRender);
window.CncMotion={_onRender:onRender,_countUp:countUp,_NUM:NUM};
})();
