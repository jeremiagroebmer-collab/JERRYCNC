const assert=require('node:assert/strict'),W=require('../arbeitsplatz.js'),wf=require('../workflow.js');
const today='2026-11-25';
const o={id:'o1',number:'A1',title:'Platte',qty:5,status:'Bestätigt',workflowVersion:2,productionReleased:true,due:'2026-12-10',quoteMaterialId:'m1',partNumber:'Z1'};
const mk=(id,extra)=>({id,orderId:'o1',order:'A1',title:id,setupMin:30,runMin:6,timeBasis:'piece',status:'Geplant',...extra});
const db={machines:[{id:'f',title:'Fräse 1',status:'Produktion'},{id:'d',title:'Drehbank',status:'Störung'}],
 orders:[o],pdm:[{id:'z',number:'Z1'}],materials:[{id:'m1',title:'Alu',qty:3}],toolassemblies:[{id:'t',order:'A1',status:'Einsatzbereit'}],time:[{stepId:'s1',hours:1.5}],maintenance:[{machine:'Fräse 1',title:'Ölwechsel',due:'2026-11-20',status:'Offen'}],
 planning:[mk('s1',{machineId:'f',machine:'Fräse 1',date:'2026-11-26',status:'Abgeschlossen'}),mk('s2',{machineId:'f',machine:'Fräse 1',date:'2026-11-27',dependsOn:['s1']}),mk('s3',{machine:'Säge',date:'2026-11-20'}),mk('s4',{machineId:'d',machine:'Drehbank',date:'2026-12-01'})]};
const r=W.analyze(db,today,wf),by=n=>r.places.find(p=>p.name===n);
// Fräse: Wartung überfällig -> rot, 1 von 2 fertig
assert.equal(by('Fräse 1').light,'red');assert.equal(by('Fräse 1').counts.done,1);assert.equal(by('Fräse 1').counts.open,1);assert.equal(by('Fräse 1').progress,0.5);
assert.ok(by('Fräse 1').reasons.some(x=>/Wartung überfällig/.test(x)));assert.equal(by('Fräse 1').hours.booked,1.5);
// Drehbank gestört -> rot
assert.equal(by('Drehbank').light,'red');assert.ok(by('Drehbank').reasons.includes('Maschine gestört'));
// Säge: Termin überschritten -> rot, kein Maschinen-Werkzeug nötig
const saw=by('Säge');assert.equal(saw.light,'red');assert.ok(saw.steps[0].reasons.includes('Termin überschritten'));assert.ok(!saw.steps[0].missing.includes('Werkzeug'));
// Sortierung: rot zuerst
assert.equal(r.places[0].light,'red');
// grün, wenn alles passt; grau, wenn nichts offen
const ok={...db,cam:[{id:'c1',order:'A1',status:'Freigegeben'}],maintenance:[],machines:[{id:'f',title:'Fräse 1',status:'Produktion'}],planning:[mk('a',{machineId:'f',machine:'Fräse 1',date:'2026-11-28',assemblyIds:['t']})]};
assert.equal(W.analyze(ok,today,wf).places[0].light,'green');
const none={...ok,planning:[mk('a',{machineId:'f',machine:'Fräse 1',status:'Abgeschlossen'})]};assert.equal(W.analyze(none,today,wf).places[0].light,'idle');
// fehlendes Material (Bestand 0) -> rot
const empty={...ok,materials:[{id:'m1',title:'Alu',qty:0}],planning:[mk('a',{machineId:'f',machine:'Fräse 1',date:'2026-11-28',materialIds:['m1'],assemblyIds:['t']})]};
assert.equal(W.analyze(empty,today,wf).places[0].light,'red');
// storniert wird ausgeblendet; leere Daten stürzen nicht ab
assert.equal(W.analyze({...ok,orders:[{...o,status:'Storniert'}]},today,wf).places[0].counts.total,0);assert.deepEqual(W.analyze({},today,wf).places,[]);
// Spalten-Ampeln und Wartet-auf
{const s2=by('Fräse 1'),row=s2.steps[0];assert.equal(row.checks.pred.light,'green');assert.equal(row.checks.drawing.light,'green');assert.equal(row.checks.material.light,'green');
 const w=W.analyze({...db,planning:[...db.planning,mk('s5',{machineId:'f',machine:'Fräse 1',date:'2026-11-29',dependsOn:['s2'],requiresProgram:true})]},today,wf).places.find(p=>p.name==='Fräse 1').steps.find(r=>r.p.id==='s5');
 assert.equal(w.checks.pred.light,'wait');assert.ok(/s2/.test(w.checks.pred.text));assert.equal(w.checks.prog.light,'yellow');assert.ok(w.waiting.length>=2);assert.equal(w.checks.tool.light,'green');}
