/* Rohling: Produktansichten aus einem lokal gerenderten Atlas, getrennt von Maßskizzen. */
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
 for(const value of [t.toolKind,t.subtype,t.system,t.type]){const k=detailKind[norm(value).trim()];if(k)return k}
 return kind(t);
}
// Generated offline with tools/render-tool-catalogue.py. Every crop shares one camera,
// one lighting setup and one product frame. The actual drawing classifier is unchanged.
const PRODUCTS=['endmill','ball','lolli','radius','drill','tap','formtap','threadmill','reamer','countersink',
 'erchuck','collet','shrink','hydro','borechuck','arbor','reducer','weldon','extension','insert',
 'insertholder','turn','turnholder','customcut','customholder','accessory','adapter','generic',
 'caliper','micrometer','indicator','gauge','handtool','generaltool'];
const ATLAS='assets/tool-catalogue-v1.webp',columns=7,cw=192,ch=224;
const atlasImage='<image href="'+ATLAS+'" width="'+(columns*cw)+'" height="'+(Math.ceil(PRODUCTS.length/columns)*ch)+'"/>';
function viewBox(k){const idx=PRODUCTS.includes(k)?PRODUCTS.indexOf(k):PRODUCTS.indexOf('generic');return (idx%columns*cw)+' '+(Math.floor(idx/columns)*ch)+' '+cw+' '+ch;}
function shape(k,cx,y){
 const w=42,h=49;
 return {w,h,svg:'<svg x="'+(cx-w/2)+'" y="'+y+'" width="'+w+'" height="'+h+'" viewBox="'+viewBox(k)+'" overflow="hidden">'+atlasImage+'</svg>'};
}
function miniature(k,size){
 return '<svg class="tool-art" viewBox="'+viewBox(k)+'" width="'+size+'" height="'+Math.round(size*ch/cw)+'" overflow="hidden" role="img" aria-label="'+esc(LABEL[k]||'Teil')+'" data-tool-art="'+esc(k)+'">'+atlasImage+'</svg>';
}
function icon(t,size=44){return miniature(artKind(t),size)}
function kindIcon(k,size=64){return miniature(k,size)}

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
 {k:'accessory',label:'Zubehör',kind:'Zubehör',group:'holders'},
 {k:'caliper',label:'Messschieber',kind:'Messschieber',group:'general'},
 {k:'micrometer',label:'Bügelmessschraube',kind:'Bügelmessschraube',group:'general'},
 {k:'indicator',label:'Messuhr',kind:'Messuhr',group:'general'},
 {k:'gauge',label:'Lehre / Prüfmittel',kind:'Lehre / Prüfmittel',group:'general'},
 {k:'handtool',label:'Handwerkzeug',kind:'Handwerkzeug',group:'general'},
 {k:'generaltool',label:'Sonstiges',kind:'Sonstiges',group:'general'}
];
const api={kind,artKind,shape,icon,kindIcon,stack,assemblyView,nextHint,tiles,LABEL};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CncToolArt=api;
})(typeof window!=='undefined'?window:globalThis);
