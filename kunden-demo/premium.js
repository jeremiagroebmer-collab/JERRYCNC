/* Rohling · Premium-Bewegung für die Kundenseiten.
   Kompatibel mit der Content Security Policy: keine Inline-Stile, nur CSS-Variablen und Klassen.
   Ohne JavaScript oder bei „Bewegung reduzieren“ bleibt jeder Inhalt sichtbar. */
(function(){
'use strict';
const root=document.documentElement;
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const finePointer=matchMedia('(hover: hover) and (pointer: fine)');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

/* Kopfzeile und Lesefortschritt */
const bar=document.createElement('div');
bar.className='pm-progress';bar.setAttribute('aria-hidden','true');
document.body.append(bar);
let ticking=false;
const onScroll=()=>{
  if(ticking)return;ticking=true;
  requestAnimationFrame(()=>{
    ticking=false;
    const max=root.scrollHeight-innerHeight;
    root.classList.toggle('pm-scrolled',scrollY>24);
    bar.style.setProperty('--pm-p',max>0?clamp(scrollY/max,0,1).toFixed(4):'0');
  });
};
addEventListener('scroll',onScroll,{passive:true});
addEventListener('resize',onScroll,{passive:true});
onScroll();

if(calm.matches)return;

/* Gestaffeltes Hereingleiten beim Scrollen */
const revealSel=[
  '.pm-marquee','.pm-stats>div','.launch-section-head','.launch-path','.personal-heading','.personal-card','.personal-foot',
  '.launch-steps .pm-steps-head','.launch-steps>div','.launch-next',
  '.cards article','.story-panel','.printer-card','.printer-list li','.machine-photos figure','.advice-steps li','.page-cta','.faq',
  '.contact>form','.contact>div','.inbox-disclosure','.section>h2','.section>.lead','.details article','.detail-list>*'
].join(',');
const hashTarget=location.hash?document.getElementById(decodeURIComponent(location.hash.slice(1))):null;
const groups=new Map();
const targets=[...document.querySelectorAll(revealSel)].filter(el=>{
  if(el.closest('.launch-hero'))return false;
  if(hashTarget&&(hashTarget.contains(el)||el.contains(hashTarget)))return false;
  if(el.matches(':focus-within'))return false;
  return el.getBoundingClientRect().top>innerHeight*.92;
});
for(const el of targets){
  const n=groups.get(el.parentElement)||0;groups.set(el.parentElement,n+1);
  el.style.setProperty('--pm-i',String(n%4));
  el.classList.add('pm-hide');
}
const show=el=>{
  if(!el.classList.contains('pm-hide'))return;
  el.classList.add('pm-show');el.classList.remove('pm-hide');
  const done=e=>{if(e.target!==el||e.propertyName!=='transform')return;el.removeEventListener('transitionend',done);el.classList.add('pm-done')};
  el.addEventListener('transitionend',done);
  setTimeout(()=>el.classList.add('pm-done'),1800);
  for(const c of el.querySelectorAll('[data-count]'))countUp(c);
};
if('IntersectionObserver' in window){
  const io=new IntersectionObserver(entries=>{
    for(const e of entries){if(e.isIntersecting){io.unobserve(e.target);show(e.target)}}
  },{rootMargin:'0px 0px -8% 0px',threshold:.08});
  targets.forEach(el=>io.observe(el));
  /* Tastatur: fokussierte Inhalte sofort zeigen */
  document.addEventListener('focusin',e=>{const t=e.target.closest?.('.pm-hide');if(t)show(t)});
}else targets.forEach(show);

/* Zahlen zählen hoch */
function countUp(el){
  const to=Number(el.dataset.count);if(!Number.isFinite(to)||el.dataset.counted)return;
  el.dataset.counted='1';
  const start=performance.now(),dur=1300+to*60;
  const step=t=>{
    const k=clamp((t-start)/dur,0,1),e=1-Math.pow(2,-10*k);
    el.textContent=String(Math.round(to*(k===1?1:e)));
    if(k<1)requestAnimationFrame(step);
  };
  el.textContent='0';requestAnimationFrame(step);
}
for(const c of document.querySelectorAll('.pm-stats [data-count]')){
  if(!c.closest('.pm-hide'))countUp(c);
}

if(!finePointer.matches)return;

/* Hero: Licht folgt der Maus, Foto bewegt sich leicht mit */
const hero=document.querySelector('.launch-hero');
if(hero){
  const pic=hero.querySelector('.launch-picture img');
  let raf=0,last=null;
  hero.addEventListener('pointermove',e=>{
    last=e;if(raf)return;
    raf=requestAnimationFrame(()=>{
      raf=0;const r=hero.getBoundingClientRect();
      const x=(last.clientX-r.left)/r.width,y=(last.clientY-r.top)/r.height;
      hero.style.setProperty('--pm-hx',(x*100).toFixed(1)+'%');
      hero.style.setProperty('--pm-hy',(y*100).toFixed(1)+'%');
      if(pic){pic.style.setProperty('--pm-px',((x-.5)*-14).toFixed(1)+'px');pic.style.setProperty('--pm-py',((y-.5)*-10).toFixed(1)+'px')}
    });
  });
  hero.addEventListener('pointerleave',()=>{if(pic){pic.style.setProperty('--pm-px','0px');pic.style.setProperty('--pm-py','0px')}});
}

/* Karten: Lichtkegel und leichte 3D-Neigung */
const cards=document.querySelectorAll('.launch-path,.personal-card,.cards article,.printer-card,.machine-photos figure,.story-panel,.page-cta,.launch-next');
for(const card of cards){
  card.classList.add('pm-glow');
  const tilt=!card.matches('.story-panel,.page-cta,.launch-next');
  if(tilt)card.classList.add('pm-tilt');
  let raf=0,last=null;
  card.addEventListener('pointermove',e=>{
    last=e;if(raf)return;
    raf=requestAnimationFrame(()=>{
      raf=0;const r=card.getBoundingClientRect();
      const x=(last.clientX-r.left)/r.width,y=(last.clientY-r.top)/r.height;
      card.style.setProperty('--pm-x',(x*100).toFixed(1)+'%');
      card.style.setProperty('--pm-y',(y*100).toFixed(1)+'%');
      if(tilt){card.style.setProperty('--pm-ry',((x-.5)*5).toFixed(2)+'deg');card.style.setProperty('--pm-rx',((.5-y)*4).toFixed(2)+'deg')}
    });
  });
  card.addEventListener('pointerleave',()=>{card.style.setProperty('--pm-rx','0deg');card.style.setProperty('--pm-ry','0deg')});
}

/* Wichtige Knöpfe ziehen leicht zur Maus */
for(const b of document.querySelectorAll('.launch-actions .button,.pm-cta-actions .button,.page-cta .button,.company-nav .button,.contact form .button.primary')){
  b.classList.add('pm-magnetic');
  b.addEventListener('pointermove',e=>{
    const r=b.getBoundingClientRect();
    b.style.setProperty('--pm-tx',((e.clientX-r.left-r.width/2)*.22).toFixed(1)+'px');
    b.style.setProperty('--pm-ty',((e.clientY-r.top-r.height/2)*.32).toFixed(1)+'px');
    b.classList.add('pm-pull');
  });
  b.addEventListener('pointerleave',()=>b.classList.remove('pm-pull'));
}
})();
