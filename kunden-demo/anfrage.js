/* Rohling · Anfrage-Seite: Leistungskarten, Fortschritt, Zeichenzähler und Live-Zusammenfassung.
   Die Formularlogik bleibt in demo.js. Diese Datei liest nur Felder und bedient die vorhandene Auswahlliste. */
(function(){
'use strict';
const id=n=>document.getElementById(n);
const form=id('inquiry'),select=id('service');
if(!form||!select)return;
const picks=[...form.querySelectorAll('input[name="service-pick"]')];

/* Leistungskarten <-> Auswahlliste */
const sync=()=>{for(const r of picks){r.checked=r.value===select.value;r.closest('.pm-service').classList.toggle('is-active',r.checked)}};
for(const r of picks)r.addEventListener('change',()=>{
  if(!r.checked)return;
  select.value=r.value;
  select.dispatchEvent(new Event('change',{bubbles:true}));
  sync();update();
});

/* Fortschritt bis zum Absenden */
const bar=id('pm-meter-bar'),meterText=id('pm-meter-text'),count=id('description-count'),desc=id('description');
const live=()=>form.elements.mode.value==='real';
function progress(){
  const need=[
    id('cname').value.trim()!=='',
    id('cemail').value.trim()!==''&&id('cemail').checkValidity(),
    desc.value.trim()!=='',
  ];
  if(live())need.push(id('consent').checked);
  const done=need.filter(Boolean).length,left=need.length-done;
  bar.style.setProperty('--pm-fill',(done/need.length).toFixed(3));
  form.classList.toggle('is-ready',left===0);
  meterText.textContent=left===0?'Alles da. Du kannst absenden.':left===1?'Noch 1 Angabe bis zum Absenden':'Noch '+left+' Angaben bis zum Absenden';
}

/* Zeichenzähler */
function counter(){
  const n=desc.value.length,max=Number(desc.maxLength)||2000;
  count.textContent=n?n+' von '+max+' Zeichen':'Bis zu '+max+' Zeichen';
  count.classList.toggle('is-near',n>max*.9);
}

/* Live-Zusammenfassung (nur Anzeige) */
const summary=id('pm-summary');
const optionText=sel=>sel&&sel.value?sel.options[sel.selectedIndex].textContent.trim():'';
function summarize(){
  if(!summary)return;
  const qty=id('quantity').value.trim();
  const matField=id('material-field'),mat=id('print-material').value.trim();
  const stl=id('stl-file')?.files?.[0];
  const rows=[
    ['Leistung',optionText(select)||'Beratung'],
    ['Art',optionText(id('kind'))||'noch offen'],
    ['Stückzahl',qty?qty+' Stück':'noch offen'],
  ];
  if(matField&&!matField.hidden)rows.push(['Material',mat||'noch offen']);
  if(stl)rows.push(['Datei',stl.name]);
  rows.push(['Modus',live()?'Echte Anfrage':'Testlauf, nichts wird gesendet']);
  const key=JSON.stringify(rows);
  if(key===summary.dataset.key)return;
  summary.dataset.key=key;
  summary.replaceChildren(...rows.flatMap(([k,v])=>{const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;return [dt,dd]}));
}

function update(){progress();counter();summarize()}
/* demo.js setzt Felder auch selbst (Modus, Sofortpreis-Link). Danach abgleichen. */
const later=()=>setTimeout(()=>{sync();update()},0);
form.addEventListener('input',later);
form.addEventListener('change',later);
form.addEventListener('click',later);
addEventListener('pageshow',later);

/* Ergebnis nach dem Absenden sichtbar hervorheben */
const result=id('result');
if(result&&'MutationObserver' in window){
  new MutationObserver(()=>{
    result.classList.remove('is-shown');
    if(!result.textContent.trim())return;
    void result.offsetWidth;
    result.classList.add('is-shown');
  }).observe(result,{childList:true,characterData:true,subtree:true});
}
sync();update();
})();
