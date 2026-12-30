/* Rohling „Teil anfragen“: Reiter nach Zweck (Prototyp, Kleinserie, Ersatzteil, CNC-Teil, Kreativ).
   Für Druckteile: STL wählen, Vorschau in der gewählten Farbe, Material, Stückzahl, Richtpreis aus sofortpreis.js,
   mit einem Klick vorausgefüllt zur Anfrage. CNC-Teile und kreative Wünsche gehen direkt als Nachricht an uns.
   Oben das Modell (reine Funktionen, mit Node testbar), unten die Oberfläche der Seite teil.html. */
(function(root){
'use strict';
const T=(s,v)=>root.RohLang?root.RohLang.t(s,v):String(s).replace(/\{(\w+)\}/g,(m,k)=>v&&k in v?v[k]:m);
const COLORS=[['schwarz','Schwarz','#1f2321'],['weiss','Weiß','#f3f2ec'],['grau','Grau','#8b8f8c'],['rot','Rot','#c4302b'],['blau','Blau','#2059a8'],['gruen','Grün','#2f7a4a'],['gelb','Gelb','#f0c02f'],['orange','Orange','#e2752b']];
const MATS={PLA:'PLA: maßhaltig und günstig, für Prototypen und Innenteile',PETG:'PETG: zäh und robust, für Gebrauchs- und Ersatzteile',ASA:'ASA: UV- und wetterfest, für draußen',ABS:'ABS: wärmefest und schlagzäh',TPU:'TPU: weich und flexibel, für Puffer und Dichtungen'};
const MAXQ=1000;
const TYPES={
 prototyp:{label:'Prototyp',art:'prototyp',price:true,qty:1,mats:['PLA','PETG','ASA','TPU'],
  lead:'Ein Teil zum Ausprobieren. Passt es, machen wir daraus die Serie.',tip:'PLA ist günstig und maßhaltig. Für Belastungstests nimm PETG.'},
 kleinserie:{label:'Kleinserie',art:'kleinserie',price:true,qty:25,mats:['PETG','ASA','PLA','ABS','TPU'],
  lead:'Mehrere gleiche Teile, von zehn bis einigen Hundert Stück.',tip:'Je mehr Teile, desto weniger kostet das einzelne, weil die Vorbereitung nur einmal anfällt.'},
 ersatzteil:{label:'Ersatzteil',art:'einzelteil',price:true,qty:1,mats:['PETG','ASA','TPU','PLA','ABS'],
  lead:'Kaputter Griff, Halter, Distanzhülse oder Abdeckung. Mit Datei siehst du den Preis sofort.',tip:'Keine Datei? Ein Foto mit den wichtigsten Maßen reicht. Wir konstruieren das Teil nach.',
  alt:['Ersatzteil ohne Datei anfragen','anfrage.html?hilfe=1&art=einzelteil']},
 cnc:{label:'CNC-Teil',price:false,title:'Gefräst aus Metall oder Kunststoff',
  lead:'Teile aus Aluminium und technischen Kunststoffen. Schick uns eine STEP-Datei oder Zeichnung. Wir prüfen die Fertigung und melden uns mit Preis und Termin.',
  points:['STEP-Datei oder Zeichnung als PDF','Material, Stückzahl und wichtige Toleranzen','Angebot nach Prüfung, gefertigt erst nach deinem Ja'],
  links:[['CNC-Teil anfragen','anfrage.html?leistung=cnc',true]]},
 kreativ:{label:'Kreativ',price:false,title:'Mit eurem Motiv',
  lead:'Pokale, 3D-Logos, Schlüsselanhänger oder eine eigene Idee. Motiv und Farben besprechen wir mit dir, darum geht es hier per Nachricht weiter.',
  points:['Motiv, Logo oder Skizze','Farben und Stückzahl','Gestaltung und Fertigung getrennt im Angebot'],
  links:[['Pokal anfragen','anfrage.html?leistung=print&produkt=pokal',true],['3D-Logo anfragen','anfrage.html?leistung=print&produkt=logo'],['Anhänger anfragen','anfrage.html?leistung=print&produkt=anhaenger&art=kleinserie'],['Eigene Idee beschreiben','anfrage.html?hilfe=1']]}
};
const clean=(s,n)=>String(s??'').replace(/[\u0000-\u001f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,n);
function fileBase(name){return clean(String(name||'').split(/[\\/]/).pop().replace(/\.stl$/i,'').replace(/[_]+/g,' '),60)||T('Teil')}
function normalize(type,raw){
 const t=TYPES[type]||TYPES.prototyp,r=raw||{};
 const q=Math.round(Number(String(r.qty??'').replace(',','.')));
 return {type:TYPES[type]?type:'prototyp',qty:q>=1?Math.min(MAXQ,q):(t.qty||1),material:t.mats&&t.mats.includes(r.material)?r.material:(t.mats?t.mats[0]:''),
  color:COLORS.some(c=>c[0]===r.color)?r.color:'schwarz'};
}
const colorName=k=>T((COLORS.find(c=>c[0]===k)||COLORS[0])[1]);
// Aus Datei-Messwerten und Einstellungen: Preis, Text für die Anfrage und Link.
function quote(type,raw,measure,fileName,P){
 const p=normalize(type,raw),t=TYPES[p.type];
 if(!t.price)throw Error('Für diesen Zweck gibt es keinen Sofortpreis.');
 if(raw&&raw.qty!==undefined&&(!Number.isInteger(Number(raw.qty))||Number(raw.qty)<1||Number(raw.qty)>MAXQ))throw Error('Bitte eine ganze Stückzahl von 1 bis 1.000 eingeben.');
 const e=P.estimate(P.metrics(measure),p.qty,p.material),size=e.size.join(' × ');
 const title=clean(T(t.label)+': '+fileBase(fileName),120);
 const info=[T('Aus dem Sofortpreis ({typ}):',{typ:T(t.label)}),T('Datei: {f}',{f:clean(fileName,80)}),T('Material: {m}, Farbe: {c}',{m:p.material,c:colorName(p.color)}),T('Stückzahl: {q}',{q:e.quantity}),T('Maße: {s} mm',{s:size}),T('Geschätztes Material: ca. {g} g je Teil',{g:e.grams}),T('Richtpreis laut Sofortpreis: {min} bis {max} € netto, unverbindlich.',{min:e.min,max:e.max})].join('\n');
 return {p,e,title,info,url:P.draftLink({title,art:t.art,qty:e.quantity,material:p.material,color:p.color,measure})};
}
function tiers(m,q,material,P){
 return [...new Set([1,10,25,100,q])].sort((a,b)=>a-b).map(n=>P.estimate(m,n,material));
}
const api={TYPES,COLORS,MATS,MAXQ,normalize,quote,tiers,fileBase,clean};
if(typeof module!=='undefined')module.exports=api;
root.CncTeil=api;
if(typeof document==='undefined')return;

/* ---------- Oberfläche ---------- */
const $=id=>document.getElementById(id);
const el=(tag,attrs,text)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{}))if(v!==null&&v!==undefined)e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e};
let current='prototyp',mesh=null,view=null,lastQuote=null,loadId=0;const state={};
const priceFormat=new Intl.NumberFormat(root.RohLang?.loc||'de-IT',{minimumFractionDigits:2,maximumFractionDigits:2});
function unitPrice(e){return T('{a}–{b} € pro Stück',{a:priceFormat.format(e.unitMin),b:priceFormat.format(e.unitMax)})}
function compare(q){
 const box=$('tq-options');
 const buttons=tiers(mesh.m,q.e.quantity,q.p.material,root.CncPreis).map(e=>{
  const b=el('button',{type:'button','data-qty':e.quantity,'aria-pressed':String(e.quantity===q.e.quantity)});
  b.append(el('b',{},T('{n} Stück',{n:e.quantity})),el('span',{},unitPrice(e)));return b;
 });
 box.replaceChildren(...buttons);$('tq-compare').hidden=false;
}
const hex=k=>(COLORS.find(c=>c[0]===k)||COLORS[0])[2];
const rgbOf=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];

