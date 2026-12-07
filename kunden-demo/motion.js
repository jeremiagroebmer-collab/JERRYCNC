/* Rohling Kundenseite: Bewegung, ruhig und überall gleich.
   1. Einstieg: einmal pro Sitzung öffnet sich ein Vorhang mit dem Logo.
   2. Seitenwechsel: ein Vorhang fährt hoch und wieder weg.
   3. Überschriften: Wort für Wort, von unten nach oben.
   4. Inhalte: erscheinen beim Scrollen, immer auf dieselbe Art.
   Bei "Bewegung reduzieren" macht dieses Skript nichts. */
(function(){
'use strict';
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
const de=document.documentElement,mk=(c,t)=>{const e=document.createElement(t||'div');e.className=c;return e};
let S=null;try{S=window.sessionStorage}catch(e){}
const get=k=>{try{return S&&S.getItem(k)}catch(e){return null}},set=(k,v)=>{try{S&&S.setItem(k,v)}catch(e){}},del=k=>{try{S&&S.removeItem(k)}catch(e){}};
let mode=null;
if(!get('rohling-intro')){mode='intro';set('rohling-intro','1')}else if(get('rohling-wipe')){mode='wipe';del('rohling-wipe')}
if(mode)de.classList.add('rh-cover');
const cube=()=>{const i=mk('rh-cube','img');i.src='logo.svg';i.alt='';i.width=76;i.height=76;return i};
let ov=null,cleared=!mode;const waiting=[];
const release=()=>{if(cleared)return;cleared=true;de.classList.remove('rh-cover');waiting.splice(0).forEach(f=>f())};
const whenClear=f=>cleared?f():waiting.push(f);
const drop=()=>{if(ov){ov.remove();ov=null}release()};
function intro(){
 ov=mk('rh-overlay rh-intro');ov.setAttribute('aria-hidden','true');
 const c=mk('rh-center');c.append(cube(),mk('rh-word'),mk('rh-bar'));ov.append(mk('rh-half rh-top'),mk('rh-half rh-bot'),c);document.body.append(ov);
 let done=false;const open=()=>{if(done)return;done=true;ov.classList.add('rh-open');release();setTimeout(drop,1100)};
 const t=setTimeout(open,2100);ov.addEventListener('pointerdown',()=>{clearTimeout(t);open()});addEventListener('keydown',()=>{clearTimeout(t);open()},{once:true});
}
function arrive(){
 ov=mk('rh-overlay rh-wipe rh-covered');ov.setAttribute('aria-hidden','true');const c=mk('rh-center');c.append(cube());ov.append(mk('rh-sheet'),c);document.body.append(ov);
 release();requestAnimationFrame(()=>requestAnimationFrame(()=>{ov.classList.add('rh-open');setTimeout(drop,900)}));
}
function leave(url){
 if(ov)return;ov=mk('rh-overlay rh-wipe');ov.setAttribute('aria-hidden','true');const c=mk('rh-center');c.append(cube());ov.append(mk('rh-sheet'),c);document.body.append(ov);
 void ov.offsetWidth;ov.classList.add('rh-close');set('rohling-wipe','1');setTimeout(()=>{location.href=url},620);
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
 if(mode==='intro')intro();else if(mode==='wipe')arrive();
 words(document.querySelector('h1'));whenClear(reveal);links();
 setTimeout(()=>{if(de.classList.contains('rh-cover'))drop()},4500);
}
addEventListener('pageshow',e=>{if(e.persisted)drop()});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
