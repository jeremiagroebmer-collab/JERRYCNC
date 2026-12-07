/* Rohling Kundenseite: Bewegung, ruhig und überall gleich.
   1. Jeder Seitenwechsel und jedes Öffnen: Logo blendet kurz ein und wieder aus.
   3. Überschriften: Wort für Wort, von unten nach oben.
   4. Inhalte: erscheinen beim Scrollen, immer auf dieselbe Art.
   Bei "Bewegung reduzieren" macht dieses Skript nichts. */
(function(){
'use strict';
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
const de=document.documentElement,mk=(c,t)=>{const e=document.createElement(t||'div');e.className=c;return e};
const mode='arrive';
de.classList.add('rh-cover','rh-light');
let ov=null,cleared=false;const waiting=[];
const release=()=>{if(cleared)return;cleared=true;de.classList.remove('rh-cover','rh-light');waiting.splice(0).forEach(f=>f())};
const whenClear=f=>cleared?f():waiting.push(f);
const drop=()=>{if(ov){ov.remove();ov=null}release()};
const NS='http://www.w3.org/2000/svg',FACES=[['32,4 56.2,18 44.1,25 32,18 19.9,25 7.8,18','#4fb8a8'],['7.8,18 19.9,25 19.9,39 32,46 32,60 7.8,46','#126b62'],['56.2,18 44.1,25 44.1,39 32,46 32,60 56.2,46','#0b4d47'],['19.9,25 32,18 32,32 19.9,39','#0a4540'],['44.1,25 32,18 32,32 44.1,39','#0e5a53'],['32,46 19.9,39 32,32 44.1,39','#8fdccf']];
const cube=()=>{const s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 64 64');s.setAttribute('class','rh-cube');
 FACES.forEach((f,i)=>{const p=document.createElementNS(NS,'polygon');p.setAttribute('points',f[0]);p.setAttribute('fill',f[1]);p.setAttribute('class','rh-f');p.style.setProperty('--i',i);s.append(p)});return s};
const veil=c=>{const o=mk('rh-overlay rh-fade '+c);o.setAttribute('aria-hidden','true');o.append(cube());document.body.append(o);return o};
function arrive(){
 ov=veil('rh-covered');release();
 setTimeout(()=>{if(ov){ov.classList.add('rh-open');setTimeout(drop,600)}},1000);
}
function leave(url){
 if(ov)return;ov=veil('');void ov.offsetWidth;ov.classList.add('rh-close');setTimeout(()=>{location.href=url},560);
}
// Überschriften: jedes Wort steigt aus einer Maske auf
function words(h){
 if(!h||h.dataset.split)return;h.dataset.split='1';let n=0;
 {const c=h.cloneNode(true);c.querySelectorAll('br').forEach(b=>b.replaceWith(' '));h.setAttribute('aria-label',c.textContent.replace(/\s+/g,' ').trim())}
 const walk=node=>{for(const k of Array.from(node.childNodes)){
  if(k.nodeType===3){const f=document.createDocumentFragment();for(const part of k.textContent.split(/(\s+)/)){if(!part)continue;if(/^\s+$/.test(part)){f.append(' ');continue}
   const m=mk('rh-wm','span'),w=mk('rh-wi','span');m.setAttribute('aria-hidden','true');w.textContent=part;w.style.setProperty('--i',n++);m.append(w);f.append(m)}k.replaceWith(f)}
  else if(k.nodeType===1&&k.tagName!=='BR')walk(k)}};
 walk(h);h.classList.add('rh-split');
}
// Inhalte erscheinen beim Scrollen: eine einzige Art, gestaffelt innerhalb einer Gruppe
const SEL='.cards article,.machine-photos figure,.story-panel,.faq details,.info-panel>div,.section-head,.page-cta,.contact form,.inbox-disclosure';
function reveal(){
 if(!('IntersectionObserver' in window))return;
 const els=Array.from(document.querySelectorAll(SEL)).filter(e=>!e.closest('#test-eingang'));
 const seen=new Map();els.forEach(e=>{const p=e.parentElement,i=seen.get(p)||0;seen.set(p,i+1);e.style.setProperty('--d',Math.min(i,4)*110+'ms');e.classList.add('rh-rv')});
 const show=e=>{e.classList.add('rh-in');setTimeout(()=>{e.classList.remove('rh-rv','rh-in');e.style.removeProperty('--d')},1700)};
 const io=new IntersectionObserver(es=>{for(const x of es)if(x.isIntersecting){io.unobserve(x.target);show(x.target)}},{threshold:.12,rootMargin:'0px 0px -6% 0px'});
 els.forEach(e=>io.observe(e));
 setTimeout(()=>{els.forEach(e=>{if(e.classList.contains('rh-rv')&&!e.classList.contains('rh-in'))show(e)})},7000);
}
function links(){
 document.addEventListener('click',e=>{if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;const a=e.target.closest&&e.target.closest('a[href]');
  if(!a||a.target&&a.target!=='_self'||a.hasAttribute('download'))return;let u;try{u=new URL(a.href,location.href)}catch(x){return}
  if(u.origin!==location.origin||!/^https?:$/.test(u.protocol))return;if(u.pathname===location.pathname&&u.search===location.search)return;
  e.preventDefault();leave(u.href)});
}
function start(){
 arrive();
 words(document.querySelector('h1'));whenClear(reveal);links();
 setTimeout(()=>{if(de.classList.contains('rh-cover'))drop()},4500);
}
addEventListener('pageshow',e=>{if(e.persisted)drop()});
setTimeout(()=>{if(de.classList.contains('rh-cover'))drop()},3000);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
