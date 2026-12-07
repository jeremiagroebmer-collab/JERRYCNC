/* Der Rohling-Würfel baut sich im Kopf der Seite auf, ohne die Navigation aufzuhalten. */
(function(){
'use strict';
const preference=matchMedia('(prefers-reduced-motion: reduce)');
if(preference.matches)return;
const root=document.documentElement;
const nativeState=e=>{
  root.classList.toggle('rh-native',Boolean(e.viewTransition));
  e.viewTransition?.ready.catch(()=>root.classList.remove('rh-native'));
};
window.addEventListener('pagereveal',nativeState);
window.addEventListener('pagehide',()=>root.classList.remove('rh-return'));
window.addEventListener('pageshow',e=>{
  if(!e.persisted || preference.matches)return;
  root.classList.add('rh-return');
  buildLogo();
});
const NS='http://www.w3.org/2000/svg';
const FACES=[['32,4 56.2,18 44.1,25 32,18 19.9,25 7.8,18','#4fb8a8'],['7.8,18 19.9,25 19.9,39 32,46 32,60 7.8,46','#126b62'],['56.2,18 44.1,25 44.1,39 32,46 32,60 56.2,46','#0b4d47'],['19.9,25 32,18 32,32 19.9,39','#0a4540'],['44.1,25 32,18 32,32 44.1,39','#0e5a53'],['32,46 19.9,39 32,32 44.1,39','#8fdccf']];
function buildLogo(){
  const logo=document.querySelector('.brand img.mark');
  if(!logo || document.hidden || logo.classList.contains('rh-building'))return;
  const cube=document.createElementNS(NS,'svg');
  cube.setAttribute('viewBox','0 0 64 64');
  cube.setAttribute('class','mark rh-cube');
  cube.setAttribute('aria-hidden','true');
  cube.setAttribute('focusable','false');
  FACES.forEach(([points,fill])=>{
    const p=document.createElementNS(NS,'polygon');
    p.setAttribute('points',points);
    p.setAttribute('fill',fill);
    cube.append(p);
  });
  let timer;
  const restore=()=>{
    clearTimeout(timer);
    cube.remove();
    logo.classList.remove('rh-building');
    preference.removeEventListener?.('change',restore);
    window.removeEventListener('pagehide',restore);
  };
  logo.after(cube);
  logo.classList.add('rh-building');
  cube.addEventListener('animationend',e=>{if(e.target===cube.lastElementChild)restore()});
  preference.addEventListener?.('change',restore,{once:true});
  window.addEventListener('pagehide',restore,{once:true});
  timer=setTimeout(restore,650);
}
buildLogo();

if(!('IntersectionObserver' in window))return;
const els=document.querySelectorAll('.cards article,.machine-photos figure,.story-panel,.faq details,.info-panel>div');
const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
    if(!entry.isIntersecting)continue;
    observer.unobserve(entry.target);
    if(!entry.target.matches(':focus-within')&&!entry.target.closest(':target')){
      entry.target.classList.add('rh-arrived');
      entry.target.addEventListener('animationend',()=>entry.target.classList.remove('rh-arrived'),{once:true});
    }
  }
},{rootMargin:'0px 0px -24px'});
// Inhalte im ersten Bildschirm und Ankerziele bleiben sofort sichtbar.
for(const el of els){
  if(el.getBoundingClientRect().top>=window.innerHeight)observer.observe(el);
}
})();
