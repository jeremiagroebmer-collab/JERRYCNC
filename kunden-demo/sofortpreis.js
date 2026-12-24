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
 if(u8.byteLength<84&&!/^\s*solid/i.test(new TextDecoder('latin1').decode(u8.subarray(0,10))))throw Error('Das ist keine STL-Datei.');
 const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);
 if(u8.byteLength>=84){const n=dv.getUint32(80,true);if(n>0&&84+50*n===u8.byteLength){const v=new Float32Array(n*9);for(let i=0;i<n;i++){const o=84+i*50+12;for(let j=0;j<9;j++)v[i*9+j]=dv.getFloat32(o+j*4,true)}return v}}
 const txt=new TextDecoder('latin1').decode(u8),out=[],re=/vertex\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)/g;let m;
 while((m=re.exec(txt)))out.push(+m[1],+m[2],+m[3]);
 if(out.length<9||out.length%9)throw Error('Das ist keine gültige STL-Datei.');
 return Float32Array.from(out);
}
// Volumen (mm³) über vorzeichenbehaftete Tetraeder, Maße (mm) über den Quader um alle Punkte
function measure(v){
 let vol=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<v.length;i+=9){
  const ax=v[i],ay=v[i+1],az=v[i+2],bx=v[i+3],by=v[i+4],bz=v[i+5],cx=v[i+6],cy=v[i+7],cz=v[i+8];
  vol+=(ax*(by*cz-bz*cy)-ay*(bx*cz-bz*cx)+az*(bx*cy-by*cx))/6;
  for(let k=0;k<9;k++){const a=k%3,x=v[i+k];if(x<min[a])min[a]=x;if(x>max[a])max[a]=x}
 }
 if(!Number.isFinite(vol)||!Number.isFinite(min[0]))throw Error('Die Datei enthält ungültige Zahlen.');
 return {volumeMm3:Math.abs(vol),size:[max[0]-min[0],max[1]-min[1],max[2]-min[2]]};
}
function pickMaterial(text){const t=String(text||'').toLowerCase();for(const k of Object.keys(PREIS.materials))if(t.includes(k))return k;return PREIS.defaultMaterial}
const roundDown=n=>n<100?Math.floor(n):Math.floor(n/5)*5,roundUp=n=>n<100?Math.ceil(n):Math.ceil(n/5)*5;
const de=(n,d=0)=>Number(n).toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d});
// Schätzt Preis aus Messwerten. quantity: Stückzahl, materialText: was der Kunde eingetragen hat
function estimate(m,quantity,materialText){
 const q=Math.max(1,Math.min(1000,Math.round(Number(quantity)||1))),key=pickMaterial(materialText),mat=PREIS.materials[key];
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
 const out={ok:true,quantity:q,material:key.toUpperCase(),volumeCm3:Math.round(cm3*10)/10,size:m.size.map(x=>Math.round(x)),grams:Math.round(grams),hours:Math.round(hours*10)/10,labourMin:Math.round(labourMin),min:lo,max:hi,warnings};
 out.text='Preisschätzung aus STL-Datei (Richtwert, netto, unverbindlich): ca. '+de(lo)+' bis '+de(hi)+' € für '+q+' Stück ('+out.material+', '+de(out.volumeCm3,1)+' cm³, '+out.size.join(' × ')+' mm, ca. '+out.grams+' g je Teil).';
 return out;
}
// Datei einlesen und schätzen. Wirft Fehler mit deutschem Text.
function fromBuffer(buf,quantity,materialText){
 if(buf.byteLength>PREIS.maxBytes)throw Error('Die Datei ist größer als 25 MB. Schick sie uns später direkt, dann schätzen wir persönlich.');
 return estimate(measure(parse(buf)),quantity,materialText);
}
const api={PREIS,parse,measure,estimate,fromBuffer,pickMaterial};
if(typeof module!=='undefined')module.exports=api;
root.CncPreis=api;
})(typeof window!=='undefined'?window:globalThis);
