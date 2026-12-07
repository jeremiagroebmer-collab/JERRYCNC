/* Rohling Kundenseite: große Bewegung. Einstiegsvorhang, Vorhang beim Seitenwechsel, fallende Buchstaben,
   Neigung der Karten, magnetische Buttons, Mauszeiger-Ring. Ohne Bibliothek. Bei "Bewegung reduzieren" passiert nichts. */
(function(){
'use strict';
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
const de=document.documentElement,mk=(c,t)=>{const e=document.createElement(t||'div');e.className=c;return e};
let S=null;try{S=window.sessionStorage}catch(e){}
const get=k=>{try{return S&&S.getItem(k)}catch(e){return null}},set=(k,v)=>{try{S&&S.setItem(k,v)}catch(e){}},del=k=>{try{S&&S.removeItem(k)}catch(e){}};
let mode=null;
if(!get('rohling-intro')){mode='intro';set('rohling-intro','1')}else if(get('rohling-wipe')){mode='wipe';del('rohling-wipe')}
if(mode)de.classList.add('rh-cover');
const cube=()=>{const i=mk('rh-cube','img');i.src='logo.svg';i.alt='';i.width=84;i.height=84;return i};
const cols=n=>{const f=document.createDocumentFragment();for(let i=0;i<n;i++){const c=mk('rh-col');c.style.setProperty('--i',i);c.style.setProperty('--n',n);f.append(c)}return f};
let ov=null;
const drop=()=>{if(ov){ov.remove();ov=null}de.classList.remove('rh-cover')};
function intro(){
 ov=mk('rh-overlay rh-intro');ov.setAttribute('aria-hidden','true');
 const c=mk('rh-center');c.append(cube(),mk('rh-word'),mk('rh-bar'));ov.append(mk('rh-half rh-top'),mk('rh-half rh-bot'),c);document.body.append(ov);
 let done=false;const open=()=>{if(done)return;done=true;ov.classList.add('rh-open');de.classList.remove('rh-cover');setTimeout(drop,1100)};
 const t=setTimeout(open,2300);ov.addEventListener('pointerdown',()=>{clearTimeout(t);open()});addEventListener('keydown',()=>{clearTimeout(t);open()},{once:true});
}
function arrive(){
 ov=mk('rh-overlay rh-wipe rh-covered');ov.setAttribute('aria-hidden','true');ov.append(cols(6));document.body.append(ov);
 de.classList.remove('rh-cover');requestAnimationFrame(()=>requestAnimationFrame(()=>{ov.classList.add('rh-open');setTimeout(drop,1000)}));
}
function leave(url){
 if(ov)return;ov=mk('rh-overlay rh-wipe');ov.setAttribute('aria-hidden','true');ov.append(cols(6));const c=mk('rh-center');c.append(cube());ov.append(c);document.body.append(ov);
 void ov.offsetWidth;ov.classList.add('rh-close');set('rohling-wipe','1');setTimeout(()=>{location.href=url},780);
}
// Buchstaben der großen Überschrift einzeln fallen lassen
function split(h){
 if(!h||h.dataset.split)return;h.dataset.split='1';{const c=h.cloneNode(true);c.querySelectorAll('br').forEach(b=>b.replaceWith(' '));h.setAttribute('aria-label',c.textContent.replace(/\s+/g,' ').trim())}let n=0;
 const walk=node=>{for(const k of Array.from(node.childNodes)){
  if(k.nodeType===3){const f=document.createDocumentFragment();for(const part of k.textContent.split(/(\s+)/)){if(!part)continue;if(/^\s+$/.test(part)){f.append(' ');continue}
   const w=mk('rh-w','span');w.setAttribute('aria-hidden','true');for(const ch of part){const s=mk('rh-c','span');s.textContent=ch;s.style.setProperty('--i',n++);w.append(s)}f.append(w)}k.replaceWith(f)}
  else if(k.nodeType===1&&k.tagName!=='BR')walk(k)}};
 walk(h);h.classList.add('rh-split');
}
function mouse(){
 if(!matchMedia('(hover:hover) and (pointer:fine)').matches)return;
 // Karten neigen sich zur Maus
 const tilt=(el,deg,lift)=>{el.addEventListener('pointermove',e=>{const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;el.style.transition='transform .1s linear,box-shadow .25s';el.style.transform='perspective(900px) rotateX('+(-y*deg).toFixed(2)+'deg) rotateY('+(x*deg).toFixed(2)+'deg) translateY('+lift+'px)'});
  el.addEventListener('pointerleave',()=>{el.style.transition='transform .6s cubic-bezier(.34,1.56,.64,1),box-shadow .25s';el.style.transform='';setTimeout(()=>{el.style.transition=''},650)})};
 document.querySelectorAll('.cards article,.machine-photos figure,.story-panel').forEach(e=>tilt(e,10,-8));
 document.querySelectorAll('.home-hero .hero-photo').forEach(e=>tilt(e,6,0));
 // Buttons ziehen sich zur Maus
 document.querySelectorAll('.button').forEach(b=>{b.addEventListener('pointermove',e=>{const r=b.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)*.28,y=(e.clientY-r.top-r.height/2)*.4;b.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) scale(1.05)'});
  b.addEventListener('pointerleave',()=>{b.style.transform=''})});
 // Ring folgt der Maus, wächst über Links; Klick wirft eine Welle
 const ring=mk('rh-ring'),dot=mk('rh-dot');ring.setAttribute('aria-hidden','true');dot.setAttribute('aria-hidden','true');document.body.append(ring,dot);
 let tx=-100,ty=-100,rx=-100,ry=-100,on=false;
 addEventListener('pointermove',e=>{tx=e.clientX;ty=e.clientY;if(!on){on=true;rx=tx;ry=ty;ring.classList.add('rh-on');dot.classList.add('rh-on')}dot.style.transform='translate('+tx+'px,'+ty+'px)'},{passive:true});
 document.addEventListener('pointerover',e=>{ring.classList.toggle('rh-hot',!!(e.target.closest&&e.target.closest('a,button,summary,label,.cards article,input,select,textarea')))});
 document.addEventListener('pointerleave',()=>{on=false;ring.classList.remove('rh-on');dot.classList.remove('rh-on')});
 addEventListener('pointerdown',e=>{const w=mk('rh-wave');w.setAttribute('aria-hidden','true');w.style.left=e.clientX+'px';w.style.top=e.clientY+'px';document.body.append(w);setTimeout(()=>w.remove(),700)},{passive:true});
 (function loop(){rx+=(tx-rx)*.16;ry+=(ty-ry)*.16;ring.style.transform='translate('+rx.toFixed(1)+'px,'+ry.toFixed(1)+'px)';requestAnimationFrame(loop)})();
}
function links(){
 document.addEventListener('click',e=>{if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;const a=e.target.closest&&e.target.closest('a[href]');
  if(!a||a.target&&a.target!=='_self'||a.hasAttribute('download'))return;let u;try{u=new URL(a.href,location.href)}catch(x){return}
  if(u.origin!==location.origin||!/^https?:$/.test(u.protocol))return;if(u.pathname===location.pathname&&u.search===location.search)return;
  e.preventDefault();leave(u.href)});
}
function start(){
 if(mode==='intro')intro();else if(mode==='wipe')arrive();
 split(document.querySelector('.home-hero h1'));mouse();links();
 setTimeout(()=>{if(de.classList.contains('rh-cover'))drop()},4500);
}
addEventListener('pageshow',e=>{if(e.persisted)drop()});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
