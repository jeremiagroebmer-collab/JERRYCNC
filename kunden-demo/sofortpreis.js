/* Rohling Sofortpreis: aus einer STL-Datei eine grobe Preisspanne für den 3D-Druck schätzen.
   Die Datei wird nur im Browser gelesen und nicht hochgeladen. Alle Preise unten sind RICHTWERTE und müssen vor dem Start mit den echten Kosten abgeglichen werden. */
(function(root){
'use strict';
const PREIS={
 // Dichte g/cm³ und Materialpreis € pro Gramm (Richtwerte)
 materials:{pla:{d:1.24,eurG:0.025},petg:{d:1.27,eurG:0.028},abs:{d:1.04,eurG:0.03},asa:{d:1.07,eurG:0.035},tpu:{d:1.21,eurG:0.06}},
 defaultMaterial:'petg',
 fill:0.35,          // Anteil des Volumens, der wirklich gedruckt wird (Wände plus Füllung)
 gramsPerHour:10,    // Druckgeschwindigkeit in Gramm pro Stunde
 machineHour:2.5,    // Maschinenkosten pro Druckstunde in €
 labourHour:25,      // eure Arbeitsstunde in € (Vorbereiten, Nacharbeit, Kontrolle, Verpacken)
 jobMinutes:30,      // Arbeit je Auftrag: Datei prüfen, slicen, Drucker vorbereiten, verpacken
 pieceMinutes:1,     // Arbeit je Teil: entnehmen und kontrollieren
 pieceMinutesPer100mm:4, // dazu je 100 mm der längsten Seite: Stützen entfernen, nacharbeiten
 minJob:15,          // Mindestpreis je Auftrag in €
 spread:0.3,         // Spanne nach oben und unten
 maxSizeMm:300,      // grobe Grenze des Druckraums
 maxBytes:25*1024*1024
};
function parse(buf){
 const u8=buf instanceof Uint8Array?buf:new Uint8Array(buf);
 if(u8.byteLength>PREIS.maxBytes)throw Error('Die Datei ist größer als 25 MB. Schick sie uns später direkt, dann schätzen wir persönlich.');
 if(u8.byteLength<84&&!/^\s*solid/i.test(new TextDecoder('latin1').decode(u8.subarray(0,10))))throw Error('Das ist keine STL-Datei.');
 const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);
 if(u8.byteLength>=84){const n=dv.getUint32(80,true);if(n>0&&84+50*n===u8.byteLength){const v=new Float32Array(n*9);for(let i=0;i<n;i++){const o=84+i*50+12;for(let j=0;j<9;j++)v[i*9+j]=dv.getFloat32(o+j*4,true)}return v}}
 const txt=new TextDecoder('latin1').decode(u8),out=[],re=/\bvertex\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)(?=\s|$)/gi;let m;
 if(!/^\s*solid\b/i.test(txt)||! /\bendsolid\b/i.test(txt))throw Error('Das ist keine gültige STL-Datei.');
 while((m=re.exec(txt)))out.push(+m[1],+m[2],+m[3]);
 if(out.length<9||out.length%9||out.length/9!==(txt.match(/\bendfacet\b/gi)||[]).length)throw Error('Das ist keine gültige STL-Datei.');
 return Float32Array.from(out);
}
// Jede Kante einer geschlossenen, orientierten Oberfläche kommt in beiden Richtungen genau einmal vor.
// Indizes und sortierte Zahlen statt Millionen kurzer Strings, auch bei großen Binärdateien.
function checkEdges(v){
 const n=v.length/3,cap=2**Math.ceil(Math.log2(n*2)),slots=new Uint32Array(cap);
 const bits=new Uint32Array(v.buffer,v.byteOffset,v.length),edges=new Float64Array(n);
 const invalid=()=>{throw Error('Die STL hat offene oder fehlerhafte Flächen. Bitte das Modell prüfen oder persönlich anfragen.')};
 function vertex(i){
  let k=0;
  for(let a=0;a<3;a++)k=Math.imul(k^(v[i+a]===0?0:bits[i+a]),16777619);
  k=Math.imul(k^(k>>>16),0x45d9f3b);k=(k^(k>>>16))&(cap-1);
  while(slots[k]){
   const j=slots[k]-1;
   if(v[i]===v[j]&&v[i+1]===v[j+1]&&v[i+2]===v[j+2])return j/3;
   k=(k+1)&(cap-1);
  }
  slots[k]=i+1;return i/3;
 }
 const edge=(a,b)=>a<b?(a*n+b)*2:(b*n+a)*2+1;
 for(let i=0;i<v.length;i+=9){
  const a=vertex(i),b=vertex(i+3),c=vertex(i+6);
  if(a===b||b===c||a===c)invalid();
  edges[i/3]=edge(a,b);edges[i/3+1]=edge(b,c);edges[i/3+2]=edge(c,a);
 }
 edges.sort();
 for(let i=0;i<n;i+=2)if(edges[i]%2||edges[i+1]!==edges[i]+1)invalid();
}
// Ursprung in die Nähe des Bauteils verschieben, um Rundungsfehler bei großen CAD-Koordinaten zu vermeiden.
function measure(v){
 if(!v||v.length<36||v.length%9)throw Error('Das ist keine gültige STL-Datei.');
 if(!(v instanceof Float32Array))v=Float32Array.from(v);
 let vol=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<v.length;i+=9){
  const ax=v[i]-v[0],ay=v[i+1]-v[1],az=v[i+2]-v[2],bx=v[i+3]-v[0],by=v[i+4]-v[1],bz=v[i+5]-v[2],cx=v[i+6]-v[0],cy=v[i+7]-v[1],cz=v[i+8]-v[2];
  vol+=(ax*(by*cz-bz*cy)-ay*(bx*cz-bz*cx)+az*(bx*cy-by*cx))/6;
  for(let k=0;k<9;k++){const a=k%3,x=v[i+k];if(x<min[a])min[a]=x;if(x>max[a])max[a]=x}
 }
 if(!Number.isFinite(vol)||!Number.isFinite(min[0]))throw Error('Die Datei enthält ungültige Zahlen.');
 checkEdges(v);
 return {volumeMm3:Math.abs(vol),size:[max[0]-min[0],max[1]-min[1],max[2]-min[2]]};
}
function materialKey(text){
 const t=String(text||'').trim().toLowerCase();
 if(!t)return PREIS.defaultMaterial;
 const found=Object.keys(PREIS.materials).filter(k=>new RegExp('(?:^|[^a-z0-9])'+k+'(?=$|[^a-z0-9])').test(t));
 return found.length===1&&!/resin|harz|abs[- ]like|carbon|\bcf\b/.test(t)?found[0]:null;
}
function pickMaterial(text){return materialKey(text)||PREIS.defaultMaterial}
const roundDown=n=>n<100?Math.floor(n):Math.floor(n/5)*5,roundUp=n=>n<100?Math.ceil(n):Math.ceil(n/5)*5;
const de=(n,d=0)=>Number(n).toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d});
// Schätzt Preis aus Messwerten. quantity: Stückzahl, materialText: was der Kunde eingetragen hat
function estimate(m,quantity,materialText){
 const q=quantity==null||quantity===''?1:Number(quantity),key=materialKey(materialText),mat=PREIS.materials[key];
 if(!Number.isInteger(q)||q<1||q>1000)throw Error('Bitte eine ganze Stückzahl von 1 bis 1.000 eingeben.');
 if(!mat)throw Error('Für dieses Material kalkulieren wir persönlich. Du kannst die Anfrage ohne Richtpreis senden.');
 if(!m||!Number.isFinite(m.volumeMm3)||!Array.isArray(m.size)||m.size.length!==3||!m.size.every(x=>Number.isFinite(x)&&x>0))throw Error('Die Datei enthält ungültige Zahlen.');
 const warnings=[],cm3=m.volumeMm3/1000;
 if(cm3<0.05)throw Error('Das Teil ist zu klein oder die Datei ist keine geschlossene Form. Wir schätzen den Preis gern persönlich.');
 const big=Math.max(...m.size);
 if(big<2)warnings.push('Die Maße sind sehr klein. Vielleicht ist die Datei nicht in Millimetern.');
 if(big>PREIS.maxSizeMm)warnings.push('Das Teil ist größer als unser Druckraum (etwa '+PREIS.maxSizeMm+' mm). Wir melden uns mit einer Lösung.');
 const grams=cm3*mat.d*PREIS.fill,hours=grams/PREIS.gramsPerHour;
 const pieceMin=PREIS.pieceMinutes+Math.min(big,PREIS.maxSizeMm)/100*PREIS.pieceMinutesPer100mm,labourMin=PREIS.jobMinutes+pieceMin*q;
 const perPiece=grams*mat.eurG+hours*PREIS.machineHour;
 const total=Math.max(PREIS.minJob,perPiece*q+labourMin/60*PREIS.labourHour);
 const lo=roundDown(Math.max(PREIS.minJob,total*(1-PREIS.spread))),hi=Math.max(roundUp(total*(1+PREIS.spread)),lo+1);
 const out={ok:true,quantity:q,material:key.toUpperCase(),volumeCm3:Math.round(cm3*10)/10,size:m.size.map(x=>Number(x.toFixed(2))),grams:Math.round(grams),hours:Math.round(hours*10)/10,labourMin:Math.round(labourMin),min:lo,max:hi,warnings,
  gramsEach:Number(grams.toFixed(4)),totalGrams:Math.ceil(grams*q),totalHours:Number((hours*q).toFixed(2)),unitMin:Math.floor(lo*100/q)/100,unitMax:Math.ceil(hi*100/q)/100};
 out.text='Preisschätzung aus STL-Datei (Richtwert, netto, unverbindlich): ca. '+de(lo)+' bis '+de(hi)+' € für '+q+' Stück ('+out.material+', '+de(out.volumeCm3,1)+' cm³, '+out.size.join(' × ')+' mm, ca. '+out.grams+' g je Teil).';
 return out;
}
// Datei einlesen und schätzen. Wirft Fehler mit deutschem Text.
function fromBuffer(buf,quantity,materialText){
 if(buf.byteLength>PREIS.maxBytes)throw Error('Die Datei ist größer als 25 MB. Schick sie uns später direkt, dann schätzen wir persönlich.');
 return estimate(measure(parse(buf)),quantity,materialText);
}
// Nur Messwerte und Konfiguration wechseln die Seite. Keine STL und kein Preis aus dem Link.
const COLORS={schwarz:'Schwarz',weiss:'Weiß',grau:'Grau',rot:'Rot',blau:'Blau',gruen:'Grün',gelb:'Gelb',orange:'Orange'};
function metrics(m){
 if(!m||!Array.isArray(m.size)||m.size.length!==3||!m.size.every(x=>Number.isFinite(x)&&x>0)||!Number.isFinite(m.volumeMm3)||m.volumeMm3<=0||m.volumeMm3>m.size.reduce((a,b)=>a*b,1)*1.00001)throw Error('Die Datei enthält ungültige Zahlen.');
 if(Math.max(...m.size)>PREIS.maxSizeMm)throw Error('Dieses Teil ist größer als 300 mm. Bitte frage die Machbarkeit und den Preis persönlich an.');
 return {size:m.size.slice(),volumeMm3:m.volumeMm3};
}
function draftLink({title,art,qty,material,color,measure}){
 const m=metrics(measure);
 return 'anfrage.html?leistung=print&art='+encodeURIComponent(art)+'#druck='+encodeURIComponent(JSON.stringify({title,qty,material,color,m}));
}
function readDraft(hash){
 if(!hash||hash.length>3000||!hash.startsWith('#druck='))return null;
 try{
  const d=JSON.parse(decodeURIComponent(hash.slice(7)));
  if(!d||typeof d.title!=='string'||!d.title.trim()||!Number.isInteger(d.qty)||typeof d.material!=='string'||!Object.hasOwn(PREIS.materials,d.material.toLowerCase())||!Object.hasOwn(COLORS,d.color))return null;
  const m=metrics(d.m),est=estimate(m,d.qty,d.material);
  return {title:d.title.replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,120),m,color:d.color,est};
 }catch(_){return null}
}
// Lesbare, sprachunabhängige Zeile im bestehenden Beschreibungsfeld. Die Werkstatt rechnet selbst nach.
function printLine(m,qty,material,color){
 const e=estimate(metrics(m),qty,material);
 return ['STL/1',e.material,Object.hasOwn(COLORS,color)?color:'-',e.quantity+' Stk.',m.size.join(' × ')+' mm',m.volumeMm3+' mm³',e.min+'–'+e.max+' € netto'].join(' · ');
}
function readLine(text,qty,material){
 const line=String(text||'').split('\n',1)[0],fields=line.split(' · ');
 if(fields.length!==7||fields[0]!=='STL/1'||line.length>300||!Number.isInteger(qty)||!materialKey(material))return null;
 try{
  const size=fields[4].slice(0,-3).split(' × ').map(Number),volumeMm3=Number(fields[5].slice(0,-4));
  const m=metrics({size,volumeMm3}),color=fields[2];
  if(printLine(m,qty,material,color)!==line)return null;
  const e=estimate(m,qty,material);
  return {...e,color:COLORS[color]||'',description:String(text).slice(line.length).trim()};
 }catch(_){return null}
}
const api={PREIS,parse,measure,estimate,fromBuffer,pickMaterial,materialKey,metrics,COLORS,draftLink,readDraft,printLine,readLine};
if(typeof module!=='undefined')module.exports=api;
root.CncPreis=api;
})(typeof window!=='undefined'?window:globalThis);
