// Werkstatt-Brücke: reine Umrechnung der Druckerdaten in ein gemeinsames Format. Ohne Netzwerk, damit es testbar bleibt.
'use strict';

// Bambu Lab (P1S, P1P, X1, A1) schickt über MQTT oft nur geänderte Felder. Hier wird zum letzten Stand zusammengeführt.
function mergeBambu(prev, msg){
  const p = msg && msg.print;
  if(!p || typeof p !== 'object') return prev || {};
  const next = {...(prev || {})};
  for(const [k, v] of Object.entries(p)){
    if(k === 'ams' && v && typeof v === 'object') next.ams = {...(next.ams || {}), ...v};
    else next[k] = v;
  }
  return next;
}

const BAMBU_STATE = {RUNNING:'druckt', PREPARE:'druckt', SLICING:'druckt', PAUSE:'pause', FINISH:'fertig', FAILED:'fehler', IDLE:'bereit'};
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : null; };
const clamp = (v, a, b) => v === null ? null : Math.min(b, Math.max(a, Math.round(v)));
const hexColor = c => /^[0-9a-f]{6}/i.test(String(c || '')) ? '#' + String(c).slice(0, 6).toUpperCase() : null;

function bambuFilament(s){
  const out = [], now = String(s.ams && s.ams.tray_now != null ? s.ams.tray_now : '');
  for(const unit of (s.ams && Array.isArray(s.ams.ams) ? s.ams.ams : [])){
    for(const t of (Array.isArray(unit.tray) ? unit.tray : [])){
      if(!t || !t.tray_type) continue;
      const slot = Number(unit.id || 0) * 4 + Number(t.id || 0);
      out.push({typ:String(t.tray_type).slice(0, 20), farbe:hexColor(t.tray_color), aktiv:now !== '' && String(slot) === now, rest:clamp(num(t.remain), 0, 100)});
    }
  }
  const vt = s.vt_tray;
  if(vt && vt.tray_type) out.push({typ:String(vt.tray_type).slice(0, 20), farbe:hexColor(vt.tray_color), aktiv:now === '254', rest:null, extern:true});
  return out.slice(0, 8);
}

function bambuStatus(s, online){
  if(!online) return {zustand:'offline'};
  const st = String(s.gcode_state || '').toUpperCase();
  let zustand = BAMBU_STATE[st] || 'bereit';
  const err = num(s.print_error);
  const active = zustand === 'druckt' || zustand === 'pause';
  const fehler = err && err !== 0 && (zustand === 'fehler' || zustand === 'pause') ? 'Fehlercode ' + err.toString(16).toUpperCase().padStart(8, '0') + ' (in der Bambu-App nachsehen)' : null;
  if(fehler && zustand === 'pause') zustand = 'fehler';
  return {
    zustand,
    fortschritt: active || zustand === 'fertig' ? clamp(num(s.mc_percent), 0, 100) : null,
    rest_min: active ? clamp(num(s.mc_remaining_time), 0, 100000) : null,
    auftrag: s.subtask_name ? String(s.subtask_name).slice(0, 200) : null,
    schicht: active ? clamp(num(s.layer_num), 0, 1e6) : null,
    schichten: active ? clamp(num(s.total_layer_num), 0, 1e6) : null,
    fehler,
    filament: bambuFilament(s)
  };
}

// Moonraker (Klipper): Snapmaker U1 und andere Klipper-Drucker. Antwort von /printer/objects/query?print_stats&display_status&virtual_sdcard
const MOON_STATE = {printing:'druckt', paused:'pause', complete:'fertig', error:'fehler', cancelled:'bereit', standby:'bereit'};
function moonrakerStatus(json, online){
  if(!online) return {zustand:'offline'};
  const st = (json && json.result && json.result.status) || {};
  const ps = st.print_stats || {}, zustand = MOON_STATE[ps.state] || 'bereit', active = zustand === 'druckt' || zustand === 'pause';
  const prog = num(st.display_status && st.display_status.progress) || num(st.virtual_sdcard && st.virtual_sdcard.progress) || 0;
  const dur = num(ps.print_duration);
  const rest = active && prog > 0.01 && dur ? (dur / prog - dur) / 60 : null;
  const info = ps.info || {};
  return {
    zustand,
    fortschritt: active || zustand === 'fertig' ? clamp(zustand === 'fertig' ? 100 : prog * 100, 0, 100) : null,
    rest_min: rest === null ? null : clamp(rest, 0, 100000),
    auftrag: ps.filename ? String(ps.filename).replace(/\.(gcode|3mf)$/i, '').slice(0, 200) : null,
    schicht: active ? clamp(num(info.current_layer), 0, 1e6) : null,
    schichten: active ? clamp(num(info.total_layer), 0, 1e6) : null,
    fehler: zustand === 'fehler' && ps.message ? String(ps.message).slice(0, 300) : null,
    filament: []
  };
}

