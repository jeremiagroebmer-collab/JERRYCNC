'use strict';
(() => {
  // Ohne Teilname wird der erste Satz der Nachricht zum Auftragstitel, gekürzt an einer Wortgrenze.
  function shortTitle(text){const t=String(text||'').replace(/\s+/g,' ').trim(),first=(t.match(/^.{8,}?[.!?](?=\s|$)/)||[t])[0];if(first.length<=60)return first.replace(/[.!?]$/,'');const cut=first.slice(0,60),at=cut.lastIndexOf(' ');return (at>30?cut.slice(0,at):cut).replace(/[,;:\-–]+$/,'')+' …'}
  // Übersetzung (i18n.js). Ohne sie bleibt der deutsche Text, {name} wird gefüllt.
  const T=(s,v)=>window.RohLang?RohLang.t(s,v):String(s).replace(/\{(\w+)\}/g,(m,k)=>v&&k in v?v[k]:m);
  const LOC=(window.RohLang&&RohLang.loc)||'de-IT';
  const tests={
    cad:{title:T('Sensorhalter konstruieren'),desc:T('Montagefläche und Bohrbild als STEP-Modell erstellen.'),unit:35,setup:12},
    print:{title:T('Sensorhalter aus PETG'),desc:T('Halter für einen Positionssensor, 45 × 30 mm, 2 Bohrungen.'),unit:3.6,setup:15},
    cnc:{title:T('Montageplatte aus Aluminium'),desc:T('Demoteil 80 × 50 × 8 mm mit vier Durchgangsbohrungen.'),unit:18,setup:45}
  };
  const adviceSample = {...tests.cad, title:T('Ersatz für einen gebrochenen Möbelknopf'), desc:T('Keine Zeichnung vorhanden. Ich möchte das kaputte Teil nach Absprache vorbeibringen.')};
  const sample=[
    {id:'pla',title:'PLA',qty:3,reserved:.2,cost:22},
    {id:'petg',title:'PETG',qty:.65,reserved:.2,cost:25},
    {id:'abs',title:'ABS+',qty:0,cost:27},
    {id:'asa',title:'ASA',qty:1.15,cost:32},
    {id:'tpu',title:'TPU',qty:1.4,cost:39},
    {id:'pc',title:'PC',qty:1.25,cost:38},
    {id:'resin',title:'Resin',qty:1,cost:34},
  ].map(m=>({...m,unit:'kg',materialCategory:'printing'})).concat([
    {id:'al6082',title:'Aluminium 6082',qty:120,reserved:10,cost:4.5},{id:'s355',title:'Stahl S355',qty:300,cost:1.6},
    {id:'v2a',title:'Edelstahl 1.4301',qty:0,cost:6.8},{id:'pom',title:'POM-C',qty:18,cost:9},{id:'ms',title:'Messing CuZn39',qty:8,cost:11}
  ].map(m=>({...m,unit:'kg',materialCategory:'metal'})));
  // Die öffentliche Demo liest auch auf einem Werkstattgerät nur die Beispieldaten.
  const supplies=sample;
  const pm=window.CncPrintMaterial;
  const labels={cad:'CAD-Konstruktion',print:'3D-Druck',cnc:'CNC-Zerspanung'};
  const orders=[];
  const id=name=>document.getElementById(name);
  const el=(tag,text,className)=>{const a=document.createElement(tag);if(text)a.textContent=text;if(className)a.className=className;return a;};
  const form=id('inquiry'), select=id('service'), output=id('result'), inbox=id('demo-inbox'), details=id('optional-details');
  const requestInfo=window.CncAnfragen;
  const kg=n=>Number(n).toLocaleString(LOC,{maximumFractionDigits:3})+' kg';
  const euro=n=>new Intl.NumberFormat(LOC,{style:'currency',currency:'EUR'}).format(n);
  const material=id('print-material');
  let match=()=>'';
  const bindMaterial=()=>{match=pm.bindInput(material,id('print-materials'),pm.choices(supplies,select.value==='cnc'?'metal':'printing'));};
  const matNote=()=>{const v=material.value.trim(),n=id('material-note'),kind=!v?'open':pm.resolve(supplies,match(),v,select.value==='cnc'?'metal':'printing').kind;n.textContent=kind==='new'?T('Neues Material: nicht in der Liste. Einfach fertig eintippen und absenden, wir prüfen es.'):kind==='known'?T('Material ist bei uns bekannt.')+' '+T('(Beispieldaten)'):T('Freiwillig. Weißt du es nicht, lass das Feld leer, wir beraten dich. Du kannst auch tippen und suchen.')+' '+T('Die Liste enthält Beispieldaten.');};
  material.addEventListener('input',matNote);
  const toggleCompany=()=>{id('company-field').hidden=id('customer-type').value!=='business';};
  id('customer-type').addEventListener('change',toggleCompany);
  const auto={};
  const live=()=>form.elements.mode.value==='real';
  const keep=(field,key,value)=>{if(live())value='';if(controlled.has(field.id))return;if(auto[key]===undefined||!field.value||field.value===auto[key])field.value=value;auto[key]=value;};
  let stl=null,reading=false,readId=0;
  const draft=window.CncPreis?.readDraft(location.hash);
  const controlled=new Set();
  for(const key of ['part','description','print-material'])id(key).addEventListener('input',()=>controlled.add(key));
  const forgetDraft=()=>{
    if(location.hash.startsWith('#druck='))try{history.replaceState(null,'',location.pathname+location.search)}catch(_){}
    if(draft)id('personal-context').hidden=true;
  };
  const clearStl=()=>{
    ++readId;reading=false;stl=null;id('stl-file').value='';id('stl-result').textContent='';id('stl-result').dataset.error='';
    id('stl-clear').hidden=true;forgetDraft();
  };
  id('stl-clear').addEventListener('click',()=>{clearStl();id('stl-file').focus()});
  const priceError=message=>{const r=id('stl-result');r.dataset.error='true';r.textContent=T(message)};
  function reprice(){
    if(!stl||select.value!=='print')return;
    const r=id('stl-result');stl.est=null;r.dataset.error='';
    try{
      if(id('quantity').validity.badInput)throw Error('Bitte eine ganze Stückzahl von 1 bis 1.000 eingeben.');
      const e=CncPreis.estimate(stl.m,id('quantity').value,material.value);stl.est=e;
      const color=CncPreis.COLORS[stl.color];
      r.textContent=T('Grobe Schätzung: {min} bis {max} € netto für {q} Stück ({mat}, ca. {size} mm). Richtwert, nicht verbindlich. Den festen Preis nennen wir nach Prüfung.',{min:e.min,max:e.max,q:e.quantity,mat:e.material,size:e.size.join(' × ')})+
        (color?' '+T('Wunschfarbe: {farbe}',{farbe:T(color)}):'')+e.warnings.map(w=>' '+T(w)).join('');
    }catch(er){priceError(er.message)}
  }
  async function showStl(){
    const f=id('stl-file').files[0],ticket=++readId;stl=null;id('stl-clear').hidden=!f;
    editedService=true;forgetDraft();
    if(!f){clearStl();return}
    reading=true;id('stl-result').textContent=T('Datei wird gelesen …');
    try{
      if(!window.CncPreis)throw Error('Die Preisschätzung ist gerade nicht verfügbar.');
      if(!/\.stl$/i.test(f.name))throw Error('Bitte eine STL-Datei wählen.');
      if(f.size>CncPreis.PREIS.maxBytes)throw Error('Die Datei ist größer als 25 MB. Schick sie uns später direkt, dann schätzen wir persönlich.');
      const buf=await f.arrayBuffer();if(ticket!==readId||select.value!=='print')return;
      stl={m:CncPreis.metrics(CncPreis.measure(CncPreis.parse(buf))),color:''};reprice();
    }catch(er){if(ticket===readId)priceError(er.message)}
    finally{if(ticket===readId)reading=false}
  }
  let previousService;
  const refresh=()=>{
    if(previousService!==undefined&&previousService!==select.value){
      controlled.delete('print-material');material.value='';
      if(draft&&id('description').value===T('Bitte prüft die Fertigung dieses Teils im 3D-Druck.')){
        controlled.delete('description');id('description').value='';
      }
    }
    previousService=select.value;
    const withMat=select.value==='print'||select.value==='cnc';
    id('material-field').hidden=!withMat;id('stl-field').hidden=select.value!=='print';if(select.value!=='print')clearStl();
    material.disabled=!withMat;
    if(withMat){id('material-label').textContent=select.value==='cnc'?'Werkstoff (freiwillig)':'Druckmaterial (freiwillig)';bindMaterial();const first=pm.choices(supplies,select.value==='cnc'?'metal':'printing')[0];keep(material,'mat',select.value==='cnc'?((pm.choices(supplies,'metal').find(o=>/6082/.test(o.label))||first||{}).label||''):((pm.choices(supplies,'printing').find(o=>o.label==='PETG')||first||{}).label||''));material.placeholder=select.value==='cnc'?'z. B. Aluminium 6082':'z. B. PETG';matNote();}
    const service=personalized && select.value==='print' ? personalized : adviceRequested && (!select.value||select.value==='cad') ? adviceSample : (tests[select.value]||tests.cad);
    keep(id('part'),'part',service.title);keep(id('description'),'desc',service.desc);
    const step=id('file').querySelector('[value$=".step"]');
    step.value=select.value==='cnc'?'Muster-Montageplatte.step':'Muster-Sensorhalter.step';
  };
  for(const a of document.querySelectorAll('[data-service]'))a.addEventListener('click',()=>{select.value=a.dataset.service;editedService=true;refresh();});
  const params = new URLSearchParams(location.search);
  const productKey=params.get('produkt');
  const products={
    pokal:{title:T('Personalisierter Pokal'),desc:T('Pokal fürs Vereinsrennen, mit Platzierung und Vereinslogo.'),hint:T('Für welchen Anlass ist der Pokal? Nenne Name, Platzierung, Wunschfarben und Stückzahl.')},
    logo:{title:T('3D-Firmenlogo'),desc:T('Erhabenes Firmenlogo als Schild für den Empfang.'),hint:T('Wo soll das Schild hin? Nenne das Logo, die ungefähre Breite und deine Wunschfarben.')},
    anhaenger:{title:T('Personalisierte Schlüsselanhänger'),desc:T('Schlüsselanhänger mit Vereinslogo in zwei Farben.'),hint:T('Nenne Namen oder Logo, Wunschfarben und wie viele Anhänger du brauchst.')}
  };
  const personalized=Object.hasOwn(products,productKey)?products[productKey]:null;
  if(personalized){
    id('personal-context-title').textContent=personalized.title;
    id('personal-context-help').textContent=personalized.hint;
    id('personal-context').hidden=false;
    id('description').placeholder=personalized.hint;
    id('quantity').value='';
    id('file').value='';
  }
  const adviceRequested = params.get('hilfe') === '1';
  const priceRequested = params.get('sofortpreis') === '1';
  const kinds={einzelteil:'Einzelteil',prototyp:'Prototyp',kleinserie:'Kleinserie'};if(kinds[params.get('art')])id('kind').value=params.get('art');
  const initialService = priceRequested ? 'print' : adviceRequested ? '' : params.get('leistung');
  const explicitService=Object.hasOwn(tests,initialService);
  let editedService=false,editedQty=false;
  id('quantity').addEventListener('input',()=>{editedQty=true});
  document.getElementById('advice-request').hidden = !adviceRequested;
  if (explicitService) select.value = initialService;
  else if(adviceRequested)select.value='';
  if (adviceRequested) { id('file').value=''; id('quantity').value='1'; }
  if(priceRequested){id('quantity').value='';details.open=true;}
  refresh();
  toggleCompany();
  // Aus „Teil anfragen“ (Sofortpreis): Teil, Stückzahl, Material und Beschreibung übernehmen.
  // Alte Sofortpreis-Links bleiben lesbar. Neue Entwürfe enthalten nur im URL-Fragment die Messwerte.
  const fromKit=draft?.title||params.get('teil');
  if(fromKit){const clip=(v,n)=>String(v||'').replace(/[\u0000-\u0009\u000b-\u001f<>]/g,'').slice(0,n).trim();
    if(select.value!=='print'){select.value='print';refresh()}
    id('part').value=clip(fromKit,120);id('description').value=draft?T('Bitte prüft die Fertigung dieses Teils im 3D-Druck.'):clip(params.get('info'),1900);id('description').dispatchEvent(new Event('input',{bubbles:true}));
    const q=draft?draft.est.quantity:Math.round(Number(params.get('menge')));if(q>=1&&q<=1000){id('quantity').value=String(q);editedQty=true}
    const m=draft?draft.est.material:clip(params.get('material'),60);if(m){material.value=m;matNote();controlled.add('print-material')}
    controlled.add('description');controlled.add('part');editedService=true;
    if(draft){stl={m:draft.m,color:draft.color};id('stl-clear').hidden=false;reprice()}
    id('file').value='';details.open=true;
    const box=id('personal-context');box.querySelector('span').textContent=T('AUS DEM SOFORTPREIS');id('personal-context-title').textContent=clip(fromKit,120);id('personal-context-help').textContent=T('Deine Angaben aus dem Sofortpreis sind eingetragen. Prüfe sie und sende die Anfrage.');box.hidden=false;
  }
  if(!draft&&location.hash.startsWith('#druck=')){details.open=true;priceError('Der Entwurf ist ungültig. Bitte wähle deine STL-Datei erneut.');id('quantity').value='';id('part').value='';id('description').value='';controlled.add('part');controlled.add('description');editedQty=true}
  select.addEventListener('change',()=>{editedService=true;refresh()});
  id('stl-file').addEventListener('change',showStl);
  for(const field of [id('quantity'),material])for(const ev of ['input','change'])field.addEventListener(ev,reprice);
  const disclosure = id('inbox-disclosure');
  const openInbox = () => { if (/^#(?:test-eingang|TEST-\d+)$/.test(location.hash)) disclosure.open = true; };
  window.addEventListener('hashchange', openInbox);
  openInbox();
  function button(text,run,primary=false){
    const b=el('button',text,'button '+(primary?'primary':'secondary'));b.type='button';b.onclick=run;return b;
  }
  function costFor(order){return order.service!=='print'?0:order.material.material?order.material.material.cost*order.need:null;}
  function render(focusId){
    inbox.replaceChildren();
    for(const order of [...orders].reverse()){
      const card=el('article','','demo-ticket'), actions=el('div','','actions');
      card.setAttribute('tabindex','-1');card.id=order.id;
      card.append(el('div',order.id+' · '+order.stage,'eyebrow'),el('h3',order.title),
        el('p',(order.serviceOpen?'Beratung':labels[order.service])+' · '+(order.qtyOpen?'Stückzahl offen':order.quantity+' Stück')+' · '+(order.company?order.company+' · ':'')+order.person+(order.customerType==='business'?'':' · Privatperson')),el('p',order.estimate?order.desc.slice(order.desc.indexOf('\n')+1):order.desc));
      if(order.service==='print'){
        if(order.estimate)card.append(el('p',T('STL-Richtpreis für {q} Stück: {min}–{max} € netto',{q:order.quantity,min:order.estimate.min,max:order.estimate.max})));
        const request=order.material;
        const stock=request.kind==='open'?{key:'pending',label:'Material noch offen'}:pm.status(request.material,order.need);
        const status=el('span',stock.label,'demo-stock');status.dataset.stock=stock.key;
        card.append(el('p','Druckmaterial: '+(request.label||'noch offen')),status);
        if(request.material)card.append(el('p','Bedarf: '+kg(order.need)+' · frei: '+kg(stock.free)+' (Beispieldaten, kein echter Lagerbestand)','minor'));
        if(request.kind==='new')card.append(el('p','Wunschmaterial prüfen und bei Bedarf anlegen. Es wird nicht automatisch ins Lager gebucht.','minor'));
      }
      if(order.service==='cnc'&&order.material){
        const rq=order.material,m=rq.material,free=m&&Number.isFinite(Number(m.qty))?Math.max(0,Number(m.qty)-(Number(m.reserved)||0)):null;
        const stock=rq.kind==='open'?{key:'pending',label:'Material noch offen'}:!m?{key:'new',label:'Neues Material'}:free===null?{key:'unknown',label:'Bestand unbekannt'}:free>0?{key:'enough',label:'Auf Lager'}:{key:'empty',label:'Kein Material verfügbar'};
        const st=el('span',stock.label,'demo-stock');st.dataset.stock=stock.key;card.append(el('p','Werkstoff: '+(rq.label||'noch offen')),st);
        if(m)card.append(el('p','Frei: '+(free===null?'unbekannt':kg(free))+(Number.isFinite(Number(m.cost))?' · Einkaufspreis: '+euro(Number(m.cost))+'/kg':' · Preis unbekannt'),'minor'));
        if(rq.kind==='new')card.append(el('p','Neues Material: bei Bedarf in Rohling anlegen. Es wird nicht automatisch ins Lager gebucht.','minor'));
      }
      if(order.file)card.append(el('p','Virtueller Anhang: '+order.file,'minor'));
      // Kundenansicht: so sähe der Kunde diesen Stand unter Anfrage-Status.
      if(window.CncStatus&&CncStatus.view){const row={'Neue Anfrage':{status:'neu'},'In Kalkulation':{status:'uebernommen',stage:'geprueft'},'Angebot erstellt':{status:'uebernommen',stage:'angebot'},'Demo-Auftrag':{status:'uebernommen',stage:'fertigung'},'Versandbereit (Demo)':{status:'uebernommen',stage:'versandbereit'},'Abgeschlossen (Demo)':{status:'uebernommen',stage:'abgeschlossen'},'Abgelehnt (Demo)':{status:'abgelehnt'}}[order.stage]||{status:'neu'};
        const track=el('div','','demo-track');track.append(el('p','Kundenansicht · so sieht der Kunde den Stand unter „Anfrage-Status“','eyebrow'),CncStatus.view({...row,created_at:order.createdAt}));card.append(track);}
      if(order.stage==='Neue Anfrage'){
        actions.append(button('Zur Kalkulation übernehmen',()=>{order.stage='In Kalkulation';render(order.id);},true));
      }else if(order.stage==='In Kalkulation'){
        const a=el('label','Stückpreis (Test, €)'),input=el('input');input.type='number';input.min='0.01';input.max='100000';input.step='.01';input.value=order.unit;input.required=true;
        const cost=costFor(order);
        const total=el('output');a.append(input);card.append(a);
        if(cost!==null&&order.service==='print'&&!order.qtyOpen)card.append(el('p','Materialbedarf '+kg(order.need)+' × '+euro(order.material.material.cost)+'/kg = '+euro(cost)));
        if(cost===null)card.append(el('p','Für dieses Material fehlen Preis und Stammdaten. Vor einer Kalkulation muss es intern geprüft werden.','minor'));
        card.append(total);
        const update=()=>{total.textContent=order.qtyOpen||order.serviceOpen?'Für ein Angebot bitte zuerst Leistung und Stückzahl ergänzen.':cost===null?'Gesamtpreis noch offen':input.checkValidity()? 'Einrichtung '+euro(order.setup)+' + '+order.quantity+' × '+euro(Number(input.value))+(cost?' + Material '+euro(cost):'')+' = '+euro(order.setup+order.quantity*Number(input.value)+cost):'Bitte einen gültigen Demopreis eingeben.';};
        input.oninput=update;update();
        const offer=button('Demo-Angebot erstellen',()=>{if(!input.reportValidity()||cost===null)return;order.unit=Number(input.value);order.stage='Angebot erstellt';render(order.id);},true);offer.disabled=cost===null||order.qtyOpen||order.serviceOpen;actions.append(offer);
      }else{
        card.append(el('p','Musterpreis (kein echtes Angebot): '+euro(order.setup+order.quantity*order.unit+costFor(order))));
        if(order.stage==='Angebot erstellt'){
          actions.append(button('Annahme simulieren',()=>{order.stage='Demo-Auftrag';render(order.id);},true),button('Absage simulieren',()=>{order.stage='Abgelehnt (Demo)';render(order.id);}));
        }else if(order.stage==='Demo-Auftrag'){
          card.append(el('p','Nächster Schritt im echten Rohling: Arbeitsplan freigeben. Diese Demo startet keine Fertigung.','minor'));
          actions.append(button('Versandbereit simulieren',()=>{order.stage='Versandbereit (Demo)';render(order.id);},true),button('Demo-Auftrag drucken',()=>window.print()));
        }else if(order.stage==='Versandbereit (Demo)'){
          actions.append(button('Abschluss simulieren',()=>{order.stage='Abgeschlossen (Demo)';render(order.id);},true));
        }
      }
      {const j=JSON.stringify({v:1,ref:order.id,service:order.service,title:order.title,desc:order.desc,qty:order.quantity,qtyOpen:order.qtyOpen,serviceOpen:order.serviceOpen,customer:order.company||order.person,contact:order.person,email:order.email||'',phone:order.phone||'',material:order.material?order.material.label||'':'',materialKind:order.material?order.material.kind:'open'});const b=btoa(String.fromCharCode(...new TextEncoder().encode(j))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');const a=el('a',T('Im Rohling-Demokonto übernehmen'),'button secondary');a.href='../index.html?demo=1#anfrage='+b;a.target='_blank';a.rel='noopener';actions.append(a);}
      card.append(actions);inbox.append(card);
    }
    if(focusId)id(focusId)?.focus();
  }
  const setMode=()=>{const on=live();id('consent').required=on;id('consent-field').hidden=!on;id('submit').textContent=on?'Anfrage senden':'Testanfrage erstellen';id('mode-note').textContent=on?'Deine Angaben gehen wirklich an uns.':'Es wird nichts gesendet. Du siehst nur, wie es aussehen würde.';};
  // Nur automatisch eingesetzte Beispiele entfernen, nie Kundeneingaben.
  const examples=['cname','cemail','ccompany','quantity'].map(key=>{
    const field=id(key),sample=field.value;
    let automatic=Boolean(sample)&&!(key==='quantity'&&editedQty);
    field.addEventListener('input',()=>{automatic=false});
    return on=>{
      if(on&&automatic&&field.value===sample)field.value='';
      if(!on&&!field.value&&automatic)field.value=sample;
    };
  });
  const modeChanged=()=>{
    const on=live();
    examples.forEach(update=>update(on));
    if(!editedService&&!explicitService&&!controlled.has('print-material'))select.value=on||adviceRequested?'':'print';
    id('sample-file-field').hidden=on;id('file').disabled=on;
    if(!on)id('consent').checked=false;
    setMode();refresh();reprice();
  };
  for(const r of form.elements.mode)r.addEventListener('change',modeChanged);
  modeChanged();
  const bringPriceIntoView=()=>{
    details.open=true;
    id('stl-field').scrollIntoView({block:'center',behavior:'instant'});
  };
  if(priceRequested && location.hash==='#stl-field')requestAnimationFrame(bringPriceIntoView);
  id('open-instant-price').addEventListener('click',e=>{
    if(e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    e.preventDefault();
    select.value='print';editedService=true;
    if(!live()&&!editedQty&&id('quantity').value==='12')id('quantity').value='';
    refresh();bringPriceIntoView();
    id('stl-field').focus({preventScroll:true});
    reprice();
  });
  form.addEventListener('invalid',e=>{if(details.contains(e.target))details.open=true},true);
  for(const key of ['cname','description'])id(key).addEventListener('input',()=>id(key).setCustomValidity(''));
  form.addEventListener('submit',e=>{
    e.preventDefault();
    for(const key of ['cname','description']){
      if(!id(key).value.trim())id(key).setCustomValidity(key==='cname'?T('Bitte gib deinen Namen ein.'):T('Beschreib kurz, was du brauchst.'));
    }
    if(!form.reportValidity()||id('submit').disabled)return;
    if(reading){output.textContent=T('Datei wird gelesen …');return}
    reprice();
    const serviceOpen=!select.value,serviceKey=select.value||'cad';
    const base0=adviceRequested && serviceKey==='cad' ? adviceSample : tests[serviceKey];
    const message=id('description').value.trim();
    const title=id('part').value.trim()||(personalized&&serviceKey==='print'?personalized.title:live()?(adviceRequested?'Erstgespräch ohne Zeichnung':shortTitle(message)):base0.title);
    const base={...base0,title,desc:message};
    if(kinds[id('kind').value])base.desc=('Art: '+kinds[id('kind').value]+'.'+(base.desc?' ':'')+base.desc);

    if(!live()&&orders.length>=30){output.textContent='Demo voll. Lade die Seite für einen neuen Testlauf neu.';return;}
    const reference='TEST-'+String(orders.length+1).padStart(3,'0');
    const qtyOpen=id('quantity').value==='';
    // Die vorhandene Datenbank verlangt eine positive Zahl. Der Hinweis kennzeichnet den Platzhalter für die interne Übernahme.
    const quantity=qtyOpen?1:Number(id('quantity').value);
    const printing=select.value==='print';
    const est=printing&&stl?.est?stl.est:null;
    const mat=(printing||select.value==='cnc')?material.value.trim():'';
    if(est&&!qtyOpen)base.desc=CncPreis.printLine(stl.m,quantity,mat,stl.color)+'\n'+base.desc;
    else if(printing&&stl?.color)base.desc+='\n'+T('Wunschfarbe: {farbe}',{farbe:T(CncPreis.COLORS[stl.color])});
    const encoded=requestInfo.encodeDetails(base.desc,{qtyOpen,serviceOpen});
    if(requestInfo.readDetails(encoded).desc.length<base.desc.length){
      output.textContent=T('Für die Projektdaten fehlt Platz. Bitte kürze deine Beschreibung oder entferne die Schätzung.');return;
    }
    if(!live())orders.push({...base,id:reference,stage:'Neue Anfrage',createdAt:new Date().toISOString(),quantity,qtyOpen,service:serviceKey,serviceOpen,
      file:id('file').value,customerType:id('customer-type').value,person:id('cname').value.trim(),email:id('cemail').value.trim(),phone:id('cphone').value.trim(),company:id('customer-type').value==='business'?id('ccompany').value.trim():'',
      material:(printing||select.value==='cnc')?pm.resolve(supplies,match(),material.value.trim(),select.value==='cnc'?'metal':'printing'):null,need:printing&&!qtyOpen?(est?est.totalGrams/1000:Math.round(quantity*60)/1000):null,estimate:qtyOpen?null:est});
    const a=el('a','Im Demo-Eingang ansehen');a.className='button secondary';a.href='#'+reference; a.addEventListener('click',()=>{disclosure.open=true;});
    const payload={service:serviceKey,customer_type:id('customer-type').value,name:id('cname').value.trim(),company:id('customer-type').value==='business'?(id('ccompany').value.trim()||null):null,email:id('cemail').value.trim(),phone:id('cphone').value.trim()||null,part:base.title.slice(0,120),description:encoded||null,quantity,material:mat?mat.slice(0,120):null,consent:id('consent').checked};
    if(id('website').value){output.textContent=live()?'Anfrage gesendet.':'Testanfrage erstellt.';return;}
    if(!live()){render();const real=button('Jetzt wirklich senden',()=>{const r=[...form.elements.mode].find(x=>x.value==='real');r.checked=true;modeChanged();output.textContent='Bitte noch die Einwilligung bestätigen und dann „Anfrage senden“.';id('consent').focus();},true);output.replaceChildren(el('span','Testanfrage erstellt. Es wurde nichts gesendet. '),a,el('br'),el('span','War das ernst gemeint? '),real);return;}
    send(payload);
  });
  const sendUrl='https://hhtarwvodqiszfmlrtiu.supabase.co/rest/v1/customer_inquiries',sendKey='sb_publishable_v7kFAJdFTvh2n7SiSEcRUQ_FxslVP87';
  async function send(payload){
    const btn=id('submit');btn.disabled=true;output.textContent='Wird gesendet …';
    try{
      const a=new Uint8Array(8);crypto.getRandomValues(a);const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',ref='WEB-'+Array.from(a,x=>chars[x%chars.length]).join('');payload.reference=ref;
      const post=tok=>fetch(sendUrl,{method:'POST',headers:{apikey:sendKey,'Content-Type':'application/json',Prefer:'return=minimal',...(tok?{Authorization:'Bearer '+tok}:{})},body:JSON.stringify(payload)});
      // Angemeldet: mit Konto senden. Klappt das nicht (Konten in der Datenbank noch nicht eingerichtet), ohne Konto senden.
      const tok=window.RohKonto?await window.RohKonto.token().catch(()=>null):null;let r=await post(tok),withAccount=!!tok&&r.ok;if(tok&&(r.status===401||r.status===403)){r=await post(null);withAccount=false}
      if(r.ok){const l=el('a','Stand ansehen');l.href='status.html?ref='+encodeURIComponent(ref);if(withAccount){l.textContent=T('Mein Konto');l.href='konto.html';output.replaceChildren(el('span',T('Danke, deine Anfrage ist bei uns angekommen. Anfragenummer: {ref}. Du findest sie jederzeit in deinem Konto:',{ref})+' '),l)}else output.replaceChildren(el('span','Danke, deine Anfrage ist bei uns angekommen. Deine Anfragenummer: '+ref+'. Notiere sie, damit kannst du hier den Stand ansehen: '),l);}
      else{const t=await r.text();output.textContent=/Zu viele/.test(t)?'Gerade sind zu viele Anfragen eingegangen. Bitte versuche es später noch einmal.':'Senden hat nicht geklappt (Fehler '+r.status+'). Bitte prüfe die Angaben oder melde dich telefonisch.';}
    }catch(err){output.textContent='Senden hat nicht geklappt. Bitte prüfe die Internetverbindung und versuche es noch einmal.';}
    btn.disabled=false;
  }
  // Kundenkonto (freiwillig): angemeldet → Angaben vorausfüllen, die Anfrage erscheint im Konto.
  const K=window.RohKonto;
  if(K){const bar=el('p','','k-signed'),u=K.user(),link=el('a',T(u?'Mein Konto':'Anmelden oder Konto anlegen'));link.href='konto.html';
    if(u){const p=K.profile(),put=(key,v)=>{const f=id(key);if(v&&f){f.value=v;f.dispatchEvent(new Event('input',{bubbles:true}))}};
      if(p.customer_type==='business'){id('customer-type').value='business';toggleCompany()}
      put('cname',p.name);put('cemail',p.email);put('ccompany',p.company);put('cphone',p.phone);
      bar.append(el('span',T('Angemeldet als {mail}. Die Anfrage erscheint in deinem Konto.',{mail:p.email})),link)}
    else bar.append(el('span',T('Mit Kundenkonto siehst du alle Anfragen an einem Ort. Freiwillig.')),link);
    form.prepend(bar)}
  id('submit').disabled=false;
})();
