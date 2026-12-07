const assert=require('node:assert/strict'),A=require('../anfragen.js');
const rows=[{id:'a',part:'Halter',name:'Eva',company:'Firma X'},{id:'b',part:'Platte',name:'Max'}];
assert.deepEqual(A.fresh(rows,[]).map(r=>r.id),['a','b']);
assert.deepEqual(A.fresh(rows,['a']).map(r=>r.id),['b']);
assert.deepEqual(A.fresh(rows,['a','b']),[]);
assert.deepEqual(A.fresh(null,['a']),[]);
assert.deepEqual(A.remember(['a'],rows),['a','b']);
assert.equal(A.remember([], [{id:'x'},{id:'x'},{noid:1}]).length,1);
assert.equal(A.message([rows[0]]),'Neue Kundenanfrage: Halter von Firma X');
assert.equal(A.message(rows),'2 neue Kundenanfragen, zuletzt: Halter von Firma X');
assert.equal(A.message([]),'');
// Speicher
const mem={},st={getItem:k=>mem[k]??null,setItem:(k,v)=>{mem[k]=v}};
assert.deepEqual(A.readSeen(st),[]);A.writeSeen(st,['a','b']);assert.deepEqual(A.readSeen(st),['a','b']);
mem[A.KEY]='kaputt{';assert.deepEqual(A.readSeen(st),[]);
// Obergrenze
const many=Array.from({length:400},(_,i)=>({id:'i'+i}));assert.equal(A.remember([],many).length,300);assert.equal(A.remember([],many).at(-1),'i399');
console.log('PASS: Anfrage-Hinweise (neu erkennen, merken, Text, kaputter Speicher, Obergrenze).');

{
 const I=require('../anfragen.js');
 const text='Nur eine Beschreibung';
 assert.deepEqual(I.readDetails(I.encodeDetails(text,{qtyOpen:true,serviceOpen:true})),{qtyOpen:true,serviceOpen:true,desc:text});
 assert.deepEqual(I.readDetails(text),{qtyOpen:false,serviceOpen:false,desc:text});
 assert.equal(I.encodeDetails('x'.repeat(2000),{qtyOpen:true,serviceOpen:true}).length,2000);
}
