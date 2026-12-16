// Rollen & Nachrichten: Ansicht je Rolle, Maschinen, Nachrichten (z. B. Material nachbestellen) und Mailtext.
const assert=require('assert');require('../rollen.js');const C=globalThis.CncRollen;
const def=C.defaults();assert.strictEqual(def.length,3);assert.ok(def.every(r=>r.areas.includes('home')));
const lager=def.find(r=>r.id==='role-lager'),fert=def.find(r=>r.id==='role-fertigung'),buero=def.find(r=>r.id==='role-buero');
assert.ok(C.canSee(lager,'resources')&&!C.canSee(lager,'costs')&&C.canSee(lager,'home'),'Lager sieht Lager, aber kein Geld');
assert.ok(C.canSee(null,'costs'),'ohne Rolle sieht man alles');
const db={machines:[{id:'m1',title:'Fräse'},{id:'m2',title:'Drehbank'}],employees:[{id:'e1',title:'Anna',role:'lager & einkauf',email:'anna@example.com'},{id:'e2',title:'Ben',role:'Lager & Einkauf',email:'kaputt'},{id:'e3',title:'Cem',role:'Fertigung'}],
materials:[{id:'mat1',title:'PETG schwarz',qty:1,min:3,unit:'Rolle',supplier:'Filamenthaus'},{id:'mat2',title:'Alu',qty:5,min:2}],tools:[{id:'t1',title:'Fräser 6',qty:0,min:2}],
orders:[{id:'o1',number:'CNC-1',title:'Halter',status:'Anfrage',qty:5,customer:'K1'},{id:'o2',number:'CNC-2',title:'Welle',status:'In Fertigung',due:'2026-01-01'},{id:'o3',number:'CNC-3',title:'Alt',status:'Bezahlt',due:'2025-01-01'}],
planning:[{id:'p1',orderId:'o2',title:'Fräsen',machineId:'m1',status:'Offen'},{id:'p2',orderId:'o2',title:'Drehen',machineId:'m2',status:'Offen'},{id:'p3',orderId:'o2',title:'Fräsen 2',machineId:'m1',status:'Offen'}],
maintenance:[{id:'w1',title:'Ölwechsel',machine:'Fräse',due:'2026-01-02',status:'Geplant'},{id:'w2',title:'Prüfung',machine:'Drehbank',due:'2026-01-02',status:'Erledigt'}]};
// Mitglieder und gültige E-Mails
assert.deepStrictEqual(C.members(db,lager).map(e=>e.id),['e1','e2']);assert.deepStrictEqual(C.emails(db,lager),['anna@example.com']);
// Lager: Material + Werkzeug nachbestellen
const ml=C.messages(db,lager,{today:'2026-01-05'});assert.deepStrictEqual(ml.map(m=>m.event).sort(),['materialLow','toolLow']);
assert.ok(/fehlen 2 Rolle/.test(ml.find(m=>m.key==='materialLow:mat1').detail)&&/Filamenthaus/.test(ml[0].detail+ml[1].detail));
assert.ok(ml.every(m=>m.email),'Lager bekommt beides auch per Mail');
// Büro: Anfrage + überfällig, nicht für bezahlte Aufträge
const mb=C.messages(db,buero,{today:'2026-01-05'});assert.ok(mb.some(m=>m.key==='inquiry:o1')&&mb.some(m=>m.key==='overdue:o2')&&!mb.some(m=>m.key.endsWith(':o3')));
// Fertigung nur an ihren Maschinen
const state=(o,p)=>p.id==='p3'?'Wartet auf NC-Freigabe':'Zu erledigen';
const f1={...fert,machines:['m1']};const mf=C.messages(db,f1,{today:'2026-01-05',state});
assert.deepStrictEqual(mf.map(m=>m.key).sort(),['maintenance:w1','program:p3','stepReady:p1'],'nur Fräse, Drehbank nicht');
assert.strictEqual(C.messages(db,fert,{today:'2026-01-05',state}).filter(m=>m.event==='stepReady').length,2,'ohne Maschinen = alle');
// Normalisieren: Unbekanntes raus, E-Mail nur für gewählte Nachrichten, Start immer sichtbar
const n=C.normalize({title:'  Chef ',areas:['costs','gibtsnicht'],machines:['m1','weg'],events:['overdue'],email:['overdue','materialLow']},db);
assert.deepStrictEqual([n.title,n.areas,n.machines,n.email],['Chef',['home','costs'],['m1'],['overdue']]);
// Mailtext
const link=C.mailto(db,lager,ml,'Werkstatt');assert.ok(link.startsWith('mailto:anna%40example.com?subject=')&&decodeURIComponent(link).includes('Material bestellen: PETG schwarz'));
assert.strictEqual(C.mailto(db,fert,mf,''),'','ohne E-Mail-Adressen kein Link');
console.log('Rollen & Nachrichten: ok');
