const title=m=>String(m.title||'').trim();
const fold=s=>String(s||'').trim().normalize('NFKC').toLocaleLowerCase('de');
export function publicMaterials(snapshot) {
  const arr = [snapshot?.materials,snapshot?._disciplines?.printing?.materials,snapshot?._disciplines?.cnc?.materials].flatMap(a=>Array.isArray(a)?a:[]);
  const unique=new Map();
  for(const m of arr){
    if (!m || typeof m.id!=='string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(m.id) || !title(m) || title(m).length>120)continue;
    const printable=m.materialCategory==='printing'||(!m.materialCategory&&!/isopropanol|reiniger|nitro|schmier/i.test(title(m))&&(/filament|resin|\b(PLA|PETG|ABS|ASA|TPU|PC|PVA|PA|BC|BVA|DPU)\b/i.test(title(m))||Boolean(m.polymer)));
    if(printable&&!unique.has(m.id))unique.set(m.id,m);
  }
  const counts=new Map();
  for(const m of unique.values()){const key=fold(title(m));counts.set(key,(counts.get(key)||0)+1);}
  return Array.from(unique.values(),m=>({id:m.id,label:counts.get(fold(title(m)))>1?title(m).slice(0,93)+' · '+String(m.number||m.id).trim().slice(0,24):title(m)})).sort((a,b)=>a.label.localeCompare(b.label,'de'));
}
