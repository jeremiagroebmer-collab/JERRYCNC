// Druckgruppen: offene Druckaufträge mit gleichem Material und gleicher Farbe gehören auf dieselbe Druckplatte.
// Reine Logik ohne Oberfläche, damit sie im Test und in der App gleich rechnet.
(function(root){
  'use strict';
  // Farbwörter auf Deutsch, Englisch und Italienisch → ein Name. Die Kundenseite schreibt „Farbe: Rot“, „colour: Red“ oder „colore: Rosso“.
  const COLORS=[
    ['Schwarz',['schwarz','black','nero']],['Weiß',['weiß','weiss','white','bianco']],['Grau',['grau','grey','gray','grigio']],
    ['Silber',['silber','silver','argento']],['Rot',['rot','red','rosso']],['Blau',['blau','blue','blu']],['Grün',['grün','gruen','green','verde']],
    ['Gelb',['gelb','yellow','giallo']],['Orange',['orange','arancione']],['Lila',['lila','violett','purple','viola']],['Pink',['pink','rosa']],
    ['Braun',['braun','brown','marrone']],['Beige',['beige']],['Gold',['gold','oro']],['Transparent',['transparent','klar','clear','trasparente']],
    ['Holzoptik',['holzoptik','holz','wood','legno']],['Marmor',['marmor','marble','marmo']]
  ];
  const KEYS={Schwarz:'schwarz',Weiß:'weiss',Grau:'grau',Silber:'silber',Rot:'rot',Blau:'blau',Grün:'gruen',Gelb:'gelb',Orange:'orange',Lila:'lila',Pink:'pink',Braun:'braun',Beige:'beige',Gold:'gold',Transparent:'transparent',Holzoptik:'holz',Marmor:'marmor'};
  const low=s=>String(s||'').normalize('NFKC').toLocaleLowerCase('de');
  const words=s=>low(s).split(/[^a-zäöüß]+/).filter(Boolean);
  function colorName(text){
    const w=words(text);
    for(const [name,alts] of COLORS)if(alts.some(a=>w.includes(a)))return name;
    return null;
  }
  // Grundwerkstoff aus Bezeichnung oder Polymer-Feld: „PETG schwarz 1,75 mm“ → PETG, „ABS-Like Resin“ → Harz.
  function polymerName(text){
    const t=String(text||'');
    if(/resin|harz|resina/i.test(t))return 'Harz';
    for(const p of ['PETG','PLA','ASA','ABS','TPU','PVA','HIPS','PC'])if(new RegExp('(^|[^A-Za-z])'+p+'([^A-Za-z]|$)','i').test(t))return p;
    if(/(^|[^A-Za-z])PA\d*([^A-Za-z]|$)|nylon/i.test(t))return 'PA';
    return null;
  }
  function orderColor(o,mat){
    if(o?.estimateInvalid)return null;
    if(o?.inquiryEstimate?.color)return colorName(o.inquiryEstimate.color);
    const r=/(?:farbe|colou?r|colore)\s*:\s*([^\n,.;()]+)/i.exec(String(o&&o.notes||''));
    return (r&&colorName(r[1]))||colorName(o&&o.color)||(mat&&(colorName(mat.color)||colorName(mat.title)))||null;
  }
  function orderPolymer(o,mat){
    return (mat&&(polymerName(mat.polymer)||polymerName(mat.title)))||polymerName(o&&o.material)||null;
  }
  function gramsEach(o){
    if(o?.estimateInvalid)return null;
    const e=o?.inquiryEstimate;
    if(e)return e.quantity===Number(o.qty)&&Number.isSafeInteger(e.totalGrams)&&e.totalGrams>0?e.totalGrams/e.quantity:null;
    const r=/(?:ca\.|approx\.|circa)\s*(\d+(?:[.,]\d+)?)\s*g\s*(?:je Teil|per part|per pezzo)/i.exec(String(o&&o.notes||''));
    const g=r?Number(r[1].replace(',','.')):NaN;return g>0?g:null;
  }
  // orders: alle Aufträge; materials: Lager; ready(o): darf in eine Gruppe (offen, Druck, noch nicht versendet).
  function groups(orders,materials,ready){
    const byId=new Map((materials||[]).map(m=>[m&&m.id,m]));
    const map=new Map();
    for(const o of orders||[]){
      if(!o||!ready(o)||o.estimateInvalid)continue;
      const mat=o.quoteMaterialId?byId.get(o.quoteMaterialId):null,polymer=orderPolymer(o,mat),color=orderColor(o,mat);
      if(!polymer||!color)continue;
      if(o.inquiryEstimate){
        const known=mat&&colorName([mat.color,mat.colour,mat.farbe,mat.title,mat.spec].join(' '));
        if((known&&known!==color)||polymer!==o.inquiryEstimate.material)continue;
      }
      const key=polymer+'|'+color;
      if(!map.has(key))map.set(key,{key,polymer,color,colorKey:KEYS[color],orders:[],grams:0,gramsKnown:0});
      const g=map.get(key),each=gramsEach(o);
      g.orders.push(o);
      if(each!==null){g.grams+=each*(Number(o.qty)||1);g.gramsKnown++}
    }
    return [...map.values()].filter(g=>g.orders.length>1).map(g=>({...g,grams:Math.round(g.grams),allGrams:g.gramsKnown===g.orders.length}))
      .sort((a,b)=>b.orders.length-a.orders.length||a.key.localeCompare(b.key,'de'));
  }
  function groupOf(order,list){return (list||[]).find(g=>g.orders.includes(order))||null}
  const api={COLORS,KEYS,colorName,polymerName,orderColor,orderPolymer,gramsEach,groups,groupOf};
  if(typeof module!=='undefined')module.exports=api;
  root.CncDruckgruppen=api;
})(typeof window!=='undefined'?window:globalThis);
