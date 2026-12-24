/* Rohling Teile-Baukasten: Standardteile selbst einstellen, Vorschau zeichnen, Preis schätzen.
   Oben das Modell (reine Funktionen, mit Node testbar), unten die Oberfläche der Seite baukasten.html.
   Preise kommen aus sofortpreis.js (CncPreis.estimate) und sind Richtwerte, keine Angebote. */
(function(root){
'use strict';
const T=(s,v)=>root.RohLang?root.RohLang.t(s,v):String(s).replace(/\{(\w+)\}/g,(m,k)=>v&&k in v?v[k]:m);
const PI=Math.PI;
const COLORS=[['schwarz','Schwarz','#1f2321'],['weiss','Weiß','#f3f2ec'],['grau','Grau','#8b8f8c'],['rot','Rot','#c4302b'],['blau','Blau','#2059a8'],['gruen','Grün','#2f7a4a'],['gelb','Gelb','#f0c02f'],['orange','Orange','#e2752b']];
const HOLES={keine:0,m3:3.4,m4:4.5,m5:5.5,m6:6.6,m8:9,m10:11};
const MULTI=0.15; // Aufschlag für zwei Farben (Farbwechsel, längere Druckzeit)
const MAXQ=500;
// Jede Vorlage: Felder, Grenzen, Maße (mm) und Volumen (mm³). Volumen sind bewusst einfache Näherungen.
const TEMPLATES={
 anhaenger:{title:'Namens-Schlüsselanhänger',icon:'tag',text:true,colors:2,materials:['PLA','PETG'],
  fields:{text:{max:14,def:'Anna'},size:{options:{s:45,m:60,l:75},def:'m'}},
  dims(p){const w=TEMPLATES.anhaenger.fields.size.options[p.size],h=Math.round(w*0.36);return {w,h,t:3,relief:1.2}},
  volume(d,p){const plate=(d.w-d.h)*d.h+PI*(d.h/2)**2,hole=PI*2.6**2;return (plate-hole)*d.t+textArea(p.text,d.h*0.5,d.w-d.h)*d.relief},
  size(d){return [d.w,d.h,d.t+d.relief]},
  label(p,d){return T('Namens-Schlüsselanhänger „{text}“, {w} × {h} mm',{text:p.text,w:fmt(d.w),h:fmt(d.h)})}},
 schild:{title:'Schild mit Text',icon:'sign',text:true,colors:2,materials:['PLA','PETG','ASA'],
  fields:{text:{max:24,def:'Werkstatt'},text2:{max:30,def:'',optional:true},width:{options:{s:100,m:150,l:200,xl:250},def:'m'},mount:{options:{kleben:0,schrauben:2},def:'kleben'}},
  dims(p){const w=TEMPLATES.schild.fields.width.options[p.width],h=Math.round(w*(p.text2?0.42:0.32));return {w,h,t:4,relief:1.5}},
  volume(d,p){const holes=TEMPLATES.schild.fields.mount.options[p.mount]*PI*2.2**2;const lines=p.text2?[p.text,p.text2]:[p.text];const lineH=d.h*(p.text2?0.3:0.46);return (d.w*d.h-holes)*d.t+lines.reduce((s,l)=>s+textArea(l,lineH,d.w*0.88),0)*d.relief},
  size(d){return [d.w,d.h,d.t+d.relief]},
  label(p,d){return T('Schild „{text}“, {w} × {h} mm',{text:p.text2?p.text+' / '+p.text2:p.text,w:fmt(d.w),h:fmt(d.h)})}},
 huelse:{title:'Distanzhülse',icon:'ring',text:false,colors:1,materials:['PETG','PLA','ASA'],
  fields:{outer:{min:6,max:40,def:12},hole:{options:HOLES,def:'m5'},length:{min:2,max:150,def:20}},
  dims(p){return {D:p.outer,d:HOLES[p.hole],L:p.length}},
  check(d){return d.D-d.d<2.4?T('Die Wand ist zu dünn. Der Außendurchmesser muss mindestens {min} mm sein.',{min:fmt(d.d+2.4)}):''},
  volume(d){return PI/4*(d.D**2-d.d**2)*d.L},
  size(d){return [d.D,d.D,d.L]},
  label(p,d){return T('Distanzhülse Ø {D} mm, Bohrung {hole}, Länge {L} mm',{D:fmt(d.D),hole:holeName(p.hole),L:fmt(d.L)})}},
 fuss:{title:'Gerätefuß',icon:'foot',text:false,colors:1,materials:['TPU','PETG','PLA'],
  fields:{outer:{min:15,max:80,def:30},height:{min:5,max:80,def:15},hole:{options:HOLES,def:'m5'}},
  dims(p){return {D:p.outer,H:p.height,d:HOLES[p.hole]}},
  check(d){return d.d&&d.D-d.d<6?T('Die Bohrung ist für diesen Durchmesser zu groß.'):''},
  volume(d){return PI/4*(d.D**2-d.d**2)*d.H},
  size(d){return [d.D,d.D,d.H]},
  label(p,d){return T('Gerätefuß Ø {D} mm, Höhe {H} mm, Bohrung {hole}',{D:fmt(d.D),H:fmt(d.H),hole:holeName(p.hole)})}}
};
function fmt(n){return String(Math.round(n*10)/10).replace('.',',')}
function holeName(k){return k==='keine'?T('ohne'):k.toUpperCase()}
// Fläche erhabener Schrift: Zeichenzahl × Zeichenbreite × Schrifthöhe × Füllgrad, höchstens die verfügbare Breite.
function textArea(s,capH,maxW){const n=[...String(s||'').trim()].length;if(!n)return 0;const w=Math.min(maxW,n*capH*0.62);return w*capH*0.42}
function clean(s,max){return [...String(s==null?'':s).replace(/[\u0000-\u001f<>]/g,'').replace(/\s+/g,' ')].slice(0,max).join('').trim()}
// Eingaben prüfen und auf erlaubte Werte begrenzen. Gibt {key,p,errors} zurück.
function normalize(key,raw){
 const tpl=TEMPLATES[key];if(!tpl)throw Error('Unbekannte Vorlage.');
 const r=raw||{},p={},errors=[];
 for(const [name,f] of Object.entries(tpl.fields)){
  if(f.options){p[name]=Object.hasOwn(f.options,r[name])?r[name]:f.def;continue}
  if('max' in f&&!('min' in f)){p[name]=clean(r[name]===undefined?f.def:r[name],f.max);if(!f.optional&&!p[name])errors.push(T('Bitte einen Text eingeben.'));continue}
  const n=Number(String(r[name]===undefined?f.def:r[name]).replace(',','.'));
  if(!Number.isFinite(n)){p[name]=f.def;errors.push(T('Bitte eine Zahl eingeben.'));continue}
  const v=Math.round(n*10)/10;p[name]=Math.min(f.max,Math.max(f.min,v));
  if(v<f.min||v>f.max)errors.push(T('Erlaubt sind {min} bis {max} mm.',{min:f.min,max:f.max}));
 }
 const ci=c=>COLORS.some(x=>x[0]===c)?c:null;
 p.color=ci(r.color)||'schwarz';p.color2=tpl.colors>1?(ci(r.color2)||'weiss'):null;
 p.material=tpl.materials.includes(r.material)?r.material:tpl.materials[0];
 const q=Math.round(Number(r.qty));p.qty=Number.isFinite(q)?Math.min(MAXQ,Math.max(1,q)):1;
 if(Number(r.qty)>MAXQ)errors.push(T('Für mehr als {n} Stück bitte direkt anfragen.',{n:MAXQ}));
 return {key,p,errors};
}
// Ganze Berechnung: Maße, Volumen, Preis (über CncPreis), Text für die Anfrage.
function quote(key,raw,preis){
 const {p,errors}=normalize(key,raw),tpl=TEMPLATES[key],d=tpl.dims(p);
 const warn=tpl.check?tpl.check(d):'';if(warn)errors.push(warn);
 const P=preis||root.CncPreis;if(!P)throw Error('Die Preisschätzung ist gerade nicht verfügbar.');
 const volumeMm3=tpl.volume(d,p),e=P.estimate({volumeMm3,size:tpl.size(d)},p.qty,p.material);
 const multi=tpl.colors>1&&p.color2&&p.color2!==p.color;
 const k=multi?1+MULTI:1,min=Math.round(e.min*k),max=Math.max(Math.round(e.max*k),min+1);
 const cname=c=>T(COLORS.find(x=>x[0]===c)[1]);
 const colors=multi?T('{a} mit Schrift in {b}',{a:cname(p.color),b:cname(p.color2)}):cname(p.color);
 const title=clean(tpl.label(p,d),120);
 const info=[T('Aus dem Teile-Baukasten:'),title,T('Material: {m}, Farbe: {c}',{m:p.material,c:colors}),T('Stückzahl: {q}',{q:p.qty}),T('Geschätztes Material: ca. {g} g je Teil',{g:e.grams}),T('Richtpreis laut Baukasten: {min} bis {max} € netto, unverbindlich.',{min,max})].join('\n');
 return {key,p,dims:d,size:tpl.size(d).map(x=>Math.round(x*10)/10),grams:e.grams,hours:e.hours,min,max,multi,errors,title,info,warnings:e.warnings};
}
// Link zur Anfrage-Seite mit allen Angaben vorausgefüllt.
function requestUrl(q){
 const u=new URLSearchParams({leistung:'print',art:q.p.qty>1?'kleinserie':'einzelteil',baukasten:q.title,menge:String(q.p.qty),material:q.p.material,info:q.info});
 return 'anfrage.html?'+u.toString();
}
const api={TEMPLATES,COLORS,HOLES,MULTI,MAXQ,normalize,quote,requestUrl,textArea,clean};
if(typeof module!=='undefined')module.exports=api;
root.CncBaukasten=api;

// ---------- Oberfläche ----------
if(typeof document==='undefined')return;
const NS='http://www.w3.org/2000/svg';
const $=id=>document.getElementById(id);
const el=(tag,attrs,text)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{}))if(v!==null&&v!==undefined&&v!==false)e.setAttribute(k,v===true?'':v);if(text!==undefined)e.textContent=text;return e};
const sv=(tag,attrs,text)=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs||{}))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e};
const hex=c=>(COLORS.find(x=>x[0]===c)||COLORS[0])[2];
const LABELS={text:'Text',text2:'Zweite Zeile (freiwillig)',size:'Größe',width:'Breite',mount:'Befestigung',outer:'Außendurchmesser (mm)',hole:'Bohrung für Schraube',length:'Länge (mm)',height:'Höhe (mm)'};
const OPTION_LABELS={s:'Klein',m:'Mittel',l:'Groß',xl:'Sehr groß',kleben:'Klebestreifen',schrauben:'Zwei Schraublöcher',keine:'ohne Bohrung'};
let current='anhaenger';const state={};
function optionText(name,k,v){if(name==='hole')return k==='keine'?T('ohne Bohrung'):k.toUpperCase()+' ('+fmt(v)+' mm)';const base=T(OPTION_LABELS[k]||k);return name==='size'||name==='width'?base+' · '+v+' mm':base}
function buildFields(){
 const tpl=TEMPLATES[current],box=$('bk-fields');box.replaceChildren();const s=state[current]||(state[current]={});
 for(const [name,f] of Object.entries(tpl.fields)){
  const lab=el('label',{class:f.max&&!f.min&&!f.options?'bk-wide':null});lab.append(el('span',{},T(LABELS[name])));
  let input;
  if(f.options){input=el('select',{id:'bk-'+name});for(const [k,v] of Object.entries(f.options))input.append(el('option',{value:k},optionText(name,k,v)));input.value=s[name]??f.def}
  else if('min' in f){input=el('input',{id:'bk-'+name,type:'number',inputmode:'decimal',min:f.min,max:f.max,step:'0.5'});input.value=s[name]??f.def}
  else{input=el('input',{id:'bk-'+name,maxlength:f.max,autocomplete:'off'});input.value=s[name]??f.def;if(f.optional)input.placeholder=T('leer lassen für eine Zeile')}
  input.dataset.field=name;lab.append(input);box.append(lab);
 }
 const mat=el('label');mat.append(el('span',{},T('Material')));const ms=el('select',{id:'bk-material'});ms.dataset.field='material';
 const mhelp={PLA:'PLA: für innen, viele Farben',PETG:'PETG: robust, für Gebrauchsteile',ASA:'ASA: für draußen, UV-beständig',TPU:'TPU: weich und rutschfest'};
 for(const m of tpl.materials)ms.append(el('option',{value:m},T(mhelp[m])));ms.value=s.material||tpl.materials[0];mat.append(ms);box.append(mat);
 box.append(colorGroup('color',tpl.colors>1?T('Grundfarbe'):T('Farbe'),s.color||'schwarz'));
 if(tpl.colors>1)box.append(colorGroup('color2',T('Farbe der Schrift'),s.color2||'weiss'));
 const q=el('label');q.append(el('span',{},T('Stückzahl')));const qi=el('input',{id:'bk-qty',type:'number',inputmode:'numeric',min:1,max:MAXQ,step:1});qi.value=s.qty||1;qi.dataset.field='qty';q.append(qi);box.append(q);
 $('bk-rights').hidden=!tpl.text;
 update();
}
function colorGroup(name,legend,value){
 const fs=el('fieldset',{class:'bk-colors bk-wide'});fs.append(el('legend',{},legend));
 for(const [k,label,h] of COLORS){const id='bk-'+name+'-'+k,lab=el('label',{class:'bk-swatch',title:T(label)});const r=el('input',{type:'radio',name:'bk-'+name,id,value:k});r.dataset.field=name;if(k===value)r.checked=true;
  const dot=el('span',{class:'bk-dot bk-c-'+k,'aria-hidden':'true'});lab.append(r,dot,el('span',{class:'bk-sr'},T(label)));fs.append(lab)}
 return fs;
}
function read(){const s=state[current]||(state[current]={});for(const e of $('bk-fields').querySelectorAll('[data-field]')){if(e.type==='radio'){if(e.checked)s[e.dataset.field]=e.value}else s[e.dataset.field]=e.value}return s}
function draw(q){
 const svg=$('bk-svg');svg.replaceChildren();const d=q.dims,p=q.p,c1=hex(p.color),c2=p.color2?hex(p.color2):c1,line='currentColor';
 let W,H;const pad=14;
 let cap='';
 const fitText=(t,maxW,maxH)=>Math.max(4,Math.min(maxH,maxW/Math.max(1,[...t].length*0.6)));
 if(q.key==='anhaenger'||q.key==='schild'){
  W=d.w+pad*2;H=d.h+pad*2;const x=pad,y=pad;
  svg.append(sv('rect',{x,y,width:d.w,height:d.h,rx:q.key==='anhaenger'?d.h/2:4,fill:c1,stroke:'#0000002e','stroke-width':0.6}));
  if(q.key==='anhaenger')svg.append(sv('circle',{cx:x+d.h*0.42,cy:y+d.h/2,r:2.6,fill:'#ffffff',stroke:'#0000003d','stroke-width':0.5}));
  if(q.key==='schild'&&p.mount==='schrauben')for(const cx of [x+7,x+d.w-7])svg.append(sv('circle',{cx,cy:y+d.h/2,r:2.2,fill:'#ffffff',stroke:'#0000003d','stroke-width':0.5}));
  const lines=q.key==='schild'&&p.text2?[p.text,p.text2]:[p.text];
  const left=q.key==='anhaenger'?d.h*0.85:d.w*0.06,avail=d.w-left-(q.key==='anhaenger'?d.h*0.3:d.w*0.06);
  const lh=d.h/(lines.length+0.6);
  lines.forEach((t,i)=>{const fs=fitText(t,avail,lh*0.78);svg.append(sv('text',{x:x+left+avail/2,y:y+lh*(i+0.8)+fs*0.35,'text-anchor':'middle','font-size':fs,'font-weight':'800',fill:c2,class:'bk-txt'},t))});
  cap=T('Ansicht von vorn, {w} × {h} mm',{w:fmt(d.w),h:fmt(d.h)});
 }else{
  const D=d.D,Hh=q.key==='huelse'?d.L:d.H,gap=Math.max(10,D*0.35);
  W=D*2+gap+pad*2;H=Math.max(Hh,D)+pad*2;const x1=pad,y1=pad;
  // Seitenansicht mit verdeckter Bohrung
  svg.append(sv('rect',{x:x1,y:y1,width:D,height:Hh,rx:Math.min(1.5,D/10),fill:c1,stroke:'#00000040','stroke-width':0.6}));
  if(d.d){svg.append(sv('rect',{x:x1+(D-d.d)/2,y:y1,width:d.d,height:Hh,fill:'none',stroke:p.color==='schwarz'?'#ffffffaa':'#000000aa','stroke-width':0.5,'stroke-dasharray':'2 1.5'}))}
  // Draufsicht
  const cx=x1+D+gap+D/2,cy=y1+D/2;
  svg.append(sv('circle',{cx,cy,r:D/2,fill:c1,stroke:'#00000040','stroke-width':0.6}));
  if(d.d)svg.append(sv('circle',{cx,cy,r:d.d/2,fill:'#ffffff',stroke:'#00000040','stroke-width':0.5}));
  cap=T('Links von der Seite, rechts von oben. Gestrichelt: die Bohrung.');
 }
 svg.setAttribute('viewBox','0 0 '+Math.round(W)+' '+Math.round(H));
 svg.setAttribute('aria-label',q.title);
 $('bk-cap').textContent=cap;
}
function update(){
 const s=read();let q;
 try{q=quote(current,s)}catch(er){$('bk-price').textContent=T(er.message);return}
 draw(q);
 $('bk-title').textContent=q.title;
 $('bk-price').textContent=T('ca. {min} bis {max} €',{min:q.min,max:q.max});
 $('bk-meta').textContent=T('{q} Stück · {mat} · ca. {g} g je Teil · {size} mm',{q:q.p.qty,mat:q.p.material,g:q.grams,size:q.size.map(fmt).join(' × ')})+(q.multi?' · '+T('zweifarbig'):'');
 const msgs=[...q.errors,...q.warnings.map(w=>T(w))];$('bk-errors').textContent=msgs.join(' ');$('bk-errors').hidden=!msgs.length;
 $('bk-go').dataset.url=requestUrl(q);$('bk-go').dataset.blocked=q.errors.length?'1':'';
}
function init(){
 if(!$('bk-app'))return;
 const tabs=$('bk-tabs');
 for(const b of tabs.querySelectorAll('[data-tpl]'))b.addEventListener('click',()=>{read();current=b.dataset.tpl;for(const x of tabs.querySelectorAll('[data-tpl]'))x.setAttribute('aria-pressed',String(x===b));buildFields();$('bk-msg').textContent=''});
 $('bk-fields').addEventListener('input',update);$('bk-fields').addEventListener('change',update);
 $('bk-go').addEventListener('click',()=>{const m=$('bk-msg'),b=$('bk-go');
  if(b.dataset.blocked){m.textContent=T('Bitte zuerst die markierten Angaben korrigieren.');return}
  if(TEMPLATES[current].text&&!$('bk-ok').checked){m.textContent=T('Bitte bestätige, dass der Text keine fremden Marken oder Logos enthält.');$('bk-ok').focus();return}
  location.href=b.dataset.url});
 const start=new URLSearchParams(location.search).get('vorlage');
 if(Object.hasOwn(TEMPLATES,start)){current=start;for(const x of tabs.querySelectorAll('[data-tpl]'))x.setAttribute('aria-pressed',String(x.dataset.tpl===start))}
 buildFields();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})(typeof window!=='undefined'?window:globalThis);