// Ansicht schräg von oben: Dreiecke drehen, nach Tiefe sortieren (hinten zuerst), Helligkeit nach Neigung.
function project(v){
 const n=v.length/9,step=Math.max(1,Math.ceil(n/120000)),az=-Math.PI/4,tilt=0.6,ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(tilt),se=Math.sin(tilt);
 const L=[-0.35,-0.7,0.62],ll=Math.hypot(...L);L[0]/=ll;L[1]/=ll;L[2]/=ll;
 const m=Math.ceil(n/step),xs=new Float32Array(m*3),ys=new Float32Array(m*3),depth=new Float32Array(m),shade=new Uint8Array(m);
 let minx=Infinity,maxx=-Infinity,miny=Infinity,maxy=-Infinity,k=0;
 for(let i=0;i<n;i+=step,k++){
  const o=i*9,P=[];
  for(let j=0;j<3;j++){const x=v[o+j*3],y=v[o+j*3+1],z=v[o+j*3+2],rx=x*ca-y*sa,ry=x*sa+y*ca;P.push([rx,ry,z]);
   const sx=rx,sy=ry*se+z*ce;xs[k*3+j]=sx;ys[k*3+j]=sy;if(sx<minx)minx=sx;if(sx>maxx)maxx=sx;if(sy<miny)miny=sy;if(sy>maxy)maxy=sy}
  const ux=P[1][0]-P[0][0],uy=P[1][1]-P[0][1],uz=P[1][2]-P[0][2],wx=P[2][0]-P[0][0],wy=P[2][1]-P[0][1],wz=P[2][2]-P[0][2];
  let nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx;const nl=Math.hypot(nx,ny,nz)||1;nx/=nl;ny/=nl;nz/=nl;
  shade[k]=Math.round(31*Math.min(1,0.3+0.7*Math.abs(nx*L[0]+ny*L[1]+nz*L[2])));
  depth[k]=((P[0][1]+P[1][1]+P[2][1])*ce-(P[0][2]+P[1][2]+P[2][2])*se)/3;
 }
 const order=Array.from({length:m},(_,i)=>i).sort((a,b)=>depth[b]-depth[a]);
 return {xs,ys,shade,order,box:[minx,maxx,miny,maxy]};
}
function paint(){
 const c=$('tq-canvas');if(!c)return;const ctx=c.getContext('2d');if(!ctx)return;
 const dpr=Math.min(2,root.devicePixelRatio||1),w=Math.max(1,Math.round(c.clientWidth*dpr)),h=Math.max(1,Math.round(c.clientHeight*dpr));
 if(c.width!==w||c.height!==h){c.width=w;c.height=h}
 ctx.clearRect(0,0,w,h);if(!view)return;
 const [minx,maxx,miny,maxy]=view.box,pad=0.08*Math.min(w,h),s=Math.min((w-2*pad)/Math.max(1e-6,maxx-minx),(h-2*pad)/Math.max(1e-6,maxy-miny));
 const ox=(w-(maxx-minx)*s)/2-minx*s,oy=(h+(maxy-miny)*s)/2+miny*s;
 const base=rgbOf(hex(read().color)),fills=[];for(let i=0;i<32;i++){const f=i/31;fills.push('rgb('+base.map(x=>Math.round(Math.min(255,x*f*1.08+18*f))).join(',')+')')}
 ctx.lineJoin='round';ctx.lineWidth=Math.max(0.6,dpr*0.5);
 const {xs,ys,shade,order}=view;
 for(const k of order){const f=fills[shade[k]];ctx.fillStyle=f;ctx.strokeStyle=f;ctx.beginPath();
  ctx.moveTo(ox+xs[k*3]*s,oy-ys[k*3]*s);ctx.lineTo(ox+xs[k*3+1]*s,oy-ys[k*3+1]*s);ctx.lineTo(ox+xs[k*3+2]*s,oy-ys[k*3+2]*s);ctx.closePath();ctx.fill();ctx.stroke()}
}
function read(){const s=state[current]||(state[current]={}),f=$('tq-form');if(f){const q=$('tq-qty'),m=$('tq-material'),c=f.querySelector('input[name=tq-color]:checked');if(q)s.qty=q.value;if(m)s.material=m.value;if(c)s.color=c.value}return normalize(current,s)}
function buildControls(){
 const t=TYPES[current],p=normalize(current,state[current]);
 const ms=$('tq-material');ms.replaceChildren(...t.mats.map(m=>el('option',{value:m},m)));ms.value=p.material;
 $('tq-qty').value=String(state[current]&&state[current].qty?p.qty:t.qty);
 const box=$('tq-colors');box.replaceChildren();
 for(const [k,label] of COLORS){const lab=el('label',{class:'bk-swatch',title:T(label)}),r=el('input',{type:'radio',name:'tq-color',value:k});if(k===p.color)r.checked=true;
  lab.append(r,el('span',{class:'bk-dot bk-c-'+k,'aria-hidden':'true'}),el('span',{class:'bk-sr'},T(label)));box.append(lab)}
 $('tq-tip').textContent=T(t.tip);
 const alt=$('tq-alt');if(t.alt){alt.firstChild.textContent=T(t.alt[0])+' ';alt.href=t.alt[1]}else{alt.firstChild.textContent=T('Keine Datei? Projekt beschreiben')+' ';alt.href='anfrage.html?hilfe=1&art='+t.art}
}
function buildDirect(){
 const t=TYPES[current];$('tq-direct-title').textContent=T(t.title);
 $('tq-points').replaceChildren(...t.points.map(x=>el('li',{},T(x))));
 $('tq-links').replaceChildren(...t.links.map(([label,href,main])=>{const a=el('a',{class:main?'button primary':'button secondary',href});a.textContent=T(label)+' ';a.append(el('span',{'aria-hidden':'true'},'→'));return a}));
}
function update(){
 const p=read();$('tq-mat-help').textContent=T(MATS[p.material]||'');
 const go=$('tq-go'),warn=$('tq-warn');lastQuote=null;
 $('tq-compare').hidden=true;$('tq-unit').textContent='';$('tq-cap').textContent='';
 $('tq-qty').setAttribute('aria-invalid',String(!$('tq-qty').checkValidity()));
 if(!mesh){$('tq-title').textContent=T('Noch keine Datei');$('tq-price').textContent=T('Preis erscheint nach der Datei');$('tq-meta').textContent='';$('tq-cap').textContent='';warn.hidden=true;go.disabled=true;$('tq-empty').hidden=false;paint();return}
 try{
  const q=quote(current,state[current],mesh.m,mesh.name,root.CncPreis);lastQuote=q;
  $('tq-title').textContent=q.title;$('tq-price').textContent=T('ca. {min} bis {max} €',{min:q.e.min,max:q.e.max});
  $('tq-unit').textContent=q.e.quantity>1?unitPrice(q.e):'';
  $('tq-meta').textContent=T('{q} Stück · {mat} · ca. {g} g je Teil · {size} mm',{q:q.e.quantity,mat:q.p.material,g:q.e.gramsEach.toLocaleString(root.RohLang?.loc||'de-IT',{maximumFractionDigits:2}),size:q.e.size.join(' × ')})+' · '+colorName(q.p.color);
  compare(q);
  $('tq-cap').textContent=T('Ansicht schräg von oben, {s} mm',{s:q.e.size.join(' × ')});
  warn.textContent=q.e.warnings.map(w=>T(w)).join(' ');warn.hidden=!q.e.warnings.length;go.disabled=false;
 }catch(err){lastQuote=null;$('tq-title').textContent=clean(mesh.name,80);$('tq-price').textContent=T('Kein Sofortpreis möglich');$('tq-meta').textContent='';warn.textContent=T(err.message);warn.hidden=false;go.disabled=true}
 $('tq-empty').hidden=true;paint();
}
function select(type,focus){
 if(!Object.hasOwn(TYPES,type))type='prototyp';if(TYPES[current].price&&$('tq-material').options.length)read();current=type;
 for(const b of document.querySelectorAll('#tq-tabs [data-typ]'))b.setAttribute('aria-pressed',String(b.dataset.typ===type));
 const t=TYPES[type];$('tq-lead').textContent=T(t.lead);
 $('tq-price-ui').hidden=!t.price;$('tq-direct-ui').hidden=t.price;
 if(t.price){buildControls();update()}else buildDirect();
 if(focus)try{const u=new URL(location.href);u.searchParams.set('typ',type);history.replaceState(null,'',u)}catch(_){}
}
async function loadFile(f){
 const warn=$('tq-warn');if(!f)return;
 const request=++loadId;mesh=null;view=null;lastQuote=null;update();
 $('tq-drop-title').textContent=T('Datei wird gelesen …');
 try{
  if(!/\.stl$/i.test(f.name))throw Error('Bitte eine STL-Datei wählen.');
  if(f.size>root.CncPreis.PREIS.maxBytes)throw Error('Die Datei ist größer als 25 MB. Schick sie uns später direkt, dann schätzen wir persönlich.');
  const buf=await f.arrayBuffer();if(request!==loadId)return;
  const v=root.CncPreis.parse(buf),m=root.CncPreis.measure(v);
  mesh={name:f.name,m};view=project(v);$('tq-drop-title').textContent=clean(f.name,80);update();
 }catch(err){if(request!==loadId)return;mesh=null;view=null;update();$('tq-file').value='';$('tq-drop-title').textContent=T('STL-Datei wählen oder hierher ziehen');warn.textContent=T(err.message);warn.hidden=false}
}
function init(){
 if(!$('tq-app')||!root.CncPreis)return;
 for(const b of document.querySelectorAll('#tq-tabs [data-typ]'))b.addEventListener('click',()=>select(b.dataset.typ,true));
 $('tq-form').addEventListener('input',e=>{if(e.target.id!=='tq-file')update()});
 $('tq-form').addEventListener('change',e=>{if(e.target.id==='tq-file')loadFile(e.target.files[0]);else update()});
 $('tq-form').addEventListener('submit',e=>e.preventDefault());
 $('tq-options').addEventListener('click',e=>{
  const b=e.target.closest('button[data-qty]');if(!b)return;
  $('tq-qty').value=b.dataset.qty;update();
  $('tq-options').querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
 });
 const drop=$('tq-drop');
 for(const ev of ['dragenter','dragover'])drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('tq-over')});
 for(const ev of ['dragleave','drop'])drop.addEventListener(ev,()=>drop.classList.remove('tq-over'));
 drop.addEventListener('drop',e=>{e.preventDefault();const f=e.dataTransfer&&e.dataTransfer.files[0];if(f)loadFile(f)});
 $('tq-go').addEventListener('click',()=>{if(lastQuote)location.href=lastQuote.url});
 if(root.ResizeObserver)new ResizeObserver(()=>paint()).observe($('tq-canvas'));
 let t='prototyp';try{t=new URL(location.href).searchParams.get('typ')||t}catch(_){}
 select(t,false);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})(typeof window!=='undefined'?window:globalThis);
