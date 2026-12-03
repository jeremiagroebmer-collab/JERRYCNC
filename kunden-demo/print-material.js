(function(root){
  'use strict';
  const num=v=>typeof v==='number'||(typeof v==='string'&&v.trim()) ? (Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null) : null;
  const norm=s=>String(s||'').trim().normalize('NFKC').toLocaleLowerCase('de');
  const idOk=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id);
  const titleOf=m=>String(m.title||'').trim();
  const isPrint=m=>m.materialCategory==='printing'||(!m.materialCategory&&!/isopropanol|reiniger|nitro|schmier/i.test(titleOf(m))&&(/filament|resin|\b(PLA|PETG|ABS|ASA|TPU|PC|PVA|PA|BC|BVA|DPU)\b/i.test(titleOf(m))||Boolean(m.polymer)));
  const isMetal=m=>!isPrint(m)&&m.materialCategory!=='supplies'&&!/isopropanol|reiniger|schmier|kühl|nitro/i.test(titleOf(m));
  function choices(materials,cat){
    const printable=materials.filter(m=>m&&(cat==='metal'?isMetal(m):isPrint(m))&&idOk(m.id)&&titleOf(m)&&titleOf(m).length<=120);
    const count=new Map();for(const m of printable){const k=norm(titleOf(m));count.set(k,(count.get(k)||0)+1);}
    const used=new Set();
    return printable.flatMap(m=>{
      if(used.has(m.id))return [];
      used.add(m.id);
      const name=titleOf(m), label=count.get(norm(name))>1?(name.slice(0,93)+' · '+String(m.number||m.id).trim().slice(0,24)):name;
      return [{id:m.id,label}];
    }).sort((a,b)=>a.label.localeCompare(b.label,'de'));
  }
  function bindInput(input,list,options){
    list.replaceChildren(...options.map(m=>{const el=document.createElement('option');el.value=m.label;return el;}));
    return ()=>{const matches=options.filter(m=>norm(m.label)===norm(input.value));return matches.length===1?matches[0].id:'';};
  }
  function resolve(materials,id,label,cat){
    if(!label)return {kind:'open',label:''};
    const options=choices(materials,cat);
    const match=options.find(o=>o.id===id);
    return match?{kind:'known',label:match.label,material:materials.find(m=>m.id===match.id)}:{kind:'new',label};
  }
  function status(material,need,freeOverride){
    if(!material)return {key:'new',label:'Neues Material'};
    const stock=num(material.qty),reserved=num(material.reserved)??0;
    const free=freeOverride===undefined?(stock===null?null:Math.max(0,stock-reserved)):num(freeOverride);
    const required=num(need);
    if(free===null)return {key:'unknown',label:'Bestand unbekannt',free,required};
    if(free<=0&&required!==0)return {key:'empty',label:'Kein Material verfügbar',free,required};
    if(required===null)return {key:'pending',label:'Bedarf noch offen',free,required};
    if(free+1e-9<required)return {key:'low',label:'Zu wenig Material',free,required};
    return {key:'enough',label:'Genug Material',free,required};
  }
  const api={choices,bindInput,resolve,status,norm,isPrint};
  if(typeof module!=='undefined')module.exports=api;
  root.CncPrintMaterial=api;
})(typeof window!=='undefined'?window:globalThis);
