/* Rohling: Eigenständige flache Vektorgrafiken, getrennt von Maßskizzen. */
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
const LABEL={adapter:'Maschinenanschluss',erchuck:'ER-Futter',shrink:'Schrumpffutter',hydro:'Dehnspannfutter',weldon:'Weldon-Aufnahme',borechuck:'Bohrfutter',arbor:'Fräsdorn',collet:'Spannzange',reducer:'Reduzierhülse',extension:'Verlängerung',customholder:'Sonderaufnahme',accessory:'Zubehör',insertholder:'Messerkopf',turnholder:'Platten-Drehhalter',turn:'Drehmeißel',tap:'Gewindebohrer',formtap:'Gewindeformer',threadmill:'Gewindefräser',ball:'Kugelfräser',lolli:'Lollipopfräser',radius:'Radiusfräser',drill:'Bohrer',countersink:'Senker',reamer:'Reibahle',endmill:'Schaftfräser',customcut:'Sonderwerkzeug',insert:'Wendeplatte',generic:'Teil',spindle:'Maschine',caliper:'Messschieber',micrometer:'Bügelmessschraube',indicator:'Messuhr',gauge:'Lehre / Prüfmittel',handtool:'Handwerkzeug',generaltool:'Sonstiges'};

// Icons are illustrations, not engineering geometry. The established kind() output is
// consumed by the technical sketch and 3D model; these more specific silhouette codes aren't.
const detailKind={bohrfutter:'borechuck',frasdorn:'arbor',gewindeformer:'formtap',gewindefraser:'threadmill',reibahle:'reamer',senker:'countersink',sonderaufnahme:'customholder',sonderwerkzeug:'customcut','platten-drehhalter':'turnholder',zubehor:'accessory',messschieber:'caliper',bugelmessschraube:'micrometer',messuhr:'indicator','lehre / prufmittel':'gauge',handwerkzeug:'handtool',sonstiges:'generaltool'};
function artKind(t){
 if(!t)return 'generic';
 for(const value of [t.toolKind,t.subtype,t.system,t.type]){const key=norm(value).trim();if(Object.hasOwn(detailKind,key))return detailKind[key]}
 return kind(t);
}
// Orthographic catalogue symbols, not dimensioned drawings. The primary contour and
// functional features were drawn from scratch; see docs/werkzeugbilder.md for references.
const VW=96,VH=112;
const metal='var(--tool-v-metal,#d9e8e7)',body='var(--tool-v-body,#9cbdbe)',strong='var(--tool-v-strong,#3b7b76)';
const ink='var(--tool-v-ink,#19434a)',mark='var(--tool-v-mark,#f8fcfb)',carbide='var(--tool-v-carbide,#e2b760)';
const border=' stroke="'+ink+'" stroke-width="2.1" stroke-linejoin="round"';
const path=(d,fill=metal,stroke=true)=>'<path d="'+d+'" fill="'+fill+'"'+(stroke?border:'')+'/>';
const rect=(x,y,w,h,r=0,fill=metal,stroke=true)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"'+(stroke?border:'')+'/>';
const circle=(x,y,r,fill=metal,stroke=true)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"'+(stroke?border:'')+'/>';
const line=(d,w=2,stroke=ink)=>'<path d="'+d+'" fill="none" stroke="'+stroke+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>';
const hex=(x,y,r)=>path('M'+(x-r)+' '+y+'l'+r/2+' '+(-r*.86)+'h'+r+'l'+r/2+' '+(r*.86)+'l'+(-r/2)+' '+(r*.86)+'h'+(-r)+'Z',mark);
const flute=(x,y,w,h)=>path('M'+x+' '+(y+h)+'Q'+(x+w*.43)+' '+(y+h*.58)+' '+(x+w)+' '+y+'v6Q'+(x+w*.45)+' '+(y+h*.83)+' '+x+' '+(y+h+6)+'Z',ink,false);
const shaft=(bottom=48,w=12)=>path('M'+(48-w+3)+' 9H'+(48+w-3)+'l3 3v'+(bottom-12)+'H'+(48-w)+'V12Z');
const taper=()=>path('M39 9h18l7 25H32Z');
const flange=()=>path('M30 33h36l4 4v7H26v-7Z',body)+rect(29,38,7,7,0,ink,false);
const holder=d=>taper()+flange()+path(d,body);
const screw=(x,y,r=5.5)=>circle(x,y,r,ink)+hex(x,y,r*.54);
const slot=(x,y,h)=>rect(x,y,3,h,1.3,ink,false);
const shapes={
 endmill:()=>shaft(48,16)+path('M32 46h32l3 7v45H29V53Z',strong)
     +flute(31,53,34,11)+flute(31,68,34,11)+flute(31,83,34,10)+rect(33,94,30,3,0,mark,false),
 ball:()=>shaft(47,16)+path('M32 45h32l3 7v29a19 19 0 0 1-38 0V52Z',strong)
     +flute(31,54,34,12)+flute(31,70,34,12)+path('M33 87q13 13 29-8-4 14-14 16-10 0-15-8Z',mark,false),
 lolli:()=>shaft(41)+path('M36 39h24l-7 11v22H43V50Z',body)
     +circle(48,85,16,strong)+path('M34 88q13-11 27-16l3 6q-18 6-24 18Z',ink,false)+path('M42 96q12-1 18-11-2 10-10 14Z',mark,false),
 radius:()=>shaft(48,16)+path('M32 46h32l5 8v28q0 17-17 17H44q-17 0-17-17V54Z',strong)
     +flute(29,55,38,15)+flute(29,75,38,13)+line('M30 83q0 13 14 13h8q14 0 14-13',3.3,mark),
 drill:()=>shaft(31,9)+path('M39 29h18l6 8v50l-15 14-15-14V37Z',strong)
     +flute(35,36,26,20)+flute(35,61,26,20)+path('M34 87l14 3 14-3-14 13Z',metal,false)+line('M48 91v8',1.8),
 tap:()=>rect(40,8,16,15,2,body)+shaft(52,10)+path('M38 52l-7 10v27l9 10h16l9-10V62l-7-10Z',strong)
     +[62,70,78,86].map(y=>path('M28 '+y+'h40l-3 5H31Z',metal)).join('')
     +path('M42 58h9l-3 39h-8Z',ink,false),
 formtap:()=>rect(40,8,16,15,2,body)+shaft(50,9)+path('M39 49h18l9 11v29l-11 10H41L30 89V60Z',body)
     +[58,66,74,82,90].map(y=>path('M29 '+y+'h38l-3 4H32Z',strong)).join('')
     +line('M43 58v31',2.4,mark),
 threadmill:()=>shaft(56,10)+path('M38 55h20v22H38Z',body)
     +path('M38 74h20l6 7v16H32V81Z',strong)
     +[80,87,94].map(y=>path('M30 '+y+'h36l-3 4H33Z',metal)).join('')+path('M46 78h5v20h-5Z',ink,false),
 reamer:()=>shaft(47,10)+path('M38 45h20l5 8v36l-7 11H40l-7-11V53Z',strong)
     +[39,46,53].map(x=>slot(x,56,35)).join('')+path('M34 89h28l-6 10H40Z',metal,false),
 countersink:()=>shaft(54,10)+path('M38 51h20l15 15v7l-25 27-25-27v-7Z',strong)
     +path('M28 66l20 34-10-33 20-12-10-3Z',ink,false)+path('M55 70l16-1-23 29Z',metal,false),
 erchuck:()=>holder('M32 44h32l5 10v20H27V54Z')
     +path('M22 72l7-7h38l7 7v23l-7 6H29l-7-6Z',strong)
     +path('M30 72h36v22H30Z',body,false)+[25,36,60,68].map(x=>slot(x,80,10)).join('')+line('M29 96h38',2.5,mark),
 shrink:()=>holder('M31 44h34l-5 21-4 33H40l-4-33Z')
     +path('M39 73h18l-2 25H41Z',strong,false)+line('M41 94h14',2.6,mark),
 hydro:()=>holder('M30 44h36l8 13v13l-9 13-3 15H34l-3-15-9-13V57Z')
     +rect(24,56,48,13,1.5,strong)+screw(61,62,4.7)+line('M35 92h26',3,mark),
 weldon:()=>holder('M32 44h32l6 8v36l-8 9H34l-8-9V52Z')
     +path('M34 53h28v36H34Z',strong,false)+screw(54,76,8)+line('M30 88h34',2,mark),
 borechuck:()=>holder('M35 44h26v12H35Z')
     +path('M25 57h46l5 9v14l-11 11H31L20 80V66Z',strong)
     +line('M28 62v17m7-17v17m7-17v17m7-17v17m7-17v17m7-17v17m6-17v17',2.05,mark)
     +path('M37 89h22l-5 11h-5l-1-6-2 6h-5Z',metal),
 arbor:()=>holder('M33 44h30l8 16v8H25v-8Z')
     +path('M37 69h22v24H37Z',strong)+rect(27,65,13,9,1,metal)+rect(56,65,13,9,1,metal)+rect(32,90,32,8,2,body)+line('M40 95h16',2,mark),
 collet:()=>path('M33 24h30l6 28v21l-5 5 5 5-6 13H33l-6-13 5-5-5-5V52Z',body)
     +path('M29 75h38v10H29Z',strong)+line('M37 30l-6 40m11-42-2 44m9-39v39m6-44 4 44m2-39 4 37',2.4)
     +line('M36 83v9m12-9v11m12-11v9',2.4),
 reducer:()=>path('M32 18h32l4 4v62l6 6v11H22V90l6-6V22Z',body)
     +path('M36 18h24v16H36Z',ink)+slot(47,33,49)+rect(23,89,50,8,1,strong),
 extension:()=>path('M42 9h12l4 4v45l10 12v23l-5 6H33l-5-6V70l10-12V13Z',body)
     +rect(29,73,38,15,2,strong)+screw(53,80,4.8)+line('M37 94h22',2.5,mark),
 insert:()=>path('M48 25l32 30-32 31-32-31Z',carbide)
     +path('M48 33l23 22-23 23-23-23Z',carbide)+circle(48,55,7,ink)+circle(48,55,3.8,mark,false)+line('M21 55l27-25',2.5,mark),
 insertholder:()=>path('M38 25h20l3 23h21l4 6v29l-6 7H16l-6-7V54l4-6h21Z',body)
     +rect(11,63,74,17,1,strong)+[17,40,63].map(x=>path('M'+x+' 72h12l-3 17h-10Z',carbide)+circle(x+5,79,1.7,ink,false)).join('')
     +rect(42,49,12,8,1,ink,false),
 turn:()=>path('M35 12h26v57l12 15-15 14H35Z',body)+line('M42 18v48',3,mark)+path('M50 86l19-9 7 11-16 12Z',carbide),
 turnholder:()=>path('M30 11h26v57l17 9 2 15-13 8H30Z',body)+path('M57 69l24 14-17 19-17-16Z',carbide)+screw(64,85,4)+line('M37 19v51',3,mark),
 customcut:()=>shaft(46,8)+path('M40 45h16l4 21h13v13H61v19H35V79H23V66h13Z',strong)+flute(26,67,44,6)+line('M39 91h18',3,mark),
 customholder:()=>taper()+flange()+path('M32 45h32l8 9v24l-11 5v17H35V83l-11-5V54Z',body)
     +rect(28,57,40,17,2,strong)+screw(48,65,6)+line('M39 94h18',2.8,mark),
 accessory:()=>path('M28 23l7-8h26l7 8v15H28Z',body)
     +path('M39 38h18v54l-5 6h-8l-5-6Z',strong)+[45,55,65,75,85].map(y=>line('M37 '+y+'l22-5',3)).join('')+hex(48,25,6.6),
 adapter:()=>taper()+flange()+path('M27 43h42v35l-7 10H34l-7-10Z',strong)+rect(39,70,18,19,3,ink)+line('M32 55h32',3,mark),
 caliper:()=>path('M42 18V10h6v20H45v69h-9V36L22 51h-8v-8l18-16h4V18l-7-7 4-5Z')
     +path('M34 52h15l14 13v8H54L42 61l-13 9H15v-8l12-10Z',strong)
     +rect(33,48,29,18,3,body)+rect(40,53,16,8,1,ink,false)+line('M27 56v-7M38 77h5m-5 6h4m-4 6h5m-5 6h4',1.9),
 micrometer:()=>path('M73 33H60C50 13 18 16 13 48v20c2 18 22 29 38 18l10-12-9-8c-7 11-24 8-24-5V49c0-15 17-23 24-11v8h21Z',strong)
     +rect(55,37,8,17,1,metal)+rect(55,64,8,12,1,body)+rect(60,40,15,8,1,body)
     +rect(73,35,11,18,2,metal)+line('M76 39v9m4-9v9',1.5)+line('M22 52v9q3 14 13 17',2.5,mark),
 indicator:()=>rect(43,13,10,12,1,body)+rect(44,76,8,22,1,body)+circle(48,49,29,strong)+circle(48,49,23,mark)
     +line('M48 30v5m19 14h-5M48 68v-5M29 49h5m.6-13.4 3.2 3.2m23.6-3.2-3.2 3.2m3.2 23.6-3.2-3.2m-23.6 3.2 3.2-3.2',2)
     +line('M48 49l12-12',3)+circle(48,49,3,ink,false)+circle(48,99,3,ink),
 gauge:()=>path('M11 45h19v-7h36v7h19v22H66v7H30v-7H11Z',body)
     +path('M30 36h36v40H30Z',strong)+line('M16 48v16m5-16v16m55-16v16',2,ink)+line('M41 41v30m7-30v30m7-30v30',2.7,mark),
 handtool:()=>path('M42 34V22l10-13 11 2-1 5-9 9 4 7 8-1 8-8 4 4-1 12-10 10-11 2-13 37-5 10-11-4 1-11 16-39Z',body)
     +line('M42 53 31 84',3.3,mark)+circle(33,88,3.6,ink),
 generaltool:()=>path('M35 12h26l4 7v22H31V19Z',body)
     +rect(43,41,10,13,1,metal)+path('M40 53h16l7 12v24l-6 11H39l-6-11V65Z',strong)
     +line('M42 67v22m12-22v22',2.4,mark)+line('M39 23h18',3),
 generic:()=>path('M29 29h38l7 7v40l-7 7H29l-7-7V36Z',body)+path('M31 39h34v34H31Z',strong)+circle(48,56,7,ink)+circle(48,56,3,mark),
};
function geometry(k){return (Object.hasOwn(shapes,k)?shapes[k]:shapes.generic)();}
function shape(k,cx,y){
 const w=42,h=49;
 return {w,h,svg:'<svg x="'+(cx-w/2)+'" y="'+y+'" width="'+w+'" height="'+h+'" viewBox="0 0 '+VW+' '+VH+'">'+geometry(k)+'</svg>'};
}
function miniature(k,size){
 return '<svg class="tool-art" viewBox="0 0 '+VW+' '+VH+'" width="'+size+'" height="'+Math.round(size*VH/VW)+'" role="img" aria-label="'+esc(LABEL[k]||'Teil')+'" data-tool-art="'+esc(k)+'"><g class="tool-silhouette">'+geometry(k)+'</g></svg>';
}
// The catalogue artwork is independent of kind(), shape(), the measure editor and 3D.
const contours=typeof module!=='undefined'&&module.exports?require('./werkzeugkonturen.js'):root.CncToolContours;
const contourKeys={
 endmill:'schaftfraeser',ball:'kugelfraeser',lolli:'lollipopfraeser',radius:'radiusfraeser',drill:'hss-bohrer',tap:'gewindebohrer',formtap:'gewindeformer',threadmill:'gewindefraeser',reamer:'reibahle',countersink:'senker',
 erchuck:'spannzangenfutter-er-futter',collet:'spannzange',shrink:'schrumpffutter',hydro:'hydrodehnspannfutter',borechuck:'bohrfutter',arbor:'fraesdorn-fuer-messerkopf',reducer:'reduzierhuelse',weldon:'weldon-aufnahme',extension:'verlaengerung',
 insert:'wendeschneidplatte',insertholder:'eckmesserkopf-90',turn:'drehmeissel',turnholder:'platten-drehhalter',customcut:'sonderwerkzeug',customholder:'sonderaufnahme',accessory:'zubehoer',
 caliper:'messschieber',micrometer:'buegelmessschraube',indicator:'messuhr',gauge:'lehre-pruefmittel',handtool:'handwerkzeug',generaltool:'sonstiges'
};
const added=[
 ['Planmesserkopf','planmesserkopf','cutting','Messerkopf','mill'],
 ['Hochvorschubfräser','hochvorschubfraeser','cutting','Messerkopf','mill'],
 ['Rundplattenfräser','rundplattenfraeser','cutting','Messerkopf','mill'],
 ['Schruppfräser','schruppfraeser','cutting','Schaftfräser','mill'],
 ['Scheibenfräser','scheibenfraeser','cutting','Sonderwerkzeug','mill'],
 ['Scheibennutfräser','scheibennutfraeser','cutting','Sonderwerkzeug','mill'],
 ['T-Nutenfräser','t-nutenfraeser','cutting','Sonderwerkzeug','mill'],
 ['Doppelfasenfräser','doppelfasenfraeser','cutting','Sonderwerkzeug','mill'],
 ['Wechselkopfbohrer','wechselkopfbohrer','cutting','Bohrer','drill'],
 ['Wendeplattenbohrer','wendeplattenbohrer','cutting','Bohrer','drill'],
 ['HSS-Bohrer','hss-bohrer','cutting','Bohrer','drill','HSS'],
 ['VHM-Bohrer','vhm-bohrer','cutting','Bohrer','drill','VHM'],
 ['NC-Anbohrer','nc-anbohrer','cutting','Bohrer','drill'],
 ['Zentrierbohrer','zentrierbohrer','cutting','Bohrer','drill'],
 ['Bohrstange','bohrstange','cutting','Sonderwerkzeug','turn'],
 ['Stechdrehhalter','stechdrehhalter','cutting','Sonderwerkzeug','turn'],
 ['Abstechschwert','abstechschwert','cutting','Sonderwerkzeug','turn'],
 ['Spindeltaster','spindeltaster','general','Sonstiges','spindle'],
 ['Fein-Ausdrehkopf','fein-ausdrehkopf','cutting','Sonderwerkzeug','spindle']
].map(([label,art,group,kind,section,variant])=>({label,art,group,kind,section,variant:variant||label}));
const labelsByArt=Object.fromEntries(added.map(t=>[t.art,t.label]));
function catalogVariant(t){
 const base=norm(t?.toolKind||t?.subtype||t?.type).trim(),variant=norm(t?.variant).trim();
 return added.find(v=>base===norm(v.kind)&&[norm(v.label),norm(v.variant)].includes(variant));
}
function namingFields(t){const variant=catalogVariant(t);return variant?{...t,subtype:variant.label,variant:''}:t;}
function contourKey(t){
 const base=artKind(t), variant=catalogVariant(t);
 if(variant)return variant.art;
 for(const a of added){
  if([t?.toolKind,t?.subtype,t?.type].some(s=>norm(s).trim()===norm(a.label)))return a.art;
  if((!t?.toolKind&&base==='generic')&&[norm(a.label),norm(a.variant)].includes(norm(t?.variant).trim()))return a.art;
 }
 // Legacy data can carry material or drill design only in the title.
 if(base==='drill'){
  const text=norm([t?.title,t?.variant].join(' '));
  if(/wechselkopf|\bwk[- ]?bohrer/.test(text))return 'wechselkopfbohrer';
  if(/wendeplatten|wendeschneidplatten|\bwp[- ]?bohrer/.test(text))return 'wendeplattenbohrer';
  if(/\bvhm\b|vollhartmetall/.test(text))return 'vhm-bohrer';
  if(/zentrier/.test(text))return 'zentrierbohrer';
  if(/anbohrer/.test(text))return 'nc-anbohrer';
 }
 return contourKeys[base];
}
// Only artwork with an axial direction. Catalogues retain the original orientation.
const assemblyAxial=new Set([
 'abstechschwert','bohrfutter','bohrstange','doppelfasenfraeser','drehmeissel','eckmesserkopf-90',
 'fein-ausdrehkopf','fraesdorn-fuer-messerkopf','gewindebohrer','gewindeformer','gewindefraeser',
 'hochvorschubfraeser','hss-bohrer','hydrodehnspannfutter','kugelfraeser','lollipopfraeser',
 'nc-anbohrer','planmesserkopf','platten-drehhalter','radiusfraeser','reduzierhuelse','reibahle',
 'rundplattenfraeser','schaftfraeser','scheibennutfraeser','schrumpffutter','schruppfraeser','senker',
 'spannzange','spannzangenfutter-er-futter','spindeltaster','stechdrehhalter','t-nutenfraeser',
 'verlaengerung','vhm-bohrer','wechselkopfbohrer','weldon-aufnahme','wendeplattenbohrer','zentrierbohrer','zubehoer'
]);
let nextIllustrationId=0;
function contourIcon(key,size,fallback,upright=false){
 const a=contours&&Object.hasOwn(contours,key)?contours[key]:null;
 if(!a)return miniature(fallback||'generic',size);
 const [w,h,art,x,y]=a;
 const annotated=art.includes('class="contour-outline"')?art:art.replace(/<(path|ellipse|rect) /,'<$1 class="contour-outline" ');
 const artwork=annotated.includes('PHOTO_CLIP')?annotated.replaceAll('PHOTO_CLIP','catalog-photo-'+(++nextIllustrationId)):annotated;
 // In the source the cutting end points left. A -90° turn moves it down.
 const turned=upright&&assemblyAxial.has(key);
 const view=turned?[y,-(x+w),h,w]:[x,y,w,h];
 const short=Math.max(1,Math.round(size*h/w));
 const direction=turned?' transform="rotate(-90)"':'';
 return '<svg class="tool-art contour-art catalog-b" viewBox="'+view.join(' ')+'" width="'+(turned?short:size)+'" height="'+(turned?size:short)+'" shape-rendering="geometricPrecision" role="img" aria-label="'+esc(labelsByArt[key]||LABEL[fallback]||'Werkzeugkontur')+'" data-tool-art="'+esc(key)+'"><g class="tool-silhouette"'+direction+' stroke-linejoin="round" stroke-linecap="round">'+artwork+'</g></svg>';
}
function icon(t,size=44){return contourIcon(contourKey(t),size,artKind(t))}
function assemblyIcon(t,size=100){return contourIcon(contourKey(t),size,artKind(t),true)}
function kindIcon(k,size=64){return contourIcon(Object.hasOwn(contourKeys,k)?contourKeys[k]:k,size,k)}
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
 return '<svg class="tool-stack" viewBox="0 0 '+W+' '+y+'" width="100%" role="img" aria-label="Aufbau des Werkzeugs von der Maschine bis zur Schneide">'+out.join('')+joints.join('')+'</svg>';
}
// Responsive HTML labels keep long component names readable on small screens.
function assemblyView(db,a,Tooling){
 const c=Tooling.chain(db,a);
 const row=(art,title,meta,index,ok,reason,remove)=>'<li class="assembly-part'+(ok===false?' needs-check':'')+'"><div class="assembly-part-art" aria-hidden="true">'+art+'</div><div class="assembly-part-copy"><div class="assembly-part-meta"><span>'+esc(index)+'</span><span>'+esc(meta)+'</span></div><h3>'+esc(title)+'</h3>'+(reason?'<p class="assembly-part-status">'+(ok?'<svg class="ok-tick" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>':'')+esc(reason)+'</p>':'')+(remove||'')+'</div></li>';
 let html='<ol class="assembly-visual-list">';
 html+=row(kindIcon('adapter',56),c.machine?.title||'Maschine wählen',c.machine?(Tooling.connection(c.machine,c.rows[0]?.part)?.outSize||'Anschluss fehlt'):'Maschinenanschluss','START',null,'','');
 c.rows.forEach((r,i)=>{
  const part=r.part,k=artKind(part),id=a.components[i]?.id;
  const qty=a.components[i]?.qty??'–';
  const remove=id&&i===c.rows.length-1?'<button type="button" class="assembly-part-remove" data-tms-remove="'+esc(a.id+':'+id)+'">Letztes Bauteil entfernen</button>':'';
  html+=row(assemblyIcon(part),part?(part.title||part.number||'Bauteil'):'Bauteil fehlt',(part?.number?part.number+' · ':'')+(LABEL[k]||'Bauteil')+' · '+qty+' Stück',String(i+1).padStart(2,'0'),r.ok,r.ok?'Anschluss passt':r.reason,remove);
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
 {k:'accessory',label:'Zubehör',kind:'Zubehör',group:'holders'},
 {k:'caliper',label:'Messschieber',kind:'Messschieber',group:'general'},
 {k:'micrometer',label:'Bügelmessschraube',kind:'Bügelmessschraube',group:'general'},
 {k:'indicator',label:'Messuhr',kind:'Messuhr',group:'general'},
 {k:'gauge',label:'Lehre / Prüfmittel',kind:'Lehre / Prüfmittel',group:'general'},
 {k:'handtool',label:'Handwerkzeug',kind:'Handwerkzeug',group:'general'},
 {k:'generaltool',label:'Sonstiges',kind:'Sonstiges',group:'general'}
];
// Template variants use existing inventory types rather than changing technical roles.
const sections=[
 ['mill','Fräsen'],['drill','Bohren & Reiben'],['thread','Gewinde'],['turn','Drehen'],['spindle','Spindelwerkzeuge'],['holders','Aufnahmen & Zubehör'],['general','Messwerkzeuge'],['hand','Handwerkzeug']
];
const basicSection={tap:'thread',formtap:'thread',threadmill:'thread',drill:'drill',reamer:'drill',countersink:'drill',turn:'turn',turnholder:'turn',insert:'turn',customholder:'spindle',indicator:'hand',gauge:'hand',handtool:'hand',generaltool:'hand'};
const catalogTiles=[...tiles.filter(t=>t.k!=='drill').map(t=>({...t,art:contourKeys[t.k],section:basicSection[t.k]||(t.group==='cutting'?'mill':t.group),label:t.k==='insertholder'?'Eckmesserkopf 90°':t.label})),...added];
const api={kind,artKind,shape,icon,assemblyIcon,kindIcon,stack,assemblyView,nextHint,tiles,catalogTiles,sections,contourKey,contourIcon,namingFields,LABEL};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CncToolArt=api;
})(typeof window!=='undefined'?window:globalThis);
