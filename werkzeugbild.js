/* Rohling Werkzeugbilder: Zeichnungen der Teile und des Zusammenbaus (SVG, ohne Fremdbilder). */
(function(root){
'use strict';
const norm=v=>String(v||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ß/g,'ss');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>v!==''&&v!==null&&v!==undefined&&Number.isFinite(Number(v))?Number(v):null;
const INK='var(--ink,#cfe0ee)';
// Welche Zeichnung gehört zu einem Teil?
function kind(t){
 if(!t)return 'generic';
 const role=t.role||'',sys=t.system||'',sub=norm([t.subtype,t.toolKind,t.type,t.variant].join(' '));
 if(role==='Maschinenanschluss')return 'adapter';
 if(role==='Aufnahme/Futter'||t.componentType==='Halter'){if(sys==='Spannzangenfutter')return 'erchuck';if(sys==='Schrumpffutter')return 'shrink';if(sys==='Hydrodehnspannfutter')return 'hydro';if(sys==='Weldon')return 'weldon';if(sys==='Bohrfutter')return 'erchuck';return 'weldon'}
 if(role==='Spannmittel'||t.componentType==='Spannzange'){return sys==='Reduzierhülse'?'reducer':'collet'}
 if(role==='Verlängerung'||t.componentType==='Verlängerung')return 'extension';
 if(role==='Plattenhalter')return 'insertholder';
 if(role==='Wendeschneidplatte'||t.componentType==='Wendeplatte')return 'insert';
 if(/drehmeissel|drehwerkzeug/.test(sub))return 'turn';
 if(/gewindebohr|gewindeform|gewindefras/.test(sub))return 'tap';
 if(/loll?[iy][ -]?pop|lolli/.test(norm(t.toolKind||sub))||(!t.toolKind&&!/kugel|radius|bohr/.test(sub)&&/loll?[iy][ -]?pop|lolli/.test(norm(t.title||''))))return 'lolli';
 if(/radiusfr|eckradius|torus/.test(sub))return 'radius';
 if(/kugel/.test(sub))return 'ball';
 if(/bohrer|reibahle|senker/.test(sub))return 'drill';
 if(role==='Schneidwerkzeug'||t.componentType==='Schneidwerkzeug'||/frae|fras|schaft/.test(sub))return 'endmill';
 return 'generic';
}
const GROUP={adapter:'spindle',erchuck:'holder',shrink:'holder',hydro:'holder',weldon:'holder',borechuck:'holder',arbor:'holder',collet:'collet',reducer:'collet',extension:'holder',customholder:'holder',accessory:'holder',insertholder:'holder',turnholder:'holder',turn:'cutter',tap:'cutter',formtap:'cutter',threadmill:'cutter',ball:'cutter',lolli:'cutter',radius:'cutter',drill:'cutter',countersink:'cutter',reamer:'cutter',endmill:'cutter',customcut:'cutter',insert:'insert',generic:'generic'};
const LABEL={adapter:'Maschinenanschluss',erchuck:'ER-Futter',shrink:'Schrumpffutter',hydro:'Dehnspannfutter',weldon:'Weldon-Aufnahme',borechuck:'Bohrfutter',arbor:'Fräsdorn',collet:'Spannzange',reducer:'Reduzierhülse',extension:'Verlängerung',customholder:'Sonderaufnahme',accessory:'Zubehör',insertholder:'Messerkopf',turnholder:'Platten-Drehhalter',turn:'Drehmeißel',tap:'Gewindebohrer',formtap:'Gewindeformer',threadmill:'Gewindefräser',ball:'Kugelfräser',lolli:'Lollipopfräser',radius:'Radiusfräser',drill:'Bohrer',countersink:'Senker',reamer:'Reibahle',endmill:'Schaftfräser',customcut:'Sonderwerkzeug',insert:'Wendeplatte',generic:'Teil',spindle:'Maschine'};

// Icons are illustrations, not engineering geometry. The established kind() output is
// consumed by the technical sketch and 3D model; these more specific silhouette codes aren't.
const detailKind={bohrfutter:'borechuck',frasdorn:'arbor',gewindeformer:'formtap',gewindefraser:'threadmill',reibahle:'reamer',senker:'countersink',sonderaufnahme:'customholder',sonderwerkzeug:'customcut','platten-drehhalter':'turnholder',zubehor:'accessory'};
function artKind(t){
 if(!t)return 'generic';
 for(const value of [t.toolKind,t.subtype,t.system,t.type]){const k=detailKind[norm(value).trim()];if(k)return k}
 return kind(t);
}
const COLORS={steel:['#56717d','#dce9ec','#9cbbc3','#4b6672'],body:['#2c4553','#a9c5cc','#688a97','#304957'],edge:['#4b716c','#d5f1e8','#94bab1','#3d655e'],carbide:['#3b5d57','#c1dbd0','#688d81','#2e4e48'],gold:['#84602b','#f4dd98','#c19a55','#785825'],dark:['#263d46','#7b9ba3','#536c77','#2b444e']};
const defs='<defs>'+Object.entries(COLORS).map(([k,c])=>'<linearGradient id="TA-'+k+'" x1="0%" x2="100%" y1="0%" y2="0%">'+c.map((v,i)=>'<stop offset="'+[0,.31,.60,1][i]+'" stop-color="'+v+'"/>').join('')+'</linearGradient>').join('')+'</defs>';
const steel='steel',body='body',edge='edge',carbide='carbide',gold='gold',dark='dark';
const outline='#2f4751', shadow='#253d46', shine='#f1fffa';
const color=k=>Object.prototype.hasOwnProperty.call(COLORS,k)?'url(#TA-'+k+')':k;
const style=(fill,extra='')=>'fill="'+color(fill)+'" stroke="'+outline+'" stroke-width="1.15" stroke-linejoin="round" '+extra;
const path=(d,f)=>'<path d="'+d+'" '+style(f)+'/>';
const rect=(x,y,w,h,f,r=2)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" '+style(f)+'/>';
const ellipt=(x,y,rx,ry,f)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" '+style(f)+'/>';
const trace=(d,s=shadow,w=1,o=.62)=>'<path d="'+d+'" fill="none" stroke="'+s+'" stroke-width="'+w+'" opacity="'+o+'" stroke-linecap="round" stroke-linejoin="round"/>';
const bore=(y,r=10,inner=4)=>ellipt(0,y,r,Math.min(3.2,r*.18),steel)+ellipt(0,y+.15,inner,Math.min(1.65,inner*.28),shadow);
const pin=(x,y,r=3)=>ellipt(x,y,r,r,steel)+trace('M'+(x-r*.5)+' '+y+'h'+r,shadow,1.35,.9);
const top=(y=0)=>path('M-8 '+y+'h16l4 15h-24z',steel)+trace('M-4 '+(y+2)+'l-2 10',shine,.95,.8);
const collar=(y,r=18)=>path('M'+(-r+2)+' '+y+'H'+(r-2)+'l2 2v3l-2 2H'+(-r+2)+'l-2-2v-3z',steel)+trace('M'+(-r+4)+' '+(y+3)+'H'+(r-4),shine,1,.62);
const rings=(ys,lo,hi)=>ys.map(y=>trace('M'+lo+' '+y+'H'+hi,shadow,.92,.6)).join('');
const knots=(xs,y,n)=>xs.map(x=>trace('M'+x+' '+y+'v'+n,shadow,1.85,.88)+trace('M'+(x+.95)+' '+y+'v'+n,shine,.62,.75)).join('');
function machineBody(k){
 const common=top()+collar(15);
 switch(k){
 case 'adapter':return {w:39,h:34,svg:ellipt(0,4,19,3,steel)+path('M-19 4v7q19 6 38 0V4q-19 6-38 0z',body)+path('M-15 13h30l-6 16H-9z',steel)+bore(29,9,4)};
 case 'erchuck':return {w:43,h:63,svg:common+path('M-13 22h26l2 18h-30z',body)+rings([26,38],-12,12)+path('M-17 42l-4 4v11l4 5h34l4-5V46l-4-4z',dark)+knots([-14,-7,7,14],46,10)+bore(61,16,6.6)};
 case 'shrink':return {w:38,h:65,svg:common+path('M-16 22h32l-2 10-7 14v16H-7V46l-7-14z',steel)+trace('M-9 24l2 10 4 9v15',shine,1.4,.74)+rings([27,60],-6,6)+bore(62,7,3.8)};
 case 'hydro':return {w:40,h:64,svg:common+path('M-16 22h32v10l-4 5v23l-2 2h-20l-2-2V37l-4-5z',body)+rings([25,33,56],-11,11)+pin(7,40,4)+trace('M-6 39v14',shine,1.4,.66)+bore(62,10,5.5)};
 case 'weldon':return {w:45,h:57,svg:common+path('M-14 22h28l2 5v27l-3 2h-26l-3-2V27z',body)+rect(-15,33,30,15,steel,.8)+pin(10,40,4)+rect(15,35,6,9,dark,1)+rings([29,51],-11,11)+bore(56,12,5.8)};
 case 'borechuck':return {w:43,h:64,svg:common+path('M-14 22h28l7 10v12l-6 12h-30l-6-12V32z',steel)+path('M-21 34h42v10h-42z',dark)+knots([-16,-10,-4,4,10,16],35,8)+rings([47,50],-16,16)+bore(56,14,7)+path('M-8 56h5l1 7-5-2zm16 0H3l-1 7 5-2z',dark)+path('M-2 58h4v5h-4z',steel)};
 case 'arbor':return {w:39,h:62,svg:common+path('M-14 22h28l-3 10H-11z',body)+collar(33,16)+rect(-8,40,16,17,steel,1)+rect(7,42,6,8,dark,1)+rect(-4,49,8,11,body,1)+rings([51,54,57],-3,3)+ellipt(0,60,4,1.2,steel)};
 case 'customholder':return {w:40,h:60,svg:common+path('M-16 22h32l3 7v17l-5 5h-28l-5-5V29z',dark)+rect(-11,36,22,18,body,2)+pin(-6,43,3)+bore(55,10,3)};
 case 'extension':return {w:29,h:68,svg:ellipt(0,3,6,2.4,steel)+path('M-6 3H6V35l2 6H-8l2-6z',steel)+trace('M-3 7v27',shine,1.1,.64)+path('M-9 39h18l5 8v17h-28V47z',body)+rings([48,61],-11,11)+pin(8,54,3)+bore(64,12,6)};
 case 'collet':return {w:36,h:53,svg:ellipt(0,5,11,3,steel)+path('M-11 5h22l7 34v7q-18 7-36 0v-7z',steel)+ellipt(0,5,7,1.9,shadow)+rings([37,41],-15,15)+trace('M-8 9l-3 27M0 9v24m8-24 3 27M-6 47V23m12 24V23',shadow,1.25,.95)+bore(47,17,8)};
 case 'reducer':return {w:31,h:44,svg:ellipt(0,4,15,3.7,steel)+path('M-15 4q15 7 30 0v5q-15 7-30 0z',dark)+path('M-10 12q10 3 20 0v27q-10 7-20 0z',steel)+trace('M5 15v25',shadow,1.85,.88)+bore(40,9,4.6)+ellipt(0,4,7,2.4,shadow)};
 case 'accessory':return {w:31,h:44,svg:path('M-12 5l8-5h8l8 5v8l-7 4h-10l-7-4z',body)+rect(-5,17,10,20,steel,.7)+rings([20,24,28,32],-4,4)+ellipt(0,38,5,1.5,dark)+trace('M-3 6h6',shine,1.2,.7)};
 default:return null;
 }
}
function cuttingShape(k,d,t){
 const r=Math.max(8,Math.min(15,9+(num(d)??8)*.21));
 const shaft=Math.max(5,Math.min(12,r*((num(t?.shaftDiameter)||num(d)||8)/(num(d)||8))));
 const tipY= k==='lolli'?56:64, neck=Math.min(shaft*.7,r*.48);
 const sh=(bottom=26)=>path('M'+(-shaft+2)+' 0H'+(shaft-2)+'l2 2v'+(bottom-2)+'H'+(-shaft)+'V2z',steel)+trace('M'+(-shaft*.43)+' 4v'+(bottom-9),shine,1.15,.84)+rings([bottom-2],-shaft+1,shaft-1);
 const transition=(x0,x1,y0,y1)=>path('M'+(-x0)+' '+y0+'H'+x0+'L'+x1+' '+y1+'H'+(-x1)+'z',body);
 const helical=(r,y,h)=>[0,1,2].map(i=>{
  const a=y+h*.22*i,b=a+h*.39;
  return path('M'+(-r)+' '+a+'C'+(-r*.45)+' '+(a+h*.12)+' '+(r*.55)+' '+(b-h*.17)+' '+r+' '+b+'v'+h*.12+'C'+(r*.36)+' '+(b+h*.04)+' '+(-r*.6)+' '+(a+h*.22)+' '+(-r)+' '+(a+h*.12)+'z',carbide)
  +trace('M'+(-r+1)+' '+(a+.35)+'C'+(-r*.34)+' '+(a+h*.12)+' '+(r*.49)+' '+(b-h*.16)+' '+(r-.7)+' '+b,shine,.82,.8);
 }).join('');
 let svg='',h=tipY,w=Math.max(shaft,r)*2+2;
 if(k==='lolli'){
  const b=Math.max(9,Math.min(13,r));
  svg=sh(21)+transition(shaft,neck,21,29)+rect(-neck,28,neck*2,22,steel,.7)+ellipt(0,54,b,b,edge)
   +trace('M'+(-b*.9)+' 50Q1 44 '+(b*.73)+' 58M'+(-b*.85)+' 57Q-1 52 '+(b*.65)+' 62',shadow,2.25,.82)
   +trace('M'+(-b*.71)+' 48Q0 45 '+(b*.55)+' 54',shine,.96,.8);h=54+b;w=Math.max(b,shaft)*2+2;
 }else if(k==='tap'||k==='formtap'||k==='threadmill'){
  const a=k==='threadmill'?34:24, n=k==='threadmill'?5:7, pitch=4.8, end=a+n*pitch;
  const left=Array.from({length:n},(_,i)=>'L'+(-r-1.6)+' '+(a+(i+.39)*pitch)+'L'+(-r)+' '+(a+(i+1)*pitch)).join('');
  const right=Array.from({length:n},(_,i)=>'L'+(r+1.6)+' '+(end-(i+.55)*pitch)+'L'+r+' '+(end-(i+1)*pitch)).join('');
  const lobes='M'+(-r)+' '+a+left+'L'+(-r*.64)+' 63H'+(r*.64)+'L'+r+' '+end+right+'z';
  svg=sh(a-4)+transition(shaft,r,a-4,a)+path(lobes,edge)+Array.from({length:n},(_,i)=>{const y=a+(i+.5)*pitch;return trace('M'+(-r)+' '+(y+1)+'Q0 '+(y+2)+' '+r+' '+(y-1),shadow,1.1,.83)}).join('');
  if(k==='tap')svg+=path('M-3 26q6 5 5 15v20h-5z',carbide);
  if(k==='formtap')svg+=trace('M-4 26q4 14 2 32',shine,1.75,.71);
  if(k==='threadmill')svg+=trace('M-5 36L2 60M3 35l5 22',shadow,2.25,.9);w=Math.max(r+2,shaft)*2;
 }else if(k==='countersink'){
  const R=Math.max(13,r+1);
  svg=sh(28)+transition(shaft,R,28,37)+path('M'+(-R)+' 37H'+R+'v9L0 63l'+(-R)+'-17z',edge)
   +trace('M'+(-R+3)+' 38Q-2 40 1 61M'+(R-3)+' 39Q3 45 4 55',shadow,2,.8)+trace('M'+(-R+1)+' 45L0 62l'+(R-1)+'-17',shine,.9,.72);w=R*2+2;
 }else if(k==='reamer'){
  svg=sh(25)+transition(shaft,r,25,30)+path('M'+(-r)+' 30H'+r+'V59l-4 5H'+(-r+4)+'l-4-5z',edge)
    +[-.63,-.23,.22,.59].map(f=>trace('M'+(r*f)+' 32l1 26',shadow,1.7,.84)+trace('M'+(r*f+1.25)+' 33l1 24',shine,.75,.73)).join('');
 }else{
  let tip='V64H'+(-r);
  if(k==='drill')tip='V53L0 65l'+(-r)+'-12';
  if(k==='ball')tip='V'+(64-r)+'a'+r+' '+r+' 0 0 1 '+(-2*r)+' 0';
  if(k==='radius')tip='V59q0 5-5 5H'+(-r+5)+'q-5 0-5-5';
  if(k==='customcut')tip='V42l-3 4v8l-3 4H'+(-r+6)+'v-5l-3-3v-6l-3-4';
  svg=sh(25)+transition(shaft,r,25,30)+path('M'+(-r)+' 30H'+r+tip+'z',edge)+helical(r,31,k==='ball'?Math.min(24,30-r):k==='drill'?23:k==='customcut'?9:30);
  if(k==='endmill')svg+=trace('M'+(-r+1)+' 63H'+(r-1),shine,1.35,.84);
  if(k==='drill')svg+=trace('M'+(-r+1)+' 53L0 64l'+(r-1)+'-11',shine,.83,.8);
  if(k==='ball')svg+=trace('M'+(-r*.82)+' '+(64-r+3)+'Q-1 64 '+(r*.34)+' '+(64-r*.36),shadow,1.85,.86);
  if(k==='customcut')h=60;
 }
 return {svg,w,h};
}
function insertShape(t){
 const code=norm(t?.inSize||t?.subtype||'').charAt(0);
 let face='M-23 23L-6 4l29 13L7 36z',side='M-23 23L7 36l16-19v6L7 42-23 29z',inner='M-16 22L-5 10 16 19 6 30z';
 if(code==='s'){face='M-21 12L9 5l13 22-30 9z';side='M-21 12v5l13 25 30-10v-5l-30 9z';inner='M-15 15L7 10l10 15-24 6z'}
 if(['t','w'].includes(code)){face='M-23 33L-3 5l26 24-5 7h-35z';side='M-23 33v5l6 5h35l5-8v-6l-5 7h-35z';inner='M-15 30L-2 11l17 17-3 3h-23z'}
 if(code==='r'){face='M-23 23a23 15 0 1 0 46 0 23 15 0 1 0-46 0z';side='M-23 23v5a23 15 0 0 0 46 0v-5z';inner='M-17 23a17 10 0 1 0 34 0 17 10 0 1 0-34 0z'}
 return {w:49,h:44,svg:path(side,'#8e6e3b')+path(face,gold)+path(inner,'#b09259')+ellipt(0,22,7,5,gold)+ellipt(0,22,4.35,2.95,shadow)+trace('M-13 24l6 3',shine,.92,.8)};
}
function otherShape(k,t){
 if(k==='insert')return insertShape(t);
 if(k==='insertholder')return {w:52,h:47,svg:path('M-24 12q24-9 48 0v24q-24 14-48 0z',body)+bore(12,24,8)+path('M-21 20l8 4v15l-9-5zm17 4h9v17H-5zm17-1 9-5v16l-9 5z',dark)
  +path('M-23 29l8 4-2 9-8-4zm18 6h8l3 10h-12zm20-3 8-4 2 11-8 4z',gold)+pin(-20,36,1.85)+pin(0,40,1.85)+pin(20,36,1.85)};
 if(k==='turn'||k==='turnholder')return {w:42,h:59,svg:path('M-15 5l7-5h22l7 5v39l-11 9H-10l-5-8z',steel)+path('M-15 5h24v38l-8 11h-9l-7-8z',body)+trace('M9 5l5-5M9 43l12-3M-11 12v27',shine,.83,.76)
  +path('M5 42l10-5 4 12-10 8z',k==='turn'?gold:dark)+pin(12,46,2.4)};
 return {w:33,h:36,svg:path('M-15 4L-6 0h17l5 6v26l-6 4h-20l-5-5z',steel)+rect(-11,6,17,23,body,1.4)+trace('M-8 10v12',shine,1,.68)};
}
// One isolated gradient namespace per miniature; multiple tool pictures never share paint IDs.
let graphicSerial=0;
function seal(svg){const id='ta'+(++graphicSerial)+'-';return svg.replace(/TA-/g,id)}
function shape(k,cx,y,d,t){
 const data=machineBody(k)||(['endmill','ball','lolli','radius','drill','reamer','countersink','tap','formtap','threadmill','customcut'].includes(k)?cuttingShape(k,d,t):otherShape(k,t));
 return {...data,svg:'<g transform="translate('+cx+' '+y+')">'+data.svg+'</g>'};
}
function miniature(k,size,d,t){
 const s=shape(k,0,0,d,t),scale=Math.min(48/s.w,60/s.h);
 return seal('<svg class="tool-art" viewBox="0 0 60 70" width="'+size+'" height="'+Math.round(size*70/60)+'" role="img" aria-label="'+esc(LABEL[k]||'Teil')+'" data-tool-art="'+esc(k)+'">'+defs+'<g transform="translate(30 '+((70-s.h*scale)/2)+') scale('+scale+')">'+s.svg+'</g></svg>');
}
function icon(t,size=44){return miniature(artKind(t),size,t?.diameter,t)}
function kindIcon(k,size=64){return miniature(k,size,8)}

// Was wird als Nächstes gebraucht?
function nextHint(up){
 if(!up)return 'Zuerst Maschine wählen';
 if(up.outKind==='Maschinenkegel')return 'Aufnahme oder Futter für '+(up.outSize||'die Spindel');
 if(up.outKind==='ER-Spannsystem')return 'Spannzange '+(up.outSize||'ER');
 if(up.outKind==='Zylinderschaft'){const lo=num(up.minDiameter),hi=num(up.maxDiameter);return 'Fräser, Bohrer oder Verlängerung mit Schaft '+(lo!==null&&hi!==null?(lo===hi?'Ø '+lo:'Ø '+lo+'–'+hi)+' mm':'passend')}
 if(up.outKind==='Fräsdorn')return 'Messerkopf auf Dorn '+(up.outSize||'');
 if(up.outKind==='Plattenaufnahme')return 'Wendeplatte '+(up.outSize||'');
 if(up.outKind==='Vierkantschaft')return 'Drehwerkzeug mit Vierkantschaft '+(up.outSize||'');
 return 'Nächstes passendes Teil';
}
const cut=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n-1)+'…':s};
// Ganzer Zusammenbau von oben (Maschine) nach unten (Schneide).
function stack(db,a,Tooling){
 const c=Tooling.chain(db,a),cx=86,W=340;let y=10;const out=[],joints=[];
 const label=(yy,t1,t2,bad)=>'<text x="170" y="'+(yy+4)+'" font-size="12" font-weight="700" fill="'+INK+'">'+esc(cut(t1,26))+'</text>'+(t2?'<text x="170" y="'+(yy+19)+'" font-size="10.5" fill="'+(bad?'#e0605a':INK)+'" fill-opacity="'+(bad?'1':'.75')+'">'+esc(cut(t2,34))+'</text>':'');
 const mach=c.machine;
 if(mach&&c.up!==undefined){const s=shape('adapter',cx,y,0);out.push(s.svg+label(y+10,mach.title||'Maschine',mach.spindle||mach.turret||'Anschluss fehlt',!(mach.spindle||mach.turret)));y+=s.h}
 else{out.push('<rect x="'+(cx-32)+'" y="'+y+'" width="64" height="34" rx="6" fill="none" stroke="'+INK+'" stroke-dasharray="4 3" stroke-opacity=".6"/>'+label(y+10,'Maschine wählen','Dann prüft die App die Anschlüsse',false));y+=34}
 for(const r of c.rows){
  const k=artKind(r.part),s=shape(k,cx,y+4,r.part?.diameter,r.part);
  joints.push('<circle cx="'+cx+'" cy="'+(y+2)+'" r="6" fill="'+(r.ok?'#2fb57a':'#e0605a')+'" stroke="#fff" stroke-width="1.3"/><path d="'+(r.ok?'M'+(cx-3)+' '+(y+2)+'l2 2 4-4':'M'+(cx-3)+' '+(y-1)+'l6 6M'+(cx+3)+' '+(y-1)+'l-6 6')+'" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>');
  const d=r.part&&num(r.part.diameter),t2=r.ok?(LABEL[k]||'')+(d!==null&&GROUP[k]==='cutter'?' · Ø'+String(d).replace('.',','):''):r.reason;
  out.push(s.svg+label(y+4+Math.min(20,s.h/2-8),r.part?(r.part.title||r.part.number):'Teil fehlt',t2,!r.ok));
  y+=4+s.h;
 }
 if(!c.complete){y+=10;out.push('<rect x="'+(cx-34)+'" y="'+y+'" width="68" height="40" rx="8" fill="none" stroke="'+'#2a9d8b'+'" stroke-width="1.6" stroke-dasharray="5 4"/><text x="'+cx+'" y="'+(y+25)+'" font-size="20" text-anchor="middle" fill="'+'#2a9d8b'+'">+</text><text x="170" y="'+(y+16)+'" font-size="12" font-weight="700" fill="'+INK+'">Als Nächstes</text><text x="170" y="'+(y+31)+'" font-size="10.5" fill="'+INK+'" fill-opacity=".8">'+esc(cut(nextHint(c.up),38))+'</text>');y+=40}
 y+=10;
 return seal('<svg class="tool-stack" viewBox="0 0 '+W+' '+y+'" width="100%" role="img" aria-label="Aufbau des Werkzeugs von der Maschine bis zur Schneide">'+defs+out.join('')+joints.join('')+'</svg>');
}
// Responsive HTML labels keep long component names readable on small screens.
function assemblyView(db,a,Tooling){
 const c=Tooling.chain(db,a);
 const row=(art,title,meta,index,ok,reason,remove)=>'<li class="assembly-part'+(ok===false?' needs-check':'')+'"><div class="assembly-part-art">'+art+'</div><div class="assembly-part-copy"><div class="assembly-part-meta"><span>'+esc(index)+'</span><span>'+esc(meta)+'</span></div><h3>'+esc(title)+'</h3>'+(reason?'<p class="assembly-part-status">'+(ok?'✓ ':'')+esc(reason)+'</p>':'')+(remove||'')+'</div></li>';
 let html='<ol class="assembly-visual-list">';
 html+=row(kindIcon('adapter',56),c.machine?.title||'Maschine wählen',c.machine?(Tooling.connection(c.machine,c.rows[0]?.part)?.outSize||'Anschluss fehlt'):'Maschinenanschluss','START',null,'','');
 c.rows.forEach((r,i)=>{
  const part=r.part,k=artKind(part),id=a.components[i]?.id;
  const qty=a.components[i]?.qty??'–';
  const remove=id&&i===c.rows.length-1?'<button type="button" class="assembly-part-remove" data-tms-remove="'+esc(a.id+':'+id)+'">Letztes Bauteil entfernen</button>':'';
  html+=row(icon(part,56),part?(part.title||part.number||'Bauteil'):'Bauteil fehlt',(part?.number?part.number+' · ':'')+(LABEL[k]||'Bauteil')+' · '+qty+' Stück',String(i+1).padStart(2,'0'),r.ok,r.ok?'Anschluss passt':r.reason,remove);
 });
 if(!c.complete&&c.ok)html+='<li class="assembly-next"><span>+</span><div><b>Nächstes Bauteil</b><p>'+esc(nextHint(c.up))+'</p></div></li>';
 return html+'</ol>';
}
// Kacheln für "Was legst du an?"
const tiles=[
 {k:'endmill',label:'Schaftfräser',kind:'Schaftfräser',group:'cutting'},
 {k:'ball',label:'Kugelfräser',kind:'Kugelfräser',group:'cutting'},
 {k:'lolli',label:'Lollipopfräser',kind:'Lollipopfräser',group:'cutting'},
 {k:'radius',label:'Radiusfräser',kind:'Radiusfräser',group:'cutting'},
 {k:'drill',label:'Bohrer',kind:'Bohrer',group:'cutting'},
 {k:'tap',label:'Gewindebohrer',kind:'Gewindebohrer',group:'cutting'},
 {k:'formtap',label:'Gewindeformer',kind:'Gewindeformer',group:'cutting'},
 {k:'threadmill',label:'Gewindefräser',kind:'Gewindefräser',group:'cutting'},
 {k:'reamer',label:'Reibahle',kind:'Reibahle',group:'cutting'},
 {k:'countersink',label:'Senker',kind:'Senker',group:'cutting'},
 {k:'erchuck',label:'ER-Futter',kind:'Spannzangenfutter',group:'holders'},
 {k:'collet',label:'Spannzange',kind:'Spannzange',group:'holders'},
 {k:'shrink',label:'Schrumpffutter',kind:'Schrumpffutter',group:'holders'},
 {k:'hydro',label:'Dehnspannfutter',kind:'Hydrodehnspannfutter',group:'holders'},
 {k:'borechuck',label:'Bohrfutter',kind:'Bohrfutter',group:'holders'},
 {k:'arbor',label:'Fräsdorn',kind:'Fräsdorn',group:'holders'},
 {k:'reducer',label:'Reduzierhülse',kind:'Reduzierhülse',group:'holders'},
 {k:'weldon',label:'Weldon',kind:'Weldon',group:'holders'},
 {k:'extension',label:'Verlängerung',kind:'Verlängerung',group:'holders'},
 {k:'insert',label:'Wendeplatte',kind:'Wendeschneidplatte',group:'cutting'},
 {k:'insertholder',label:'Messerkopf',kind:'Messerkopf',group:'cutting'},
 {k:'turn',label:'Drehmeißel',kind:'Drehmeißel',group:'cutting'},
 {k:'turnholder',label:'Platten-Drehhalter',kind:'Platten-Drehhalter',group:'cutting'},
 {k:'customcut',label:'Sonderwerkzeug',kind:'Sonderwerkzeug',group:'cutting'},
 {k:'customholder',label:'Sonderaufnahme',kind:'Sonderaufnahme',group:'holders'},
 {k:'accessory',label:'Zubehör',kind:'Zubehör',group:'holders'}
];
const api={kind,artKind,shape,icon,kindIcon,stack,assemblyView,nextHint,tiles,LABEL};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CncToolArt=api;
})(typeof window!=='undefined'?window:globalThis);
