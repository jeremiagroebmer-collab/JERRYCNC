// Plan-Rechner: Vorgaben, Kosten, Kapazität, Zufall mit Startwert, Hinweise.
const assert=require('node:assert/strict');
const S=require('../simulation.js');
// Gleiche Eingaben, gleiches Ergebnis
assert.deepEqual(S.simulate({runs:200}).year2,S.simulate({runs:200}).year2);
assert.notDeepEqual(S.simulate({runs:200,seed:1}).year2,S.simulate({runs:200,seed:2}).year2);
// Plan ohne Zufall: vor der Gründung keine Kosten, Startkapital im Gründungsmonat, Umsatz erst ab Verkaufsstart
const p=S.plan({});
assert.equal(p.rows[0].cash,0);assert.equal(p.rows[0].revenue,0);
assert.equal(p.rows[1].founding,2500);assert.equal(p.rows[2].revenue,0);assert.ok(p.rows[3].revenue>0);
assert.equal(Math.round(p.capacity),Math.round(2*8*52/12));
// Kasse = Startkapital + alle Ein- und Ausgaben
{const r=p.rows[11];const sum=p.rows.slice(0,12).reduce((a,x)=>a+x.revenue-x.variable-x.repair-x.fixed-x.inps-x.shop-x.founding-x.withdrawal,0);assert.ok(Math.abs(r.cash-(3000+sum))<1e-6)}
// INPS: vier Raten im Jahr, zusammen der Festbeitrag beider Gesellschafter
{const q=S.plan({inps:'ja'});const y=q.rows.slice(1,13).reduce((a,x)=>a+x.inps,0);assert.ok(Math.abs(y-2*4460.64)<0.01,'INPS je Jahr '+y)}
// Werkstatt: Kaution ist kein Aufwand, aber Kasse; Miete jeden Monat ab Einzug
{const w=S.plan({workshop:'miete',workshopFrom:6});const r=w.rows[6];assert.equal(r.shop,400+100+1200+800);assert.equal(w.rows[7].shop,500);
 const base=S.plan({});assert.ok(Math.abs((base.rows[6].profit-r.profit)-(500+800))<1e-6)}
// Weniger Zeit: Aufträge werden durch die Stunden begrenzt
{const few=S.plan({hoursPerWeek:2});assert.ok(few.rows.every(x=>x.hours<=x.capacity+1e-6));assert.ok(few.years[1].orders<p.years[1].orders)}
// Szenarien in der richtigen Reihenfolge
{const v=S.plan({scenario:'vorsichtig'}).years[1].profit,r=p.years[1].profit,g=S.plan({scenario:'gut'}).years[1].profit;assert.ok(v<r&&r<g)}
// INPS-Pflicht macht das zweite Jahr deutlich schlechter
assert.ok(S.plan({inps:'ja'}).years[1].profit<p.years[1].profit-8000);
// Simulation: Wahrscheinlichkeiten zwischen 0 und 1, Quantile geordnet, Kapitalbedarf positiv
{const m=S.simulate({runs:300});for(const k of['negativeCash','breakEven12','noBreakEven','bigMissed'])assert.ok(m[k]>=0&&m[k]<=1,k);
 assert.ok(m.year2.p10<=m.year2.p50&&m.year2.p50<=m.year2.p90);assert.ok(m.months.every(x=>x.p10<=x.p50&&x.p50<=x.p90));assert.ok(m.capitalNeeded>0);
 const more=S.simulate({runs:300,capital:Math.ceil(m.capitalNeeded)+500});assert.ok(more.negativeCash<=0.12,'mit genug Kapital selten leer: '+more.negativeCash)}
// Eingaben werden geprüft
assert.throws(()=>S.settings({rentMonth:-5}),/negativ/);assert.throws(()=>S.settings({marginalTax:0.9}),/Steuersatz/);
assert.equal(S.settings({scenario:'quatsch'}).scenario,'realistisch');
// Hinweise sind Klartext ohne „NaN“ oder „undefined“
{const a=S.advice(S.plan({inps:'ja',workshop:'miete'}),S.simulate({inps:'ja',workshop:'miete',runs:200}));assert.ok(a.length>=3);assert.ok(a.every(x=>/^[A-ZÄÖÜ]/.test(x.text)&&!/NaN|undefined|Infinity/.test(x.text)))}
console.log('PASS: Plan-Rechner (Kosten, INPS, Werkstatt, Kapazität, Szenarien, Zufall mit Startwert, Kapitalbedarf, Hinweise).');
