/* Gleicher Rohling-Übergang auf jeder Kundenseite. Die Seite bleibt bedienbar. */
(function(){
'use strict';
const preference=matchMedia('(prefers-reduced-motion: reduce)');
if(preference.matches)return;
const stage=document.querySelector('.rh-stage');
if(!stage)return;
const folder=new URL('./',location.href);
const release='sol1';
const pages=new Set(['','index.html','leistungen.html','maschinen.html','ueber-uns.html','anfrage.html','status.html','datenschutz.html','teil.html','konto.html']);
const canonical=url=>url.pathname.endsWith('/index.html')?url.pathname.slice(0,-10):url.pathname;
const paramsWithoutRelease=url=>{
  const params=new URLSearchParams(url.search);params.delete('auftritt');params.sort();return params.toString();
};
let pending=null,leaveTimer,resetTimer,revealFrame;
const arm=()=>{
  cancelAnimationFrame(revealFrame);
  stage.classList.remove('rh-enter','rh-leave');
  stage.classList.add('rh-ready');
  revealFrame=requestAnimationFrame(()=>{
    revealFrame=requestAnimationFrame(()=>{
      if(!preference.matches)stage.classList.replace('rh-ready','rh-enter');
    });
  });
};
const reset=()=>{
  clearTimeout(leaveTimer);clearTimeout(resetTimer);
  pending=null;stage.classList.remove('rh-leave');
};
window.addEventListener('pagehide',()=>{cancelAnimationFrame(revealFrame);reset()});
window.addEventListener('pageshow',e=>{
  if(!e.persisted||preference.matches)return;
  reset();
  arm();
});
arm();
preference.addEventListener?.('change',()=>{
  const next=pending;
  cancelAnimationFrame(revealFrame);
  stage.classList.remove('rh-ready','rh-enter');
  reset();
  if(next)location.assign(next);
});
document.addEventListener('click',e=>{
  if(preference.matches||e.defaultPrevented||e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const a=e.target.closest?.('a[href]');
  if(!a||a.hasAttribute('download')||a.hasAttribute('ping')||(a.target&&a.target.toLowerCase()!=='_self'))return;
  const url=new URL(a.href,location.href);
  if(url.origin!==location.origin||!url.pathname.startsWith(folder.pathname)||!pages.has(url.pathname.slice(folder.pathname.length)))return;
  const here=new URL(location.href);
  if(canonical(url)===canonical(here)&&paramsWithoutRelease(url)===paramsWithoutRelease(here)){
    // Anker oder aktuelles Menü: nativ, und keinen alten Klick nachträglich ausführen.
    reset();
    return;
  }
  // GitHub Pages kann altes HTML noch mehrere Minuten aus dem Cache ausliefern.
  url.searchParams.set('auftritt',release);
  e.preventDefault();
  if(pending){pending=url.href;return}
  clearTimeout(resetTimer);
  pending=url.href;
  cancelAnimationFrame(revealFrame);
  stage.classList.remove('rh-ready','rh-enter');
  stage.classList.add('rh-leave');
  leaveTimer=setTimeout(()=>{
    const next=pending;pending=null;
    location.assign(next);
    // Bei langsamem Laden bleibt die bestehende Seite nutzbar und sichtbar.
    resetTimer=setTimeout(reset,850);
  },165);
});

// Kurzes, einmaliges Hochgleiten. Nichts ist vor dem ersten Schnittpunkt unsichtbar.
if(!('IntersectionObserver' in window))return;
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
for(const el of document.querySelectorAll('.cards article,.machine-photos figure,.printer-card,.story-panel,.page-cta,.advice-steps li')){
  if(el.getBoundingClientRect().top>=window.innerHeight)observer.observe(el);
}
})();
