const test=require('node:test');
const assert=require('node:assert/strict');
const cat=require('../kunden/print-material.js');
const intake=require('../customer-web.js');
const fixtures=[
  {id:'m1',title:'PETG Schwarz',materialCategory:'printing',qty:.65,reserved:.2,cost:22,unit:'kg'},
  {id:'m2',title:'PLA Weiß',materialCategory:'printing',qty:5,unit:'kg'},
  {id:'m3',title:'ABS+',materialCategory:'printing',qty:0,unit:'kg'},
  {id:'m4',title:'Reiniger',materialCategory:'supplies',qty:10,cost:20,unit:'l'},
  {id:'m5',title:'Resin',materialCategory:'printing',qty:null,unit:'kg'},
  {id:'m6',title:'Aluminium',materialCategory:'metal',qty:10,unit:'kg'}
];
const row={id:'66666666-7777-4888-8999-aaaaaaaaaaaa',service:'print',contact_name:'Privattest',email:'p@example.test',quantity:8,description:'Testteil',material_label:'PETG Schwarz',material_catalog_id:'m1',customer_type:'private'};
test('customer catalog exposes only id and name of print material',async()=>{
 const {publicMaterials}=await import('../supabase/functions/customer-inquiry/print-catalog.mjs');
 assert.deepEqual(publicMaterials({materials:[fixtures[5]],_disciplines:{printing:{materials:fixtures}}}),cat.choices(fixtures));
 assert.deepEqual(Object.keys(cat.choices(fixtures)[0]).sort(),['id','label']);
});
test('stock takes reservations and demand into account; unknown is not zero',()=>{
 assert.equal(cat.status(fixtures[0],.4).key,'enough');
 assert.equal(cat.status(fixtures[0],.6).key,'low');
 assert.equal(cat.status(fixtures[0],null).key,'pending');
 assert.equal(cat.status(fixtures[2],.6).key,'empty');
 assert.equal(cat.status(fixtures[4],.6).key,'unknown');
 assert.equal(cat.status(null,.6).key,'new');
});
test('existing IDs survive into pricing; new text stays a request without falsely creating stock',()=>{
 const o=intake.toOrder(row,fixtures,cat);
 assert.equal(o.customer,'Privattest');assert.equal(o.quoteMaterialId,'m1');assert.equal(o.webInquiry.customerType,'private');
 assert.equal(o.quoteMaterialQty,undefined);
 const free=intake.toOrder({...row,material_catalog_id:null,material_label:'PEEK-CF'},fixtures,cat);
 assert.equal(free.quoteMaterialId,undefined);assert.equal(free.webInquiry.material.kind,'new');assert.equal(free.webInquiry.material.label,'PEEK-CF');
 assert.equal(intake.toOrder({...row,material_catalog_id:'m4'},fixtures,cat).quoteMaterialId,undefined);
});
