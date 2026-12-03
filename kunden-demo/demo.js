'use strict';
(() => {
  const tests={
    cad:{title:'Sensorhalter konstruieren',desc:'Montagefläche und Bohrbild als STEP-Modell erstellen.',unit:35,setup:12},
    print:{title:'Sensorhalter aus PETG',desc:'Halter für einen Positionssensor, 45 × 30 mm, 2 Bohrungen.',unit:3.6,setup:15},
    cnc:{title:'Montageplatte aus Aluminium',desc:'Demoteil 80 × 50 × 8 mm mit vier Durchgangsbohrungen.',unit:18,setup:45}
  };
  const labels={cad:'CAD-Konstruktion',print:'3D-Druck',cnc:'CNC-Zerspanung'};
  const orders=[];
  const id=name=>document.getElementById(name);
  const el=(tag,text,className)=>{const a=document.createElement(tag);if(text)a.textContent=text;if(className)a.className=className;return a;};
  const form=id('inquiry'), select=id('service'), output=id('result'), inbox=id('demo-inbox');
  const euro=n=>new Intl.NumberFormat('de-IT',{style:'currency',currency:'EUR'}).format(n);
  const refresh=()=>{
    const service=tests[select.value];
    id('part').value=service.title; id('description').value=service.desc;
    if(id('file').value.endsWith('.step'))id('file').selectedOptions[0].value=select.value==='cnc'?'Muster-Montageplatte.step':'Muster-Sensorhalter.step';
  };
  for(const a of document.querySelectorAll('[data-service]'))a.addEventListener('click',()=>{select.value=a.dataset.service;refresh();});
  select.addEventListener('change',refresh);
  function button(text,run,primary=false){
    const b=el('button',text,'button '+(primary?'primary':'secondary'));b.type='button';b.onclick=run;return b;
  }
  function render(focusId){
    inbox.replaceChildren();
    for(const order of [...orders].reverse()){
      const card=el('article','','demo-ticket'), actions=el('div','','actions');
      card.setAttribute('tabindex','-1');card.id=order.id;
      card.append(el('div',order.id+' · '+order.stage,'eyebrow'),el('h3',order.title),
        el('p',labels[order.service]+' · '+order.quantity+' Stück · Musterwerkstatt (Test)'),el('p',order.desc));
      if(order.file)card.append(el('p','Virtueller Anhang: '+order.file,'minor'));
      if(order.stage==='Neue Anfrage'){
        actions.append(button('Zur Kalkulation übernehmen',()=>{order.stage='In Kalkulation';render(order.id);},true));
      }else if(order.stage==='In Kalkulation'){
        const a=el('label','Stückpreis (Test, €)'),input=el('input');input.type='number';input.min='0.01';input.max='100000';input.step='.01';input.value=order.unit;input.required=true;
        const total=el('output');a.append(input);card.append(a,total);
        const update=()=>{total.textContent=input.checkValidity()? 'Einrichtung '+euro(order.setup)+' + '+order.quantity+' × '+euro(Number(input.value))+' = '+euro(order.setup+order.quantity*Number(input.value)):'Bitte einen gültigen Demopreis eingeben.';};
        input.oninput=update;update();
        actions.append(button('Demo-Angebot erstellen',()=>{if(!input.reportValidity())return;order.unit=Number(input.value);order.stage='Angebot erstellt';render(order.id);},true));
      }else{
        card.append(el('p','Musterpreis (kein echtes Angebot): '+euro(order.setup+order.quantity*order.unit)));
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
    const base=tests[select.value];if(!base||!form.reportValidity())return;
    if(orders.length>=30){output.textContent='Demo voll. Lade die Seite für einen neuen Testlauf neu.';return;}
    const reference='TEST-'+String(orders.length+1).padStart(3,'0');
    orders.push({...base,id:reference,stage:'Neue Anfrage',quantity:Number(id('quantity').value),service:select.value,file:id('file').value});
    const a=el('a','Im Demo-Eingang ansehen');a.className='button secondary';a.href='#'+reference;
    output.replaceChildren(el('span','Eingang bestätigt: '+reference+'. Es wurde nichts versendet. '),a);
    render();
  });
  id('submit').disabled=false;
})();