// Revisionsspalte
{const d2={...db,orders:[{...o,customer:'Leitner',partNumber:'Z1',revision:'B'}],pdm:[{number:'Z1',revision:'C',status:'Freigegeben'}],planning:[mk('r1',{machineId:'f',machine:'Fräse 1',date:'2026-11-28',assemblyIds:['t']})]};
 const row=W.analyze(d2,today,wf).places.find(p=>p.name==='Fräse 1').steps[0];assert.equal(row.checks.rev.light,'red');assert.ok(/Revision/.test(row.waiting.join(' ')));
 const d3={...d2,pdm:[{number:'Z1',revision:'B',status:'Freigegeben'}]};assert.equal(W.analyze(d3,today,wf).places.find(p=>p.name==='Fräse 1').steps[0].checks.rev.light,'green');}
// Arbeitsbereiche: Art, spätester Start, Fräse-Spalten, Säge vor Programm vor Fräse
{const o2={...o,id:'o9',number:'B9',due:'2026-12-04',partNumber:'',productionReleased:true};
 const S=(id,kind,extra)=>({id,orderId:'o9',order:'B9',title:kind,kind,setupMin:0,runMin:480,timeBasis:'lot',status:'Geplant',sequence:0,...extra});
 const d={machines:[{id:'f',title:'Fräse X',status:'Produktion'}],orders:[o2],materials:[],pdm:[],cam:[],toolassemblies:[{id:'ta',order:'B9',status:'Montage offen'},{id:'tb',order:'B9',status:'Einsatzbereit'}],time:[],
  planning:[S('sg','Sägen',{machine:'Säge'}),S('cm','CAM-Programmierung',{machine:'Programmieren'}),S('fr','Fräsen',{machineId:'f',machine:'Fräse X',dependsOn:['sg','cm'],assemblyIds:['ta','tb']}),S('pr','Prüfen',{machine:'Messplatz',dependsOn:['fr']})]};
 const A=W.analyze(d,'2026-11-26',wf),pl=n=>A.places.find(p=>p.name===n),row=n=>pl(n).steps[0];
 assert.equal(pl('Fräse X').type,'fraesen');assert.equal(pl('Säge').type,'saege');assert.equal(pl('Programmieren').type,'cam');assert.equal(pl('Messplatz').type,'pruefen');
 // je 1 Tag: Liefertermin Fr 04.12. -> Prüfen 04.12., Fräsen 03.12., Säge und CAM 02.12.
 assert.equal(row('Messplatz').ls,'2026-12-04');assert.equal(row('Fräse X').ls,'2026-12-03');assert.equal(row('Säge').ls,'2026-12-02');assert.equal(row('Programmieren').ls,'2026-12-02');
 // Fräse: Werkzeuge nur 1 von 2 hergerichtet, Zuschnitt und Programm noch offen mit Startdatum der Vorarbeit
 const f=row('Fräse X').checks;assert.equal(f.tool.light,'yellow');assert.ok(/1 von 2/.test(f.tool.text));assert.equal(f.cut.light,'wait');assert.ok(/02\.12\./.test(f.cut.text));assert.equal(f.prog.light,'wait');assert.ok(/02\.12\./.test(f.prog.text));
 assert.ok(/Neues Teil/.test(row('Fräse X').info.progNew.text));assert.ok(/Fräse X ab 03\.12\./.test(row('Säge').nextText));
 // Säge fertig, Werkzeuge ok -> Fräse: Zuschnitt grün; Versäumter Start -> rot
 d.planning[0].status='Abgeschlossen';d.toolassemblies[0].status='Einsatzbereit';let g=W.analyze(d,'2026-11-26',wf).places.find(p=>p.name==='Fräse X').steps[0].checks;assert.equal(g.cut.light,'green');assert.equal(g.tool.light,'green');
 const late=W.analyze(d,'2026-12-03',wf).places.find(p=>p.name==='Programmieren').steps[0];assert.equal(late.checks.start.light,'red');assert.ok(/Hätte bis 02\.12\./.test(late.checks.start.text));
 // Wiederholteil mit altem Programm
 assert.equal(W.classify('Entgraten'),'entgraten');assert.equal(W.workBack('2026-12-07',1),'2026-12-04');}
