// Cockpit: Kennzahlen werden nur aus echten Daten gerechnet.
const assert=require('assert');
const C=require('../cockpit.js');
const today='2026-12-18';
const db={orders:[
 {status:'Bezahlt',qty:10,price:100,due:'2026-12-05',createdAt:'2026-11-20T08:00:00Z'},
 {status:'Ausgeliefert',qty:5,price:200,due:'2026-11-10',createdAt:'2026-11-01T08:00:00Z'},
 {status:'In Fertigung',qty:3,price:50,due:'2026-12-30',createdAt:'2026-12-15T08:00:00Z'},
 {status:'Abgelehnt',qty:1,price:999,createdAt:'2026-12-10T08:00:00Z'},
 {status:'Angebot',qty:1,price:10,createdAt:'2026-12-12T08:00:00Z'}
],finance:[
 {type:'Einnahme',status:'Offen',amount:500,date:'2026-12-01',repeat:'Einmalig'},
 {type:'Einnahme',status:'Bezahlt',amount:300,date:'2026-12-03',repeat:'Einmalig'},
 {type:'Einnahme',status:'Storniert',amount:9999,date:'2026-12-03'},
 {type:'Ausgabe',status:'Bezahlt',amount:1200,date:'2026-12-01',repeat:'Monatlich',category:'Miete'},
 {type:'Ausgabe',status:'Bezahlt',amount:1200,date:'2026-06-01',repeat:'Jährlich',category:'Versicherung'}
]};
const c=C.compute(db,today,{});
assert.deepStrictEqual(c.months,['2026-07','2026-08','2026-09','2026-10','2026-11','2026-12']);
assert.strictEqual(c.now,1000,'Umsatz Dezember = ausgelieferte/bezahlte Aufträge');
assert.strictEqual(c.before,1000,'Umsatz November');
assert.strictEqual(c.delta,0);
assert.strictEqual(c.series.zahlungen[5],300,'nur bezahlte, nicht stornierte Einnahmen');
assert.strictEqual(c.owed,500);assert.strictEqual(c.late,1,'fällig am 1.12. ist überfällig');
assert.strictEqual(c.goal.own,false);assert.ok(c.goal.target>=500);
assert.strictEqual(C.compute(db,today,{target:4000}).goal.target,4000);
assert.strictEqual(C.compute(db,today,{target:4000}).goal.pct,0.25);
assert.ok(c.quote>0&&c.quote<1,'Zusagequote zwischen 0 und 1');
const empty=C.compute({orders:[],finance:[]},today,{});assert.strictEqual(empty.now,0);assert.strictEqual(empty.goal.target,0);assert.strictEqual(empty.quote,null);
const f=C.financeCompute(db,today);
assert.strictEqual(f.fixed,1300,'Miete 1200 + Versicherung 1200/12');
assert.strictEqual(f.done[7],1000);assert.strictEqual(f.owed,500);assert.strictEqual(f.margin,1000-1300);
const esc=s=>String(s).replace(/[&<>"']/g,ch=>'&#'+ch.charCodeAt(0)+';'),money=v=>Math.round(v)+' €';
const h=C.html(c,{esc,money,name:'<b>X',hour:9,dateLabel:'FREITAG',todo:[{n:2,label:'fällig',attr:'data-nav="orders"'}],groups:[['office','A',1],['prepare','B',0],['make','C',1],['ship','D',0]],canMoney:true,actions:''});
assert.ok(h.includes('Guten Morgen, <em>&#60;b&#62;X'),'Name wird maskiert');
assert.ok(h.includes('ck-gauge')&&h.includes('ck-area'));
assert.ok(!C.html(c,{esc,money,name:'',hour:20,dateLabel:'',todo:[],groups:[],canMoney:false,actions:''}).includes('Monatsziel'),'ohne Geld-Recht kein Umsatz');
assert.ok(C.financeHtml(f,{esc,money}).includes('Feste Kosten nach Art'));
console.log('cockpit ok');
// Kurz-Statistik je Bereich
{const st=C.areaStats('resources',{materials:[{qty:2,min:5,cost:10,reserved:1,title:'A'}],tools:[{qty:1,min:0,cost:100}],purchasing:[{status:'Bestellt',due:'2026-12-01',amount:50}]},today);
assert.strictEqual(st.length,4);assert.strictEqual(st[0].value.money,120);assert.strictEqual(st[1].value.n,1);assert.strictEqual(st[1].tone,'warn');assert.ok(/überfällig seit/.test(st[3].note));
for(const k of ['production','files','office','admin'])assert.strictEqual(C.areaStats(k,{},today,{}).length,4,k+' hat 4 Kacheln');
assert.strictEqual(C.areaStats('admin',{},today,{}).find(t=>t.label==='Letzte Sicherung').value.text,'noch nie');
assert.ok(C.stripHtml(st,{esc,money}).includes('ck-strip'));console.log('areas ok')}