// Kamera im Bambu P1S/P1P/A1: TLS auf Port 6000, erst ein 80-Byte-Anmeldepaket, dann Bilder mit 16-Byte-Kopf.
function bambuCameraAuth(accessCode){
  const b = Buffer.alloc(80);
  b.writeUInt32LE(0x40, 0); b.writeUInt32LE(0x3000, 4);
  b.write('bblp', 16, 32, 'ascii');
  b.write(String(accessCode || ''), 48, 32, 'ascii');
  return b;
}
// Sucht im empfangenen Datenstrom das erste vollständige JPEG. Gibt {jpeg, rest} zurück; jpeg ist null, solange es unvollständig ist.
function bambuCameraFrame(buf){
  if(buf.length < 16) return {jpeg:null, rest:buf};
  const size = buf[0] | (buf[1] << 8) | (buf[2] << 16);
  if(size <= 0 || size > 5e6) return {jpeg:null, rest:Buffer.alloc(0), kaputt:true};
  if(buf.length < 16 + size) return {jpeg:null, rest:buf};
  const jpeg = buf.subarray(16, 16 + size);
  const ok = jpeg[0] === 0xFF && jpeg[1] === 0xD8 && jpeg[size - 2] === 0xFF && jpeg[size - 1] === 0xD9;
  return {jpeg: ok ? Buffer.from(jpeg) : null, rest:buf.subarray(16 + size), kaputt:!ok};
}
const isJpeg = b => Buffer.isBuffer(b) && b.length > 4 && b[0] === 0xFF && b[1] === 0xD8;

// Prüft die Konfiguration und gibt verständliche Fehler zurück.
// Felder, in denen noch ein Platzhalter mit „?“ aus config.beispiel.json steht.
function offeneFelder(g){ return g ? ['nummer', 'ip', 'seriennummer', 'zugangscode', 'rtsp', 'kamera_url'].filter(k => typeof g[k] === 'string' && g[k].includes('?')) : []; }
// Nicht ausgefüllte Geräte überspringen, solange mindestens eines ausgefüllt ist. So kann man mit einem Drucker anfangen.
function ohneOffene(c){
  const list = c && Array.isArray(c.geraete) ? c.geraete : [];
  const offen = list.filter(g => offeneFelder(g).length);
  if(!offen.length || offen.length === list.length) return {cfg:c, uebersprungen:[]};
  return {cfg:Object.assign({}, c, {geraete:list.filter(g => !offen.includes(g))}), uebersprungen:offen};
}
function checkConfig(c){
  const errs = [];
  if(!c || typeof c !== 'object') return ['config.json ist leer oder kein JSON.'];
  const list = Array.isArray(c.geraete) ? c.geraete : [];
  if(!list.length) errs.push('In „geraete“ steht noch kein Gerät.');
  const seen = new Set();
  list.forEach((g, i) => {
    const wo = 'Gerät ' + (i + 1) + (g && g.name ? ' (' + g.name + ')' : '');
    if(!g || !g.nummer) errs.push(wo + ': „nummer“ fehlt (Maschinennummer aus Rohling, z. B. MA-00001).');
    else if(seen.has(g.nummer) && !String(g.nummer).includes('?')) errs.push(wo + ': Nummer ' + g.nummer + ' kommt doppelt vor.');
    else seen.add(g.nummer);
    if(!g || !['bambu', 'moonraker', 'kamera'].includes(g.typ)) errs.push(wo + ': „typ“ muss bambu, moonraker oder kamera sein.');
    if(g && (g.typ === 'bambu' || g.typ === 'moonraker') && !g.ip) errs.push(wo + ': „ip“ fehlt.');
    if(g && g.typ === 'bambu' && (!g.seriennummer || !g.zugangscode)) errs.push(wo + ': „seriennummer“ und „zugangscode“ (LAN-Zugangscode vom Druckerdisplay) fehlen.');
    if(g && g.typ === 'kamera' && !g.kamera_url && !g.rtsp) errs.push(wo + ': „kamera_url“ (Standbild-Adresse) oder „rtsp“ fehlt.');
    const offen = offeneFelder(g);
    if(offen.length) errs.push(wo + ': noch nicht ausgefüllt (' + offen.join(', ') + '). Die Fragezeichen durch die echten Werte ersetzen.');
  });
  if(c.supabase && c.supabase.email && (!c.supabase.url || !c.supabase.key || !c.supabase.passwort)) errs.push('supabase: url, key, email und passwort gehören zusammen.');
  return errs;
}

module.exports = {mergeBambu, bambuStatus, moonrakerStatus, bambuCameraAuth, bambuCameraFrame, isJpeg, checkConfig, offeneFelder, ohneOffene};