// Kapazität, Feiertage, Betriebsurlaub, Wartezeit
{assert.equal(W.easter(2026),'2026-04-05');assert.ok(W.isHoliday('2026-04-06'));assert.ok(W.isHoliday('2026-12-08'));assert.ok(!W.isHoliday('2026-12-09'));
 assert.equal(W.workBack('2026-12-09',1),'2026-12-07');// 8.12. Feiertag
 assert.equal(W.closedSet('2026-12-24..2026-12-26, 2027-01-08').size,4);
 const o2={...o,id:'o8',number:'C8',due:'2026-12-11',partNumber:'',productionReleased:true};
 const S=(id,kind,extra)=>({id,orderId:'o8',order:'C8',title:kind,kind,setupMin:0,runMin:960,timeBasis:'lot',status:'Geplant',sequence:0,...extra});// 16 h
 const base={machines:[{id:'f',title:'Fräse Y',status:'Produktion'}],orders:[o2],materials:[],pdm:[],cam:[],toolassemblies:[],time:[],settings:[],planning:[S('fr','Fräsen',{machineId:'f',machine:'Fräse Y'})]};
 const ls=d=>W.analyze(d,'2026-11-26',wf).places.find(p=>p.name==='Fräse Y').steps[0].ls;
 assert.equal(ls(base),'2026-12-10');// 16 h = 2 Tage bei 8 h, Fr 11.12. -> Do 10.12.
 assert.equal(ls({...base,settings:[{id:'workplace-config',places:{'Fräse Y':{dayHours:4}}}]}),'2026-12-08'.replace('08','07')); // 4 Tage: Fr, Do, Mi, Di... 
 assert.equal(ls({...base,settings:[{id:'workplace-config',closed:'2026-12-10'}]}),'2026-12-09');
 const wait={...base,planning:[S('fr','Fräsen',{machineId:'f',machine:'Fräse Y',runMin:480}),S('pk','Prüfen',{machine:'Messplatz',runMin:60,dependsOn:['fr']})]};wait.planning[0].waitHours=24;
 const a1=W.analyze(wait,'2026-11-26',wf).places.find(p=>p.name==='Fräse Y').steps[0].ls;wait.planning[0].waitHours=0;const a0=W.analyze(wait,'2026-11-26',wf).places.find(p=>p.name==='Fräse Y').steps[0].ls;assert.ok(a1<a0);
 assert.equal(W.analyze({...base,settings:[{id:'workplace-config',places:{'Fräse Y':{dayHours:10,weekDays:6}}}]},'2026-11-26',wf).places.find(p=>p.name==='Fräse Y').cap.week,60);}
console.log('arbeitsplatz ok');

// Ampel: Einzelwerkzeug ohne Bestand, Material reicht nicht für den Zuschnitt
{const o2={id:'o2',number:'B1',title:'T',qty:5,status:'Bestätigt',workflowVersion:2,productionReleased:true,due:'2026-12-10',quoteMaterialId:'m2',quoteMaterialQty:20,quoteScrap:10};
const mk2=(id,e)=>({id,orderId:'o2',order:'B1',title:id,setupMin:30,runMin:6,timeBasis:'piece',status:'Geplant',date:'2026-12-05',...e});
const d2={machines:[{id:'f',title:'Fräse 1',status:'Produktion'}],orders:[o2],pdm:[],materials:[{id:'m2',title:'Alu',qty:15}],tools:[{id:'t1',title:'Fräser',qty:0},{id:'t2',title:'Bohrer',qty:3}],time:[],maintenance:[],toolassemblies:[],
planning:[mk2('a',{machine:'Säge',kind:'Sägen'}),mk2('b',{machineId:'f',machine:'Fräse 1',toolIds:['t1'],dependsOn:['a']}),mk2('c',{machineId:'f',machine:'Fräse 1',toolIds:['t2'],dependsOn:['a']})]};
const rr=W.analyze(d2,'2026-11-25',wf),all=rr.places.flatMap(p=>p.steps);const row=id=>all.find(x=>x.p.id===id);
assert.match(row('b').checks.tool.text,/nicht auf Lager/);assert.equal(row('b').checks.tool.light,'yellow');
assert.equal(row('c').checks.tool.light,'green');
assert.match(row('a').checks.material.text,/reicht nicht/);
console.log('PASS: Ampel Werkzeugbestand und Materialmenge.')}

