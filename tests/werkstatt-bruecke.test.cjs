// Werkstatt-Brücke: Druckerdaten (Bambu, Moonraker), Kamera-Protokoll, Konfiguration, Datenbank und Anzeige in Rohling.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const S=require('../werkstatt-bruecke/status.js'),root=path.join(__dirname,'..');
// Bambu schickt Teil-Meldungen: zusammenführen, nicht überschreiben
let st=S.mergeBambu({}, {print:{gcode_state:'RUNNING',mc_percent:10,mc_remaining_time:95,subtask_name:'Halter',layer_num:3,total_layer_num:120,ams:{tray_now:'1',ams:[{id:'0',tray:[{id:'0',tray_type:'PLA',tray_color:'000000FF',remain:80},{id:'1',tray_type:'PETG',tray_color:'C8322DFF',remain:40}]}]}}});
st=S.mergeBambu(st,{print:{mc_percent:11,layer_num:4}});st=S.mergeBambu(st,{info:{}});
let b=S.bambuStatus(st,true);
assert.deepEqual([b.zustand,b.fortschritt,b.rest_min,b.auftrag,b.schicht,b.schichten],['druckt',11,95,'Halter',4,120]);
assert.deepEqual(b.filament.map(f=>[f.typ,f.farbe,f.aktiv]),[['PLA','#000000',false],['PETG','#C8322D',true]]);
assert.equal(S.bambuStatus(st,false).zustand,'offline');
b=S.bambuStatus({...st,gcode_state:'PAUSE',print_error:0x0300400C},true);assert.equal(b.zustand,'fehler');assert.match(b.fehler,/0300400C/);
b=S.bambuStatus({...st,gcode_state:'IDLE'},true);assert.deepEqual([b.zustand,b.fortschritt,b.rest_min],['bereit',null,null]);
b=S.bambuStatus({gcode_state:'FINISH',mc_percent:100,vt_tray:{tray_type:'TPU',tray_color:'FFFFFFFF'},ams:{tray_now:'254'}},true);assert.equal(b.zustand,'fertig');assert.deepEqual(b.filament,[{typ:'TPU',farbe:'#FFFFFF',aktiv:true,rest:null,extern:true}]);
// Moonraker (Snapmaker U1): Restzeit aus Dauer und Fortschritt
const m=S.moonrakerStatus({result:{status:{print_stats:{state:'printing',filename:'Griff.gcode',print_duration:1800,info:{current_layer:10,total_layer:40}},display_status:{progress:0.25}}}},true);
assert.deepEqual([m.zustand,m.fortschritt,m.rest_min,m.auftrag,m.schicht],['druckt',25,90,'Griff',10]);
assert.equal(S.moonrakerStatus({result:{status:{print_stats:{state:'error',message:'Düse verstopft'}}}},true).fehler,'Düse verstopft');
// Kamera-Protokoll P1S: 80-Byte-Anmeldung, Bild mit 16-Byte-Kopf, auch stückweise
const a=S.bambuCameraAuth('12345678');assert.equal(a.length,80);assert.equal(a.readUInt32LE(0),0x40);assert.equal(a.readUInt32LE(4),0x3000);assert.equal(a.subarray(16,20).toString(),'bblp');assert.equal(a.subarray(48,56).toString(),'12345678');assert.equal(a[56],0);
const jpg=Buffer.concat([Buffer.from([0xFF,0xD8,0xFF,0xE0]),Buffer.alloc(500,1),Buffer.from([0xFF,0xD9])]),h=Buffer.alloc(16);h.writeUIntLE(jpg.length,0,3);const all=Buffer.concat([h,jpg,Buffer.from('rest')]);
assert.equal(S.bambuCameraFrame(all.subarray(0,200)).jpeg,null);const f=S.bambuCameraFrame(all);assert.ok(f.jpeg.equals(jpg));assert.equal(f.rest.toString(),'rest');
const bad=Buffer.from(all);bad[16]=0;assert.equal(S.bambuCameraFrame(bad).kaputt,true);
// Konfiguration: verständliche Fehler
{const beispiel=JSON.parse(fs.readFileSync(path.join(root,'werkstatt-bruecke','config.beispiel.json'),'utf8'));
 const e=S.checkConfig(beispiel);assert.equal(e.length,beispiel.geraete.length,'jedes Beispielgerät meldet „noch nicht ausgefüllt“');assert.ok(e.every(x=>/noch nicht ausgefüllt/.test(x)));
 assert.equal(beispiel.supabase.email,'','Beispiel meldet ohne Konto nur lokal');
 const voll=JSON.parse(JSON.stringify(beispiel));voll.geraete.forEach((g,i)=>{g.nummer='MA-0000'+(i+1);g.ip='192.168.1.'+(50+i);if(g.typ==='bambu'){g.seriennummer='01P00A000000000';g.zugangscode='12345678'}});
 assert.deepEqual(S.checkConfig(voll),[],'ausgefüllt ohne Fehler');
 const teil=JSON.parse(JSON.stringify(beispiel));Object.assign(teil.geraete[0],voll.geraete[0]);const o=S.ohneOffene(teil);
 assert.equal(o.cfg.geraete.length,1,'nur der ausgefüllte Drucker bleibt');assert.equal(o.uebersprungen.length,2);assert.deepEqual(S.checkConfig(o.cfg),[]);
 assert.equal(S.ohneOffene(beispiel).cfg.geraete.length,3,'alles offen: nichts überspringen, Prüfung meldet es');
 for(const f of ['start-windows.bat','pruefen-windows.bat']){const b=fs.readFileSync(path.join(root,'werkstatt-bruecke',f),'utf8');assert.ok(/\r\n/.test(b)&&!/[^\r]\n/.test(b),f+' mit Windows-Zeilenenden');assert.match(b,/cd \/d "%~dp0"/);for(const l of b.split('\r\n'))if(/^echo/i.test(l))assert.ok(!/[()&|<>^%!]/.test(l),f+': Sonderzeichen in '+l);assert.ok(!/\(\s*$/m.test(b),f+': keine Klammer-Blöcke')}}
assert.ok(S.checkConfig({geraete:[{nummer:'A',typ:'bambu',ip:'1'},{nummer:'A',typ:'drucker'}]}).join('|').match(/zugangscode.*doppelt.*typ/s));
// Geheimnisse bleiben aus dem Repository
assert.match(fs.readFileSync(path.join(root,'werkstatt-bruecke','.gitignore'),'utf8'),/^config\.json$/m);
const br=fs.readFileSync(path.join(root,'werkstatt-bruecke','bruecke.js'),'utf8');assert.ok(!/publish\([^)]*(print|gcode_line|stop|pause|resume)/i.test(br.replace(/command:'pushall'/,'')),'Brücke liest nur');
// Datenbank: nur über Funktionen, Schreiben nicht für viewer, Bildgröße begrenzt
const sql=fs.readFileSync(path.join(root,'supabase','werkstatt.sql'),'utf8');
for(const t of ['werkstatt_live','werkstatt_bild'])assert.ok(sql.includes('alter table public.'+t+' enable row level security;')&&sql.includes('revoke all on public.'+t+' from anon, authenticated;'));
assert.ok(sql.includes('team_is_viewer(org)')&&/char_length\(jpeg\) <= 600000/.test(sql)&&sql.includes("left(p_jpeg,4)<>'/9j/'"));
for(const fn of ['werkstatt_melden(jsonb)','werkstatt_bild_melden(text,text)','werkstatt_live()','werkstatt_bild(text)'])assert.ok(sql.includes('revoke all on function public.'+fn+' from public, anon;')&&sql.includes('grant execute on function public.'+fn+' to authenticated;'),fn);
// App: Anzeige an der Maschine
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');const src=n=>{const i=app.indexOf('function '+n+'(');let d=0,j=app.indexOf('{',i);for(;j<app.length;j++){if(app[j]==='{')d++;else if(app[j]==='}'&&--d===0)break}return app.slice(i,j+1)};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const html=new Function('esc','actionButton','WS_LABEL',src('werkstattLiveHtml')+';return werkstattLiveHtml')(esc,(l,a,v)=>'<button data-'+a+'="'+esc(v)+'">'+l+'</button>',{druckt:'Druckt',offline:'Nicht erreichbar'});
const now=Date.parse('2026-12-25T10:00:00Z'),w={nummer:'MA-00001',zustand:'druckt',fortschritt:38,rest_min:84,auftrag:'<b>Halter</b>',schicht:53,schichten:140,fehler:null,filament:[{typ:'PETG',farbe:'#8D949B',aktiv:true,rest:55},{typ:'X',farbe:'red;background:url(x)',aktiv:false}],hat_bild:true,gemeldet:new Date(now-60000).toISOString()};
let out=html(w,now);assert.ok(out.includes('Druckt')&&out.includes('value="38"')&&out.includes('noch 1 h 24 min')&&out.includes('Schicht 53 von 140')&&out.includes('&lt;b&gt;Halter')&&out.includes('data-ws-bild="MA-00001"'));
assert.ok(out.includes('style="background:#8D949B"')&&!out.includes('url(x)'),'nur geprüfte Farben');
out=html({...w,gemeldet:new Date(now-10*60000).toISOString()},now);assert.ok(out.includes('Keine Meldung')&&out.includes('seit 10 Minuten')&&!out.includes('<progress'));
assert.ok(app.includes('id="floorLive" data-nummer="')&&app.includes("teamCall('werkstatt_live',{})")&&app.includes("teamCall('werkstatt_bild',{p_nummer:num})")&&/else if\(d\.wsBild\)\{werkstattBild\(d\.wsBild\)\}/.test(app));
console.log('PASS: Werkstatt-Brücke (Bambu, Moonraker, Kamera, Datenbank, Anzeige).');
