'use strict';
(() => {
  const tests={
    cad:{title:'Sensorhalter konstruieren',desc:'Montagefläche und Bohrbild als STEP-Modell erstellen.',unit:35,setup:12},
    print:{title:'Sensorhalter aus PETG',desc:'Halter für einen Positionssensor, 45 × 30 mm, 2 Bohrungen.',unit:3.6,setup:15},
    cnc:{title:'Montageplatte aus Aluminium',desc:'Demoteil 80 × 50 × 8 mm mit vier Durchgangsbohrungen.',unit:18,setup:45}
  };
  const adviceSample = {...tests.cad, title:'Ersatz für einen gebrochenen Möbelknopf', desc:'Keine Zeichnung vorhanden. Ich möchte das kaputte Teil nach Absprache vorbeibringen.'};
  const supplies=[
    {id:'pla',title:'PLA',qty:3,reserved:.2,cost:22},
    {id:'petg',title:'PETG',qty:.65,reserved:.2,cost:25},
    {id:'abs',title:'ABS+',qty:0,cost:27},
    {id:'asa',title:'ASA',qty:1.15,cost:32},
    {id:'tpu',title:'TPU',qty:1.4,cost:39},
    {id:'pc',title:'PC',qty:1.25,cost:38},
    {id:'resin',title:'Resin',qty:1,cost:34},
  ].map(m=>({...m,unit:'kg',materialCategory:'printing'}));
  const pm=window.CncPrintMaterial;
  const labels={cad:'CAD-Konstruktion',print:'3D-Druck',cnc:'CNC-Zerspanung'};
  const orders=[];
  const id=name=>document.getElementById(name);
  const el=(tag,text,className)=>{const a=document.createElement(tag);if(text)a.textContent=text;if(className)a.className=className;return a;};
  const form=id('inquiry'), select=id('service'), output=id('result'), inbox=id('demo-inbox');
  const kg=n=>Number(n).toLocaleString('de-IT',{maximumFractionDigits:3})+' kg';
  const euro=n=>new Intl.NumberFormat('de-IT',{style:'currency',currency:'EUR'}).format(n);
  const material=id('print-material');
  const match=pm.bindInput(material,id('print-materials'),pm.choices(supplies));
  const toggleCompany=()=>{id('company-field').hidden=id('customer-type').value!=='business';};
  id('customer-type').addEventListener('change',toggleCompany);
  const refresh=()=>{
    id('material-field').hidden=select.value!=='print';
    material.disabled=select.value!=='print';
    const service=adviceRequested && select.value==='cad' ? adviceSample : tests[select.value];
    id('part').value=service.title; id('description').value=service.desc;
    if(id('file').value.endsWith('.step'))id('file').selectedOptions[0].value=select.value==='cnc'?'Muster-Montageplatte.step':'Muster-Sensorhalter.step';
  };
  for(const a of document.querySelectorAll('[data-service]'))a.addEventListener('click',()=>{select.value=a.dataset.service;refresh();});
  const params = new URLSearchParams(location.search);
  const adviceRequested = params.get('hilfe') === '1';
  const initialService = adviceRequested ? 'cad' : params.get('leistung');
  document.getElementById('advice-request').hidden = !adviceRequested;
  if (Object.hasOwn(tests, initialService)) select.value = initialService;
  if (adviceRequested) { id('file').value=''; id('quantity').value='1'; }
  refresh();
  toggleCompany();
  select.addEventListener('change',refresh);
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
        el('p',labels[order.service]+' · '+order.quantity+' Stück · '+(order.customerType==='business'?'Musterwerkstatt (Test)':'Max Muster · Privatperson (Test)')),el('p',order.desc));
      if(order.service==='print'){
        const request=order.material;
        const stock=request.kind==='open'?{key:'pending',label:'Material noch offen'}:pm.status(request.material,order.need);
        const status=el('span',stock.label,'demo-stock');status.dataset.stock=stock.key;
        card.append(el('p','Druckmaterial: '+(request.label||'noch offen')),status);
        if(request.material)card.append(el('p','Bedarf: '+kg(order.need)+' · frei: '+kg(stock.free)+' (Beispieldaten, kein echter Lagerbestand)','minor'));
        if(request.kind==='new')card.append(el('p','Wunschmaterial prüfen und bei Bedarf anlegen. Es wird nicht automatisch ins Lager gebucht.','minor'));
      }
      if(order.file)card.append(el('p','Virtueller Anhang: '+order.file,'minor'));
      if(order.stage==='Neue Anfrage'){
        actions.append(button('Zur Kalkulation übernehmen',()=>{order.stage='In Kalkulation';render(order.id);},true));
      }else if(order.stage==='In Kalkulation'){
        const a=el('label','Stückpreis (Test, €)'),input=el('input');input.type='number';input.min='0.01';input.max='100000';input.step='.01';input.value=order.unit;input.required=true;
        const cost=costFor(order);
        const total=el('output');a.append(input);card.append(a);
        if(cost!==null&&order.service==='print')card.append(el('p','Materialbedarf '+kg(order.need)+' × '+euro(order.material.material.cost)+'/kg = '+euro(cost)));
        if(cost===null)card.append(el('p','Für dieses Material fehlen Preis und Stammdaten. Vor einer Kalkulation muss es intern geprüft werden.','minor'));
        card.append(total);
        const update=()=>{total.textContent=cost===null?'Gesamtpreis noch offen':input.checkValidity()? 'Einrichtung '+euro(order.setup)+' + '+order.quantity+' × '+euro(Number(input.value))+(cost?' + Material '+euro(cost):'')+' = '+euro(order.setup+order.quantity*Number(input.value)+cost):'Bitte einen gültigen Demopreis eingeben.';};
        input.oninput=update;update();
        const offer=button('Demo-Angebot erstellen',()=>{if(!input.reportValidity()||cost===null)return;order.unit=Number(input.value);order.stage='Angebot erstellt';render(order.id);},true);offer.disabled=cost===null;actions.append(offer);
      }else{
        card.append(el('p','Musterpreis (kein echtes Angebot): '+euro(order.setup+order.quantity*order.unit+costFor(order))));
        if(order.stage==='Angebot erstellt'){
          actions.append(button('Annahme simulieren',()=>{order.stage='Demo-Auftrag';render(order.id);},true),button('Absage simulieren',()=>{order.stage='Abgelehnt (Demo)';render(order.id);}));
        }else if(order.stage==='Demo-Auftrag'){
          card.append(el('p','Nächster Schritt im echten CNC OS: Arbeitsplan freigeben. Diese Demo startet keine Fertigung.','minor'));
          actions.append(button('Demo-Auftrag drucken',()=>window.print()));
        }
      }
      card.append(actions);inbox.append(card);
    }
    if(focusId)id(focusId)?.focus();
  }
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const base=adviceRequested && select.value==='cad' ? adviceSample : tests[select.value];if(!base||!form.reportValidity())return;
    if(orders.length>=30){output.textContent='Demo voll. Lade die Seite für einen neuen Testlauf neu.';return;}
    const reference='TEST-'+String(orders.length+1).padStart(3,'0');
    const quantity=Number(id('quantity').value);
    const printing=select.value==='print';
    orders.push({...base,id:reference,stage:'Neue Anfrage',quantity,service:select.value,
      file:id('file').value,customerType:id('customer-type').value,
      material:printing?pm.resolve(supplies,match(),material.value.trim()):null,need:printing?Math.round(quantity*60)/1000:null});
    const a=el('a','Im Demo-Eingang ansehen');a.className='button secondary';a.href='#'+reference; a.addEventListener('click',()=>{disclosure.open=true;});
    output.replaceChildren(el('span','Eingang bestätigt: '+reference+'. Es wurde nichts versendet. '),a);
    render();
  });
  id('submit').disabled=false;
})();
