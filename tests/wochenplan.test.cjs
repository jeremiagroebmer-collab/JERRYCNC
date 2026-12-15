const assert=require('assert'),W=require('../workflow.js');
// Montag 2026-12-14
const db={machines:[{id:'m1',title:'Fräse'},{id:'m2',title:'Drehbank'}],orders:[
{id:'a',number:'A-1',workflowVersion:1,productionReleased:true,status:'In Fertigung',qty:10,due:'2026-12-15'},
{id:'b',number:'B-1',workflowVersion:1,productionReleased:true,status:'In Fertigung',qty:1,due:'2026-12-30'},
{id:'c',number:'C-1',workflowVersion:1,productionReleased:false,status:'Bestätigt',qty:1},
{id:'d',number:'D-1',workflowVersion:1,productionReleased:true,status:'Ausgeliefert',qty:1}],
planning:[
{id:'s1',orderId:'a',machineId:'m1',setupMin:60,runMin:54,timeBasis:'piece',status:'Geplant'}, // 1+9=10 h
{id:'s2',orderId:'b',machineId:'m1',setupMin:0,runMin:180,timeBasis:'lot',status:'Geplant'},   // 3 h
{id:'s3',orderId:'b',machine:'Drehbank',setupMin:0,runMin:60,timeBasis:'lot',status:'Geplant'}, // 1 h, per Titel
{id:'s4',orderId:'b',machineId:'m1',setupMin:0,runMin:60,timeBasis:'lot',status:'Abgeschlossen'},
{id:'s5',orderId:'c',machineId:'m1',setupMin:0,runMin:600,timeBasis:'lot',status:'Geplant'},
{id:'s6',orderId:'d',machineId:'m1',setupMin:0,runMin:600,timeBasis:'lot',status:'Geplant'},
{id:'s7',orderId:'b',machineId:'m2',setupMin:null,runMin:5,timeBasis:'piece',status:'Geplant'}],
time:[{stepId:'s1',hours:2}]};
const r=W.week(db,'2026-12-13',5); // Sonntag -> startet Montag
assert.deepStrictEqual(r.days,['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18']);
const m1=r.machines.find(m=>m.id==='m1'),m2=r.machines.find(m=>m.id==='m2');
assert.strictEqual(m1.cells[0].h,8);assert.strictEqual(m1.cells[0].items[0].order,'A-1');// 10-2 gebucht = 8 h
assert.strictEqual(m1.cells[1].h,3);assert.strictEqual(m1.cells[1].items[0].order,'B-1');
assert.strictEqual(m2.cells[0].h,1);assert.strictEqual(m2.unknown,1);
const a=r.orders.find(o=>o.number==='A-1'),b=r.orders.find(o=>o.number==='B-1');
assert.strictEqual(a.end,'2026-12-14');assert.strictEqual(a.late,false);assert.strictEqual(b.end,'2026-12-15');assert.strictEqual(b.unknown,true);
assert.ok(!r.orders.some(o=>o.number==='C-1'||o.number==='D-1'));
// Überlauf und Verspätung
const r2=W.week({...db,time:[]},'2026-12-14',1);const m1b=r2.machines.find(m=>m.id==='m1');assert.strictEqual(m1b.cells[0].h,8);assert.strictEqual(Math.round(m1b.later*100)/100,5);
const a2=r2.orders.find(o=>o.number==='A-1');assert.strictEqual(a2.end,null);assert.strictEqual(a2.late,true);
console.log('PASS: Wochenplan');
