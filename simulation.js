/* Rohling Plan-Rechner: Was wäre, wenn? Monatsrechnung und Zufallssimulation für eine kleine Fertigung.
   Gedacht für den Start: zwei Leute nebenberuflich, wenig Kapital, OHG, Werkstatt zu Hause oder gemietet.
   Reine Funktionen ohne Oberfläche, mit festem Zufallsstartwert (gleiche Eingaben = gleiches Ergebnis).
   Alle Beträge netto in Euro. Steuern stark vereinfacht: das ist ein Planungswerkzeug, kein Steuerberater. */
(function(root){
'use strict';
const MONTHS=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
const WEEKS=52/12;
// Vorgaben für zwei Leute nebenberuflich, ohne Werkstatt, wenig Geld (Stand Dezember 2026, Annahmen zum Nachrechnen)
const DEFAULTS={
 startYear:2027,startMonth:0,months:24,
 people:2,hoursPerWeek:8,adminHoursMonth:6,adminShare:0.1,
 capital:3000,foundingMonth:1,founding:2500,salesStart:3,
 taxAdvisorYear:2000,insuranceYear:700,chamberYear:300,bankMonth:12,
 inps:'nein',inpsPerPerson:4460.64,
 workshop:'zuhause',workshopFrom:6,rentMonth:400,utilitiesMonth:100,deposit:1200,setup:800,
 scenario:'realistisch',
 marginalTax:0.35,irapRate:0.039,irapAllowance:8000,
 withdrawalMonth:0,
 runs:2000,seed:20270101,
 // Eigene Werte statt der Szenario-Annahme (0 = Szenario nehmen)
 orderValue:0,orderHours:0,variableShare:0
};
// Drei Marktannahmen: Nachfrage am Anfang, Wachstum pro Monat, Obergrenze, Wert je Auftrag, Arbeitszeit je Auftrag, Anteil Material/Strom/Verschleiß/Versand
const SCENARIOS={
 vorsichtig:{label:'Vorsichtig',start:1,growth:0.8,cap:10,value:45,hours:1.8,variable:0.40},
 realistisch:{label:'Realistisch',start:2,growth:1.5,cap:20,value:70,hours:1.5,variable:0.33},
 gut:{label:'Gut',start:4,growth:2.5,cap:32,value:100,hours:1.3,variable:0.28}
};
const num=(v,d)=>{const n=Number(v);return Number.isFinite(n)?n:d};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function settings(input){const s={...DEFAULTS,...(input||{})};
 for(const k of Object.keys(DEFAULTS))if(typeof DEFAULTS[k]==='number')s[k]=num(s[k],DEFAULTS[k]);
 s.months=clamp(Math.round(s.months),6,36);s.people=clamp(Math.round(s.people),1,6);s.hoursPerWeek=clamp(s.hoursPerWeek,0,60);
 s.foundingMonth=clamp(Math.round(s.foundingMonth),0,s.months-1);s.salesStart=clamp(Math.round(s.salesStart),s.foundingMonth,s.months-1);
 s.workshopFrom=clamp(Math.round(s.workshopFrom),0,s.months-1);s.runs=clamp(Math.round(s.runs),50,10000);
 if(!SCENARIOS[s.scenario])s.scenario='realistisch';if(!['ja','nein'].includes(s.inps))s.inps='nein';if(!['zuhause','miete'].includes(s.workshop))s.workshop='zuhause';
 for(const k of['capital','founding','taxAdvisorYear','insuranceYear','chamberYear','bankMonth','rentMonth','utilitiesMonth','deposit','setup','withdrawalMonth','inpsPerPerson'])if(s[k]<0)throw Error('Beträge dürfen nicht negativ sein.');
 if(s.marginalTax<0||s.marginalTax>0.6)throw Error('Steuersatz zwischen 0 und 60 %.');
 if(s.variableShare<0||s.variableShare>=0.95)throw Error('Material und Co.: 0 bis 95 % vom Umsatz.');
 if(s.orderValue<0||s.orderHours<0)throw Error('Wert und Zeit je Auftrag dürfen nicht negativ sein.');
 return s}
function label(s,m){const t=s.startMonth+m;return MONTHS[t%12]+' '+String(s.startYear+Math.floor(t/12)).slice(2)}
function capacity(s){return s.people*s.hoursPerWeek*WEEKS}
// Feste Kosten je Monat (ohne INPS und Werkstatt): Steuerberater und Bank monatlich ab Gründung, Handelskammer/Domain/Software einmal im Jahr ab Gründung, Haftpflicht einmal im Jahr ab dem ersten Auftrag
function fixedCosts(s,m){if(m<s.foundingMonth)return 0;let c=s.taxAdvisorYear/12+s.bankMonth;if((m-s.foundingMonth)%12===0)c+=s.chamberYear;if(m>=s.salesStart&&(m-s.salesStart)%12===0)c+=s.insuranceYear;return c}
// INPS-Festbeitrag in vier Raten (Mai, Aug, Nov, Feb); vereinfacht: alle drei Monate ab der Gründung ein Viertel für jeden Gesellschafter
function inpsCost(s,m){if(s.inps!=='ja'||m<s.foundingMonth)return 0;return (m-s.foundingMonth)%3===2?s.people*s.inpsPerPerson/4:0}
function workshopCost(s,m){if(s.workshop!=='miete'||m<s.workshopFrom)return 0;return s.rentMonth+s.utilitiesMonth+(m===s.workshopFrom?s.deposit+s.setup:0)}
function demand(sc,s,m){if(m<s.salesStart)return 0;return Math.min(sc.cap,sc.start+sc.growth*(m-s.salesStart))}

// Zufall mit Startwert (mulberry32), Normal- und Poissonverteilung
function rng(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
function normal(r){let u=0,v=0;while(u===0)u=r();while(v===0)v=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)}
function poisson(r,l){if(l<=0)return 0;if(l>30)return Math.max(0,Math.round(l+Math.sqrt(l)*normal(r)));const L=Math.exp(-l);let k=0,p=1;do{k++;p*=r()}while(p>L);return k-1}

// Ein Durchlauf. det=true: Erwartungswerte ohne Zufall (der „Plan“). Sonst mit Ereignissen.
function scenarioOf(s){const b=SCENARIOS[s.scenario];return {...b,value:s.orderValue>0?s.orderValue:b.value,hours:s.orderHours>0?s.orderHours:b.hours,variable:s.variableShare>0?s.variableShare:b.variable}}
function run(s,r,det){const sc=scenarioOf(s),cap=capacity(s);
 const market=det?1:Math.exp(0.35*normal(r)-0.06),price=det?1:Math.exp(0.18*normal(r)-0.016);
 let cash=0,rows=[],sick=new Array(s.people).fill(0),lost=0,worked=0,events=[];
 for(let m=0;m<s.months;m++){
  if(m===s.foundingMonth)cash+=s.capital;
  // Krankheit oder keine Zeit: je Person 3 % pro Monat, dann 1–2 Monate nur halbe Zeit
  let avail=cap;if(!det)for(let p=0;p<s.people;p++){if(sick[p]>0){sick[p]--;avail-=cap/s.people/2}else if(r()<0.03){sick[p]=1+(r()<0.5?1:0);avail-=cap/s.people/2;events.push({m,t:'krank'})}}
  const admin=m>=s.foundingMonth?s.adminHoursMonth:0;let free=Math.max(0,avail-admin);
  const want=det?demand(sc,s,m):poisson(r,demand(sc,s,m)*market);
  const per=sc.hours*(1+s.adminShare);let orders=Math.min(want,Math.floor(free/per+1e-9));if(det)orders=Math.min(want,free/per);
  lost+=Math.max(0,want-orders);free-=orders*per;
  let revenue=orders*sc.value*price,hours=orders*per+admin;
  // Großauftrag (Kleinserie für einen Betrieb): 3 % pro Monat nach dem Start, nur wenn Zeit dafür da ist
  if(!det&&m>=s.salesStart&&r()<0.03){const v=600+r()*900,h=8+r()*7;if(free>=h){revenue+=v;hours+=h;free-=h;events.push({m,t:'gross'})}else{lost++;events.push({m,t:'gross-verpasst'})}}
  let variable=revenue*sc.variable;
  // Reklamation: 3 % der Aufträge werden neu gefertigt (Material und eine Stunde Arbeit)
  if(!det){const rk=poisson(r,orders*0.03);if(rk){variable+=rk*sc.value*price*sc.variable;hours+=rk}}
  else variable+=orders*0.03*sc.value*sc.variable;
  // Drucker kaputt: 4 % pro Monat, 150–400 € Ersatzteile
  let repair=0;if(!det&&m>=s.foundingMonth&&r()<0.04){repair=150+r()*250;events.push({m,t:'defekt'})}else if(det&&m>=s.foundingMonth)repair=0.04*275;
  const fixed=fixedCosts(s,m),inps=inpsCost(s,m),shop=workshopCost(s,m),founding=m===s.foundingMonth?s.founding:0;
  const withdrawal=m>=s.salesStart?s.withdrawalMonth:0;
  const profit=revenue-variable-repair-fixed-inps-shop-founding+(m===s.workshopFrom&&s.workshop==='miete'?s.deposit:0);// Kaution ist kein Aufwand
  cash+=revenue-variable-repair-fixed-inps-shop-founding-withdrawal;
  worked+=hours;
  rows.push({m,label:label(s,m),orders,want,revenue,variable,repair,fixed,inps,shop,founding,withdrawal,profit,cash,hours,capacity:avail,usage:avail?hours/avail:0});
 }
 // Jahreswerte, IRAP (Firma) und IRPEF-Rücklage (Gesellschafter) je Kalenderjahr
 const years=[];for(let y=0;y*12<s.months;y++){const part=rows.slice(y*12,y*12+12);const profit=part.reduce((a,x)=>a+x.profit,0),revenue=part.reduce((a,x)=>a+x.revenue,0),hours=part.reduce((a,x)=>a+x.hours,0);
  const irap=Math.max(0,profit-s.irapAllowance)*s.irapRate,irpef=Math.max(0,profit-irap)*s.marginalTax;years.push({year:s.startYear+y,revenue,profit,irap,irpef,net:profit-irap-irpef,hours,perHour:hours>0?(profit-irap-irpef)/hours:0,orders:part.reduce((a,x)=>a+x.orders,0)})}
 // IRAP des ersten Jahres wird im Juni des Folgejahres aus der Kasse bezahlt
 for(const y of years){const jun=(y.year-s.startYear+1)*12+5-s.startMonth;if(jun<rows.length&&y.irap>0)for(let i=jun;i<rows.length;i++)rows[i].cash-=y.irap}
 let minCash=Infinity,minAt=0;for(const x of rows)if(x.cash<minCash){minCash=x.cash;minAt=x.m}
 // Gewinnschwelle: erster Monat ab Verkaufsstart, in dem der Monatsgewinn drei Monate in Folge positiv ist (ohne Einmalkosten)
 let breakEven=null;for(let i=s.salesStart;i+2<rows.length;i++){if([0,1,2].every(k=>rows[i+k].profit+rows[i+k].founding+(rows[i+k].shop>s.rentMonth+s.utilitiesMonth?s.setup:0)>0)){breakEven=i;break}}
 return {rows,years,minCash,minAt,breakEven,lost,worked,events}}

function plan(input){const s=settings(input);return {settings:s,scenario:scenarioOf(s),capacity:capacity(s),...run(s,null,true)}}
function quantile(a,q){if(!a.length)return 0;const b=[...a].sort((x,y)=>x-y),i=(b.length-1)*q,lo=Math.floor(i),hi=Math.ceil(i);return b[lo]+(b[hi]-b[lo])*(i-lo)}
function simulate(input){const s=settings(input),r=rng(s.seed),N=s.runs,res=[];for(let i=0;i<N;i++)res.push(run(s,r,false));
 const months=[];for(let m=0;m<s.months;m++){const c=res.map(x=>x.rows[m].cash);months.push({m,label:label(s,m),p10:quantile(c,0.1),p50:quantile(c,0.5),p90:quantile(c,0.9)})}
 const y1=res.map(x=>x.years[0].profit),y2=res.map(x=>x.years[1]?x.years[1].profit:0),ph=res.map(x=>(x.years[1]||x.years[0]).perHour);
 const share=f=>res.filter(f).length/N;
 return {settings:s,runs:N,months,
  negativeCash:share(x=>x.minCash<0),
  breakEven12:share(x=>x.breakEven!==null&&x.breakEven-s.salesStart<=11),
  noBreakEven:share(x=>x.breakEven===null),
  lossYear2:s.months>12?share(x=>x.years[1]&&x.years[1].profit<0):null,
  year1:{p10:quantile(y1,0.1),p50:quantile(y1,0.5),p90:quantile(y1,0.9)},
  year2:s.months>12?{p10:quantile(y2,0.1),p50:quantile(y2,0.5),p90:quantile(y2,0.9)}:null,
  perHour:{p10:quantile(ph,0.1),p50:quantile(ph,0.5),p90:quantile(ph,0.9)},
  minCash:{p10:quantile(res.map(x=>x.minCash),0.1),p50:quantile(res.map(x=>x.minCash),0.5)},
  // Startkapital, mit dem die Kasse in 9 von 10 Durchläufen nie unter null fällt
  capitalNeeded:Math.max(0,-quantile(res.map(x=>x.minCash-s.capital),0.1)),
  lostOrders:quantile(res.map(x=>x.lost),0.5),
  bigMissed:share(x=>x.events.some(e=>e.t==='gross-verpasst'))}}

// Hinweise in Klartext aus Plan und Simulation
function advice(p,sim){const s=p.settings,out=[],eur=v=>Math.round(v).toLocaleString('de-DE')+' €',pc=v=>Math.round(v*100)+' %';
 const y2=p.years[1]||p.years[0];
 if(sim.negativeCash>0.1)out.push({level:'warn',text:'Startkapital: In '+pc(sim.negativeCash)+' der Durchläufe wird die Kasse irgendwann leer. Mit etwa '+eur(Math.ceil(sim.capitalNeeded/500)*500)+' Startkapital statt '+eur(s.capital)+' bliebe sie in 9 von 10 Fällen im Plus.'});
 else out.push({level:'good',text:'Die Kasse bleibt in '+pc(1-sim.negativeCash)+' der Durchläufe im Plus.'});
 const peak=Math.max(...p.rows.map(x=>x.usage));if(peak>0.9)out.push({level:'warn',text:'Die Zeit wird knapp: bis zu '+pc(peak)+' eurer verfügbaren Stunden sind verplant. Mehr Aufträge gehen nur mit höheren Preisen, weniger Arbeit je Auftrag oder mehr Stunden.'});
 if(sim.bigMissed>0.2)out.push({level:'warn',text:'In '+pc(sim.bigMissed)+' der Durchläufe kommt ein Großauftrag, für den keine Zeit ist.'});
 if(s.inps==='ja'&&y2.profit<s.people*s.inpsPerPerson*1.5)out.push({level:'warn',text:'Der INPS-Festbeitrag ('+eur(s.people*s.inpsPerPerson)+' im Jahr) frisst den Großteil des Gewinns. Vor der Gründung klären, ob ihr ihn als Vollzeit-Angestellte überhaupt zahlen müsst.'});
 if(y2.perHour<10)out.push({level:'warn',text:'Pro Arbeitsstunde bleiben nach Steuern nur etwa '+eur(y2.perHour)+'. Prüft Preise und Arbeitszeit je Auftrag.'});
 else out.push({level:'good',text:'Pro Arbeitsstunde bleiben nach Steuern etwa '+eur(y2.perHour)+' (im '+(p.years[1]?'zweiten':'ersten')+' Jahr).'});
 if(s.workshop==='miete'){const rent=(s.rentMonth+s.utilitiesMonth)*12;out.push({level:y2.profit<rent?'warn':'info',text:'Die Werkstatt kostet '+eur(rent)+' im Jahr. Erst mieten, wenn der Umsatz drei Monate in Folge das Doppelte der Miete trägt.'})}
 return out}

const api={DEFAULTS,SCENARIOS,scenarioOf,settings,capacity,plan,simulate,advice,label,rng,quantile};
if(typeof module!=='undefined')module.exports=api;
root.CncSimulation=api;
})(typeof window!=='undefined'?window:globalThis);