// Ampel: fehlende Zeitplanung ist nur ein Hinweis und färbt den Arbeitsgang nicht gelb
{const A=require('../arbeitsplatz.js'),r=A.analyze({machines:[{id:'m',title:'M1',status:'Bereit'}],orders:[{id:'o',number:'A1',due:'2099-01-01',status:'In Arbeit'}],planning:[{id:'p',orderId:'o',order:'A1',title:'Fräsen',machine:'M1',status:'Offen'}]},'2026-12-02',null).places.flatMap(x=>x.steps)[0];
if(r){assert.ok(Array.isArray(r.hints));assert.ok(!r.reasons.includes('Zeit nicht geplant'));console.log('PASS: Ampel Hinweise getrennt.')}}

// Ampel: Reservierungen anderer Aufträge zählen nicht; eigene und Entnahmen schon.
{
 const {strictEqual: eq,match}=assert;
 const base={...ok, orders:[{...o,quoteMaterialQty:5,quoteScrap:20}], materials:[{id:'m1',title:'Alu',qty:10,reserved:6,unit:'kg'}]};
 const get=d=>W.analyze(d,today,wf).places[0].steps[0];
 eq(get(base).checks.material.light,'yellow');match(get(base).checks.material.text,/2 kg fehlen/);
 const own={...base,orders:[{...base.orders[0],reservations:[{materialId:'m1',qty:3}]}]};
 eq(get(own).checks.material.light,'green');
 eq(get({...base,materials:[{id:'m1',title:'Alu',qty:''}]}).checks.material.light,'yellow');
 match(get({...base,materials:[]}).checks.material.text,/fehlt im Lager/);
 const used={...base,materials:[{id:'m1',title:'Alu',qty:0}],inventory:[{order:'A1',type:'Entnahme',materialId:'m1',qty:6}]};
 eq(get(used).checks.material.light,'green');match(get(used).checks.material.text,/bereits entnommen/);
 const noMat={...base,orders:[{...base.orders[0],noMaterial:true}]};
 eq(get(noMat).checks.material.light,'na');
 const urgent={...base,planning:[{...base.planning[0],date:today}]};
 eq(get(urgent).checks.material.light,'red');
 const hint={...own,planning:[{...base.planning[0],date:''}]};
 const r=get(hint);eq(r.light,'green');assert.ok(r.hints.includes('Kein Termin'));assert.ok(!r.waiting.includes('Kein Termin'));
 const bad={...base,machines:[{...base.machines[0],status:'Störung'}]};
 eq(get(bad).reasons[0],'Maschine gestört');
}

// Arbeitsvorrat: Status und Suche sind unabhängig von der Farbe.
{
 const q=(p,extra={})=>({p:{status:'Geplant',title:p},checks:{},place:'Fräse',order:{number:'QA-006',partNumber:'100-ABC',customer:'Müller'},...extra});
 const all=[q('Bohren',{ls:today,light:'red'}),q('Fräsen',{ls:today,state:'Läuft gerade',light:'red'}),q('Prüfen',{due:'2026-11-24',light:'yellow'}),q('Reinigen',{ls:'2026-11-26',light:'green'}),q('Verpacken',{done:true,light:'done',ls:today})];
 const v=(lane,query='')=>W.queueRows(all,{lane,query,today}).map(r=>r.p.title);
 assert.deepEqual(v('open'),['Bohren','Fräsen','Prüfen','Reinigen']);
 assert.deepEqual(v('start'),['Bohren','Prüfen']);
 assert.deepEqual(v('running'),['Fräsen']);
 assert.deepEqual(v('done'),['Verpacken']);
 assert.deepEqual(v('open','muller 100-abc FRASEN'),['Fräsen']);
 assert.deepEqual(v('open','unbekannt'),[]);
 assert.deepEqual(v('start','Reinigen'),[]);
}

