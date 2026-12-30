// Die echten Skripte und Formulare mit lokalen DOM-Ereignissen und abgefangenem Versand testen.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');
const read=f=>fs.readFileSync(require('node:path').join(__dirname,'..','kunden-demo',f),'utf8');
const P=require('../kunden-demo/sofortpreis.js'),A=require('../anfragen.js');
const cube={size:[20,20,20],volumeMm3:8000};
const draft=P.draftLink({title:'Halter',art:'kleinserie',qty:10,material:'PETG',color:'rot',measure:cube});

class Field{
 constructor(value=''){this.value=value;this.events={};this.children=[];this.dataset={};this.validity={};this.textContent=''}
 addEventListener(type,fn){(this.events[type]??=[]).push(fn)}
 dispatchEvent(event){for(const fn of this.events[event.type]||[])fn(event)}
 input(value){this.value=value;this.dispatchEvent(new Event('input'))}
 change(value){this.value=value;this.dispatchEvent(new Event('change'))}
 replaceChildren(...nodes){this.children=nodes}
 append(...nodes){this.children.push(...nodes)}
 setAttribute(name,val){this[name]=val}
 querySelector(){return new Field()}
 setCustomValidity(text){this.validity.customError=!!text}
 focus(){}
}
function form(href=draft,lang='de'){
 const location=new URL(href,'https://example.test/'),sent=[],fields={};
 const language={location:{search:'?lang='+lang},URLSearchParams};
 vm.runInNewContext(read('i18n.js'),language);
 for(const [,id,html] of read('anfrage.html').matchAll(/\bid="([^"]+)"([^>]*)>/g))
  fields[id]=Object.assign(new Field(html.match(/\bvalue="([^"]*)"/)?.[1]),{id});
 const form=fields.inquiry,mode=[new Field('test'),new Field('real')];
 mode[0].checked=true;form.elements={mode};Object.defineProperty(mode,'value',{get:()=>mode.find(m=>m.checked).value});
 fields.service.value='print';fields['customer-type'].value='private';
 form.reportValidity=()=>!!fields.cname.value&&!!fields.cemail.value&&!!fields.description.value&&(!fields.consent.required||fields.consent.checked);
 const context={RohLang:language.RohLang,CncPreis:P,CncAnfragen:A,location,URLSearchParams,btoa,Event,TextEncoder,
  history:{replaceState(){location.hash=''}},crypto:require('node:crypto').webcrypto,
  document:{querySelectorAll:()=>[],getElementById:id=>fields[id],createElement:()=>new Field()},
  async fetch(url,options){sent.push(JSON.parse(options.body));return {ok:true}},
  addEventListener(){}
 };
 context.window=context;vm.createContext(context);
 for(const file of ['print-material.js','demo.js'])vm.runInContext(read(file),context,{filename:file});
 const submit=()=>form.dispatchEvent(new Event('submit',{cancelable:true}));
 const switchMode=value=>{for(const r of mode)r.checked=r.value===value;mode.find(r=>r.checked).dispatchEvent(new Event('change'))};
 return {fields,submit,sent,location,switchMode};
}
for(const lang of ['de','it','en'])test('Sofortpreis bis zur Anfrage in '+lang,async()=>{
 const {fields:f,sent,submit,switchMode}=form(draft,lang);
 assert.equal(f.quantity.value,'10');assert.equal(f.part.value,'Halter');assert.equal(f['print-material'].value,'PETG');
 assert.match(f['stl-result'].textContent,/PETG/);
 submit();assert.equal(sent.length,0);
 const link=f['demo-inbox'].children[0].children.at(-1).children.at(-1).href;
 assert.match(link,/index\.html\?demo=1#anfrage=/);
 const q=JSON.parse(Buffer.from(link.split('#anfrage=')[1],'base64url'));
 assert.equal(q.ref,'TEST-001');assert.equal(P.readLine(q.desc,q.qty,q.material).totalGrams,36);
 switchMode('real');assert.equal(f.cname.value,'');assert.equal(f.cemail.value,'');
 assert.equal(f.quantity.value,'10');assert.equal(f.part.value,'Halter');assert.equal(f['print-material'].value,'PETG');
 f.quantity.input('25');f['print-material'].input('PLA');assert.match(f['stl-result'].textContent,/PLA/);
 f.cname.input('Beispiel');f.cemail.input('a@example.org');
 submit();assert.equal(sent.length,0);f.consent.checked=true;
 f.description.input('x'.repeat(2000));submit();assert.equal(sent.length,0);
 f.description.input('Testteil');submit();submit();assert.equal(sent.length,1);
 const r=sent[0],estimate=P.readLine(r.description,r.quantity,r.material);
 assert.equal(r.quantity,25);assert.equal(r.material,'PLA');assert.equal(estimate.color,'Rot');
 assert.equal(estimate.totalGrams,87);assert.match(estimate.description,/Testteil/);
 assert.equal('file' in r,false);assert.equal('estimate' in r,false);
});
test('Entfernen und Leistungswechsel verwerfen alte Messwerte',()=>{
 const {fields:f,location,switchMode}=form();
 switchMode('real');f.description.input('Eigene Beschreibung');
 f.service.change('cnc');assert.equal(location.hash,'');assert.equal(f['print-material'].value,'');
 assert.equal(f['stl-result'].textContent,'');assert.equal(f.description.value,'Eigene Beschreibung');
 f.service.change('print');assert.equal(f['stl-clear'].hidden,true);
 const next=form();next.fields['stl-clear'].dispatchEvent(new Event('click'));assert.equal(next.location.hash,'');
 const bad=form('anfrage.html?leistung=print#druck=ungültig');
 assert.equal(bad.fields.quantity.value,'');assert.equal(bad.fields.description.value,'');assert.equal(bad.fields['stl-result'].dataset.error,'true');
});
test('Offene Menge und unbekanntes Material erzeugen keinen erfundenen Preis',()=>{
 for(const qty of ['', '10']){
  const {fields:f,submit}=form();
  f.quantity.input(qty);if(qty)f['print-material'].input('Nylon');
  submit();const link=f['demo-inbox'].children[0].children.at(-1).children.at(-1).href;
  const q=JSON.parse(Buffer.from(link.split('#anfrage=')[1],'base64url'));
  assert.equal(q.qtyOpen,!qty);assert.doesNotMatch(q.desc,/STL\/1/);assert.match(q.desc,/Rot/);
 }
});
