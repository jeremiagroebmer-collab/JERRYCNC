/* Rohling: explicit catalogue-data rules. No inferred fit from names. */
(function(root){'use strict';
const groups={P:'Stahl',M:'Edelstahl',K:'Guss',N:'Nichteisen / Aluminium',S:'Titan / Superlegierungen',H:'Hartstoffe'};
const roles=['Maschinenanschluss','Aufnahme/Futter','Spannmittel','Verlängerung','Schneidwerkzeug','Plattenhalter','Wendeschneidplatte','Zubehör','Messmittel'];
const kinds=['Maschinenkegel','ER-Spannsystem','Zylinderschaft','Plattenaufnahme','Fräsdorn','Vierkantschaft','Zubehöranschluss'];
const systems=['Spannzangenfutter','Schrumpffutter','Hydrodehnspannfutter','Weldon','Fräsdorn','Plattenhalter','Spannzange','Reduzierhülse','Verlängerung','Adapter','Bohrfutter','Zubehör'];
const num=v=>{if(typeof v!=='number'&&typeof v!=='string')return null;const t=String(v).trim().replace(',','.');return t&&Number.isFinite(Number(t))?Number(t):null};
const norm=v=>String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss').replace(/durchmesser|[ø⌀]/g,' ').replace(/(\d),(\d)/g,'$1.$2').replace(/[^a-z0-9.]+/g,' ').trim();
const exact=v=>{let s=String(v||'').toUpperCase().replace(/[\s-]/g,'');const m=/^(\d+(?:[.,]\d+)?)X(\d+(?:[.,]\d+)?)$/.exec(s);if(m&&Number(m[1].replace(',','.'))===Number(m[2].replace(',','.')))s=m[1];return /^\d+(?:[.,]\d+)?$/.test(s)?String(Number(s.replace(',','.'))):s};
function search(x,q){const hay=norm([x.title,x.number,x.subtype,x.componentType,x.diameter,x.shaftDiameter,x.interface,x.brand,x.manufacturerNo,x.variant,x.inSize,x.outSize,x.system,x.role,x.machine,x.storage,x.location].join(' '));return norm(q).split(/\s+/).filter(Boolean).every(t=>/^\d+(?:\.\d+)?$/.test(t)?hay.split(/\s+/).includes(t):hay.includes(t))}
function isCutting(x){if(['Schneidwerkzeug','Wendeschneidplatte'].includes(x.role))return true;if(['Maschinenanschluss','Aufnahme/Futter','Spannmittel','Verlängerung','Zubehör','Messmittel','Plattenhalter'].includes(x.role))return false;return ['Schneidwerkzeug','Wendeplatte'].includes(x.componentType)||/fras|bohr|gewinde|dreh|reib|senk/.test(norm(x.subtype||x.type))}
function materialGroup(m){if(!m)return '';if(groups[m.materialGroup])return m.materialGroup;const s=norm([m.title,m.grade,m.materialGroup].join(' '));if(/edelstahl|rostfrei|stainless|duplex|\b1\.4[34]\d\d\b/.test(s))return 'M';if(/titan|superleg|inconel/.test(s))return 'S';if(/hartstoff|gehartet/.test(s))return 'H';if(/guss/.test(s)&&!/alumin|\balu\b|messing|kupfer|bronze|stahl|steel/.test(s))return 'K';if(/alumin|\balu\b|en aw|messing|kupfer|bronze|nichteisen/.test(s))return 'N';if(/stahl|steel|crmo|\bc45\b|\bs235\b|\bs355\b/.test(s))return 'P';return ''}
function suitability(t,m){if(!isCutting(t)&& (t.role||t.componentType))return 'yes';const raw=String(t.suitableMaterials||'');if(/alle material/i.test(raw))return 'yes';const codes=new Set((String(t.isoGroups||'')+','+raw).split(/[,;|]/).map(v=>groups[v.trim().toUpperCase()]?v.trim().toUpperCase():materialGroup({title:v})).filter(Boolean));const g=materialGroup(m);if(g&&codes.size)return codes.has(g)?'yes':'no';const specified=raw.split(/[,;|]/).map(norm).filter(Boolean);if(!specified.length)return 'unknown';if(!m)return 'unknown';const terms=[m.title,m.grade,m.materialGroup,groups[g]].map(norm).filter(Boolean);return specified.some(v=>terms.some(t=>t===v||t.includes(v)))?'yes':(g?'no':'unknown')}
function name(t,p={}){const d=num(t.diameter),size=d===null?'':(p.diameterStyle==='plain'?'':p.diameterStyle==='word'?'Durchmesser ':'Ø')+String(d).replace('.',',');const tokens={type:t.subtype||t.componentType||'',diameter:size,interface:['Maschinenkegel','ER-Spannsystem'].includes(t.inKind)?t.inSize||t.interface||'':t.interface||'',variant:t.variant||''};return (p.order||'diameter,type,interface,variant').split(',').map(k=>tokens[k.trim()]).filter(Boolean).join(' ').trim()}
function missing(t){const e=[];if(!roles.includes(t.role))return ['Rolle fehlt'];if(t.role==='Messmittel')return ['Messmittel ist keine Montagekomponente'];if(!kinds.includes(t.inKind))e.push('„Passt in“: Anschlussart fehlt');if(!String(t.inSize??'').trim())e.push('„Passt in“: Größe / Kennung fehlt');if(t.inKind==='Zylinderschaft'){if(!(num(t.inSize)>0))e.push('Schaftdurchmesser fehlt');if(!['glatt','Weldon'].includes(t.shaftType))e.push('Schafttyp fehlt')}
if(!['Schneidwerkzeug','Wendeschneidplatte','Zubehör'].includes(t.role)){if(!systems.includes(t.system))e.push('Aufnahmesystem fehlt');if(!kinds.includes(t.outKind))e.push('„Nimmt auf“: Anschlussart fehlt');if(t.outKind==='Zylinderschaft'){if(!(num(t.minDiameter)>0)||!(num(t.maxDiameter)>0))e.push('Aufnahme-/Spannbereich fehlt');else if(Number(t.minDiameter)>Number(t.maxDiameter))e.push('Spannbereich ist vertauscht');if(!['glatt','Weldon','glatt,Weldon'].includes(t.acceptShaft))e.push('Zulässiger Schafttyp fehlt')}else if(!String(t.outSize??'').trim())e.push('„Nimmt auf“: Größe / Kennung fehlt')}
if(t.system==='Spannzangenfutter'&&t.outKind!=='ER-Spannsystem')e.push('Spannzangenfutter muss ein ER-Spannsystem aufnehmen');if(['Schrumpffutter','Hydrodehnspannfutter','Weldon','Spannzange','Reduzierhülse'].includes(t.system)&&t.outKind!=='Zylinderschaft')e.push(t.system+' muss einen Zylinderschaft aufnehmen');if(['Schrumpffutter','Hydrodehnspannfutter','Weldon'].includes(t.system)&&num(t.minDiameter)!==num(t.maxDiameter))e.push(t.system+': Nennaufnahme muss exakt angegeben sein (Min = Max)');if(t.system==='Schrumpffutter'&&t.acceptShaft!=='glatt')e.push('Schrumpffutter: glatten Schaft festlegen');if(t.system==='Weldon'&&t.acceptShaft!=='Weldon')e.push('Weldon: Weldon-Schaft festlegen');if(t.system==='Spannzange'&&(t.role!=='Spannmittel'||t.inKind!=='ER-Spannsystem'))e.push('Spannzange braucht Rolle Spannmittel und ER-Eingang');if(t.role==='Wendeschneidplatte'&&t.inKind!=='Plattenaufnahme')e.push('Wendeschneidplatte braucht Plattenform und Größe');if(t.role==='Plattenhalter'&&(t.system!=='Plattenhalter'||t.outKind!=='Plattenaufnahme'))e.push('Plattenhalter braucht Plattenaufnahme');if(num(t.plateSeats)!==null&&(!Number.isInteger(num(t.plateSeats))||num(t.plateSeats)<1))e.push('Plattensitze müssen eine ganze Zahl ab 1 sein');if(num(t.diameter)!==null&&num(t.diameter)<=0)e.push('Durchmesser muss positiv sein');if(num(t.projection)!==null&&num(t.projection)<0)e.push('Längenbeitrag darf nicht negativ sein');return e}
function fit(up,t){const e=missing(t);if(e.length)return {ok:false,unknown:true,reason:e.join(' · ')};if(!up)return {ok:false,unknown:true,reason:'Maschine / Spindelanschluss fehlt'};if(up.outKind!==t.inKind)return {ok:false,reason:t.system==='Spannzange'?'Spannzange passt nicht in '+(up.system||up.outKind):'Anschlussarten passen nicht: '+up.outKind+' → '+t.inKind};if(t.inKind==='ER-Spannsystem'&&(up.system!=='Spannzangenfutter'||t.system!=='Spannzange'))return {ok:false,reason:'ER-Futter nimmt nur die passende ER-Spannzange auf'};
if(t.inKind==='Zylinderschaft'){const d=num(t.inSize),lo=num(up.minDiameter),hi=num(up.maxDiameter);if(lo===null||hi===null||!up.acceptShaft)return {ok:false,unknown:true,reason:'Aufnahmebereich oder Schafttyp am vorherigen Teil fehlt'};if(d<lo||d>hi)return {ok:false,reason:'Schaft Ø'+d+' liegt außerhalb '+lo+'–'+hi+' mm'};if(!String(up.acceptShaft).split(',').includes(t.shaftType))return {ok:false,reason:'Schafttyp '+t.shaftType+' ist nicht zulässig'};}else if(!exact(up.outSize))return {ok:false,unknown:true,reason:'Größe / Kennung am vorherigen Teil fehlt'};else if(exact(up.outSize)!==exact(t.inSize))return {ok:false,reason:'Größe / Kennung passt nicht: '+up.outSize+' ≠ '+t.inSize};if(t.inKind==='Plattenaufnahme'&&t.role!=='Wendeschneidplatte')return {ok:false,reason:'Plattenhalter nimmt nur eine passende Wendeschneidplatte auf'};return {ok:true,reason:'Anschlussdaten passen'}}
function machineFor(db,a){if(a.machineId)return (db.machines||[]).find(x=>x.id===a.machineId);const matches=(db.machines||[]).filter(x=>a.machine&&x.title===a.machine);return matches.length===1?matches[0]:null}
function connection(m,first){
 const spindle=m?.spindle?{outKind:'Maschinenkegel',outSize:m.spindle,system:'Maschinenspindel'}:null;
 const turret=m?.turret?{outKind:'Vierkantschaft',outSize:m.turret,system:'Werkzeugrevolver'}:null;
 if(first?.inKind==='Vierkantschaft'&&turret)return turret;
 return spindle||turret;
}
function chain(db,a){
 const m=machineFor(db,a),components=Array.isArray(a.components)?a.components:[],tools=db.tools||[];
 let up=connection(m,tools.find(t=>t.id===components[0]?.id)),issue=!up?'Maschine / Spindel- oder Revolveranschluss fehlt':'',unknown=!up;
 const rows=[],seen=new Set();
 for(const c of components){
  const t=tools.find(x=>x.id===c.id),qty=num(c.qty);
  let result=t?fit(up,t):{ok:false,unknown:true,reason:'Komponente fehlt'};
  if(!Number.isSafeInteger(qty)||qty<1)result={ok:false,reason:'Ungültige Komponentenmenge'};
  else if(seen.has(c.id))result={ok:false,reason:'Komponente doppelt in derselben Kette'};
  else if(qty!==1&&t?.role!=='Wendeschneidplatte')result={ok:false,reason:'Pro Anschluss ist genau eine Komponente zulässig'};
  else if(t?.role==='Wendeschneidplatte'&&qty!==Number(up?.plateSeats||1)&&result.ok)result={ok:false,reason:'Plattensitze vollständig bestücken ('+Number(up?.plateSeats||1)+' Stück)'};
  seen.add(c.id);rows.push({part:t,...result});if(!result.ok&&!issue){issue=result.reason;unknown=!!result.unknown}up=t||null;
 }
 const complete=!issue&&['Schneidwerkzeug','Wendeschneidplatte'].includes(rows.at(-1)?.part?.role);
 return {ok:!issue,unknown,reason:issue||(!complete?'Anschlusskette noch nicht vollständig':'Anschlussdaten geprüft'),complete,rows,up,machine:m};
}
function candidate(db,a,t,quantity=1){
 const qty=num(quantity);
 if(!Number.isSafeInteger(qty)||qty<1)return {ok:false,reason:'Menge muss eine ganze Zahl ab 1 sein'};
 if((a.components||[]).some(p=>p.id===t.id))return {ok:false,reason:'Einzelteil bereits in dieser Kette. Zum Ändern zuerst vom Kettenende entfernen.'};
 const c=chain(db,a);if(!c.ok)return {ok:false,unknown:c.unknown,reason:'Vorhandene Kette zuerst prüfen: '+c.reason};
 if(c.complete)return {ok:false,reason:'Kette endet bereits am Schneidwerkzeug. Letztes Teil zuerst entfernen.'};
 const up=c.rows.length?c.up:connection(c.machine,t),r=fit(up,t);
 if(r.ok&&qty!==1&&t.role!=='Wendeschneidplatte')return {ok:false,reason:'Pro Anschluss ist genau eine Komponente zulässig'};
 if(r.ok&&t.role==='Wendeschneidplatte'&&qty!==Number(up.plateSeats||1))return {ok:false,reason:'Plattensitze vollständig bestücken ('+Number(up.plateSeats||1)+' Stück)'};
 return r;
}
function allocation(db,id){
 return (db.toolassemblies||[]).reduce((n,a)=>n+(Array.isArray(a.components)?a.components:[]).filter(p=>p.id===id).reduce((m,p)=>{const q=num(p.qty);return m+(Number.isSafeInteger(q)&&q>0?q:0)},0),0);
}
function balance(db,t){
 const total=num(t.qty),valid=Number.isSafeInteger(total)&&total>=0,used=allocation(db,t.id);
 return {total:valid?total:null,used,free:valid?Math.max(0,total-used):null,short:valid?Math.max(0,used-total):0};
}
function pick(db,a,t,qty){
 const fit=candidate(db,a,t,qty);if(!fit.ok)return fit;
 const free=balance(db,t).free;
 if(free===null)return {ok:false,unknown:true,reason:'Bestand unbekannt. Zuerst Gesamtbestand erfassen.'};
 if(free<num(qty))return {ok:false,reason:free===0?'Kein freier Bestand':'Nur '+free+' Stück frei'};
 return fit;
}
function readiness(db,a){
 if(a.status==='Gesperrt')return {ok:false,reason:'Komplettwerkzeug ist gesperrt.'};
 const c=chain(db,a);if(!c.complete)return {ok:false,reason:c.reason};
 for(const {part} of c.rows){const b=balance(db,part);if(b.total===null||b.short>0)return {ok:false,reason:(part.number||part.title||'Einzelteil')+': '+(b.total===null?'Bestand unbekannt':'Bestand reicht nicht für alle Zusammenbauten')};}
 return {ok:true,reason:'Anschlüsse und Bestand geprüft'};
}
function assignment(db,a,p){
 const ready=readiness(db,a);if(!ready.ok)return ready;
 if(!p)return ready;
 const m=machineFor(db,p);if(!m)return {ok:false,reason:'Dem Arbeitsgang zuerst eindeutig eine Maschine zuweisen.'};
 if(m.id!==machineFor(db,a)?.id)return {ok:false,reason:'Arbeitsgang und Komplettwerkzeug sind für unterschiedliche Maschinen geplant.'};
 return ready;
}
function assemblyName(db,a,p={}){const c=chain(db,a);return [connection(c.machine,c.rows[0]?.part)?.outSize,...c.rows.map(r=>r.part?name({...r.part,inKind:'',interface:r.part.inKind==='Maschinenkegel'?(r.part.outKind==='ER-Spannsystem'?r.part.outSize:''):r.part.inKind==='ER-Spannsystem'?r.part.inSize:r.part.interface,subtype:r.part.toolKind||r.part.subtype||r.part.system||r.part.role,diameter:r.part.diameter??(r.part.minDiameter===r.part.maxDiameter?r.part.maxDiameter:null)},{...p,order:'interface,type,diameter,variant'}):'Komponente fehlt')].filter(Boolean).join(' · ')}
function stickout(t,value){
 const v=num(value),L=num(t?.totalLength);if(value===''||value===null||value===undefined)return null;
 if(!t||t.role!=='Schneidwerkzeug'||t.inKind!=='Zylinderschaft')return 'Ausspannlänge ist nur für ein eingespanntes Schaftwerkzeug vorgesehen.';
 if(!(v>0))return 'Eine Ausspannlänge größer als 0 mm eingeben oder das Feld leeren.';
 if(L>0&&v>=L)return 'Ausspannlänge muss kleiner als die Werkzeuglänge ('+String(L).replace('.',',')+' mm) sein.';
 return null;
}
function length(db,a){
 const parts=(a.components||[]).map(c=>(db.tools||[]).find(t=>t.id===c.id)),so=num(a.stickout),last=parts.at(-1);
 const val=t=>{if(!t)return null;const pr=num(t.projection),L=num(t.totalLength);
  if(t===last&&so>0&&t.role==='Schneidwerkzeug')return L>0?Math.min(so,L):so;
  // Spannzange oder Reduzierhülse sitzt im Futter und verlängert nicht; ohne Angabe zählt sie mit 0 mm
  if(pr===null&&t.role==='Spannmittel')return 0;
  if(pr===null||pr<0)return null;
  if(t.role==='Schneidwerkzeug'&&t.inKind==='Zylinderschaft'&&(pr<=0||(L>0&&pr>=L)))return null;
  return pr;
 };
 const values=parts.map(val),known=values.filter(v=>v!==null),total=Number(known.reduce((n,v)=>n+v,0).toFixed(4));
 return {value:parts.length&&known.length===parts.length?total:null,known:total,missing:parts.length-known.length};
}
// Wendeschneidplatte: Standzeit gilt je Schneidecke, die Platte ist erst nach allen Ecken verbraucht
function edges(t){const e=num(t&&t.edges);return t&&t.role==='Wendeschneidplatte'&&Number.isSafeInteger(e)&&e>=1&&e<=20?e:1}
function lifePerPiece(t,override){const l=num(override)>0?num(override):num(t&&t.life);return l>0?l*edges(t):null}
const api={edges,lifePerPiece,groups,roles,kinds,systems,num,norm,search,isCutting,materialGroup,suitability,name,missing,fit,chain,candidate,machineFor,connection,assemblyName,length,stickout,allocation,balance,pick,readiness,assignment};if(typeof module!=='undefined')module.exports=api;root.CncTooling=api;
})(typeof window!=='undefined'?window:globalThis);