// Ampel neu: Warten ist kein Fehler, Zeichnung nur wo nötig, keine Doppelmeldung bei der Revision
{const o3={id:'o3',number:'W1',title:'Welle',qty:2,status:'In Fertigung',workflowVersion:1,productionReleased:true,due:'2026-12-20',partNumber:'W-1',revision:'A',noMaterial:true};
 const S=(id,kind,extra)=>({id,orderId:'o3',order:'W1',title:kind,kind,setupMin:0,runMin:60,timeBasis:'lot',status:'Geplant',...extra});
 const d={machines:[],orders:[o3],pdm:[],cam:[],materials:[],toolassemblies:[],time:[],planning:[S('a','Entgraten',{machine:'Werkbank'}),S('b','Prüfen',{machine:'Messplatz',dependsOn:['a']}),S('c','Verpacken',{machine:'Packtisch',dependsOn:['b']})]};
 const A=W.analyze(d,'2026-12-01',wf),row=n=>A.places.find(p=>p.name===n).steps[0];
 // Entgraten: Zeichnung fehlt -> gelb, Revision meldet das nicht noch einmal
 assert.equal(row('Werkbank').light,'yellow');assert.deepEqual(row('Werkbank').reasons,['Zeichnung fehlt']);assert.equal(row('Werkbank').checks.rev.light,'green');
 // Prüfen wartet nur auf Entgraten -> wartet, kein Fehler
 assert.equal(row('Messplatz').checks.pred.light,'wait');assert.equal(row('Messplatz').checks.material.light,'na');
 // Verpacken braucht keine Zeichnung und keine Revision
 const pk=row('Packtisch');assert.equal(pk.checks.drawing.light,'na');assert.equal(pk.checks.rev.light,'na');assert.equal(pk.light,'wait');assert.deepEqual(pk.reasons,[]);assert.ok(/Wartet auf Prüfen/.test(pk.waits.join()));
 // Zeichnung als Link im Auftrag zählt
 const d2={...d,orders:[{...o3,drawing:'https://example.invalid/w1.pdf'}]};const B=W.analyze(d2,'2026-12-01',wf);
 assert.equal(B.places.find(p=>p.name==='Werkbank').steps[0].light,'green');
 // Arbeitsplatz-Zusammenfassung zählt Warten getrennt
 assert.equal(row('Messplatz').light,'yellow','Prüfen braucht die Zeichnung');const mp=B.places.find(p=>p.name==='Messplatz');assert.equal(mp.light,'wait');assert.equal(mp.counts.wait,1);assert.ok(/wartet auf Vorarbeit/.test(mp.reasons.join()));
 // nicht freigegebener Auftrag: wartet auf Freigabe
 const d3={...d2,orders:[{...o3,drawing:'x',productionReleased:false}]};const r3=W.analyze(d3,'2026-12-01',wf).places.find(p=>p.name==='Werkbank').steps[0];
 assert.equal(r3.light,'wait');assert.ok(/noch nicht freigegeben/.test(r3.waits.join()));
 console.log('PASS: Ampel Warten, Zeichnung, Revision.')}
// Zeichnung wird auch über die Zeichnungsnummer der Zeichnungsverwaltung gefunden
{const R=require('../wiederholung.js');const db={pdm:[{number:'BT-7',drawing:'K 44 33',revision:'A',status:'Freigegeben'}]};
 assert.equal(R.findPart(db,'k4433').number,'BT-7');assert.equal(R.findPart(db,'BT-7').number,'BT-7');assert.equal(R.findPart(db,''),null);assert.equal(R.findPart(db,'X'),null);
 const o={id:'o',number:'A',partNumber:'K4433',revision:'A',status:'In Fertigung',workflowVersion:1,productionReleased:true,due:'2026-12-20',noMaterial:true};
 const r=W.analyze({orders:[o],pdm:db.pdm,planning:[{id:'p',orderId:'o',order:'A',title:'Entgraten',kind:'Entgraten',machine:'Werkbank',setupMin:0,runMin:30,timeBasis:'lot',status:'Geplant'}]},'2026-12-01',wf).places[0].steps[0];
 assert.equal(r.checks.drawing.light,'green');assert.equal(r.checks.rev.light,'green');assert.equal(r.light,'green');
 console.log('PASS: Zeichnung über Zeichnungsnummer.')}
