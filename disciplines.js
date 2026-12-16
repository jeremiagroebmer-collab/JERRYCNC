(function(root){'use strict';
const names={cnc:'CNC & 3D-Druck',printing:'3D-Druck'};
// CNC und 3D-Druck sind seit Ende 2026 ein gemeinsamer Bereich. Alte Daten mit getrennten Fachrichtungen führt merge() zusammen.
function active(db){return 'cnc'}
function bare(db,keys){return Object.fromEntries(keys.map(k=>[k,db[k]||[]]))}
function switchTo(db,target,keys){if(!names[target])throw Error('Unbekannte Fachrichtung.');const from=active(db);if(target===from)return db;const others={...(db._disciplines||{})};const next=others[target]||Object.fromEntries(keys.map(k=>[k,[]]));delete others[target];others[from]=bare(db,keys);return {...bare(next,keys),_discipline:target,_disciplines:others}}
function scopeFromCode(raw,base){return 'cnc'}
function activeFromUrl(url){return 'cnc'}
function safePhoto(s){return typeof s==='string'&&s.length<900000&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)?s:''}
// Getrennte Fachrichtungen zu einem Datenbestand zusammenführen. Doppelte IDs bekommen eine neue ID, Verweise im selben Bereich werden angepasst.
// Kunden, Lieferanten und Mitarbeiter mit gleichem Namen werden nicht doppelt angelegt. Einstellungen mit gleicher ID behält der Hauptbereich.
function merge(db,keys){
 const areas=db&&db._disciplines;
 if(!areas||typeof areas!=='object'||Array.isArray(areas)){if(db&&(db._disciplines!==undefined||(db._discipline&&db._discipline!=='cnc'))){const out={...db};delete out._disciplines;out._discipline='cnc';return {db:out,changed:true,moved:0}}return {db,changed:false,moved:0}}
 const out={...db};keys.forEach(k=>out[k]=Array.isArray(db[k])?[...db[k]]:[]);
 const norm=v=>String(v||'').trim().toLowerCase().replace(/\s+/g,' ');
 const SAME={customers:'title',suppliers:'title',employees:'title'};
 const ids=new Set(),nums=new Set(),byName={};
 const note=(k,r)=>{if(!r||typeof r!=='object')return;if(r.id)ids.add(String(r.id));if(r.number)nums.add(k+'|'+String(r.number).toUpperCase());if(SAME[k]&&r[SAME[k]])(byName[k]=byName[k]||new Map()).set(norm(r[SAME[k]]),r.id)};
 keys.forEach(k=>out[k].forEach(r=>note(k,r)));
 let moved=0;
 for(const [scope,area] of Object.entries(areas)){
  if(!area||typeof area!=='object')continue;
  const ren={},skip=new Set();
  keys.forEach(k=>(Array.isArray(area[k])?area[k]:[]).forEach(r=>{if(!r||typeof r!=='object'||!r.id)return;const id=String(r.id);
   const same=SAME[k]&&r[SAME[k]]&&byName[k]&&byName[k].get(norm(r[SAME[k]]));
   if(same){skip.add(id);if(same!==id)ren[id]=same;return}
   if(k==='settings'&&ids.has(id)){skip.add(id);return}
   if(ids.has(id)){let n=id+'-'+scope,i=2;while(ids.has(n))n=id+'-'+scope+(i++);ren[id]=n;ids.add(n)}}));
  let json=JSON.stringify(Object.fromEntries(keys.map(k=>[k,Array.isArray(area[k])?area[k]:[]])));
  for(const [a,b] of Object.entries(ren))json=json.split(JSON.stringify(a)).join(JSON.stringify(b));
  const data=JSON.parse(json),renamedBack=Object.fromEntries(Object.entries(ren).map(([a,b])=>[b,a]));
  keys.forEach(k=>data[k].forEach(r=>{if(!r||typeof r!=='object')return;const orig=renamedBack[r.id]||r.id;if(skip.has(String(orig)))return;
   if(r.number){const key=k+'|'+String(r.number).toUpperCase();if(nums.has(key)){const base=String(r.number)+(scope==='printing'?'-3D':'-CNC');let n=base,i=2;while(nums.has(k+'|'+n.toUpperCase()))n=base+'-'+(i++);r.number=n}}
   note(k,r);out[k].push(r);moved++}));
 }
 delete out._disciplines;out._discipline='cnc';return {db:out,changed:true,moved};
}
const api={names,active,bare,switchTo,scopeFromCode,activeFromUrl,safePhoto,merge};if(typeof module!=='undefined')module.exports=api;root.CncDisciplines=api;
})(typeof window!=='undefined'?window:globalThis);
