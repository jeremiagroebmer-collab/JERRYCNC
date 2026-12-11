const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const P=require('../planer.js');
test('X1: geschätztes Startbudget und bearbeitbarer Stundensatz',()=>{
 const draft=P.x1();
 assert.equal(draft.purchase,6000);
 assert.equal(P.x1Budget.reduce((sum,[,amount])=>sum+amount,0),draft.purchase);
 assert.equal(P.plan(draft).rate,36.16);
 assert.equal(P.plan({...draft,annualHours:125}).rate,41.96);
 assert.equal(P.x1().annualHours,250);
 assert.equal(P.defaults().purchase,'');
});
test('X1: die Kundenseite zeigt nur die geplante Ausstattung',()=>{
 const html=fs.readFileSync('kunden-demo/maschinen.html','utf8');
 assert.match(html,/IN PLANUNG/);
 assert.match(html,/Flood Ultimate Bundle mit Handrad/);
 assert.match(html,/noch nicht verfügbar/);
 assert.doesNotMatch(html,/6000|36[,.]16|Stundensatz|planer\.js|x1-planung/);
});
