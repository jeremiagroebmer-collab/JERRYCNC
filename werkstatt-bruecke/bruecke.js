#!/usr/bin/env node
// Werkstatt-Brücke für Rohling.
// Läuft auf einem PC oder Raspberry Pi im Werkstatt-Netz, liest Drucker und Kameras und
//  1. zeigt alles auf einer Seite im Werkstatt-Netz (http://<IP-dieses-Geräts>:8787),
//  2. meldet es auf Wunsch an Rohling (Supabase), damit es in der App an der Maschine erscheint.
// Die Brücke liest nur. Sie startet, stoppt oder verändert keinen Druck.
// Start: node bruecke.js            Einmal alles prüfen: node bruecke.js --pruefen
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), tls = require('tls'), {spawn} = require('child_process');
const S = require('./status.js');

const args = process.argv.slice(2), CHECK = args.includes('--pruefen');
const cfgPath = path.resolve(args.find(a => !a.startsWith('--')) || path.join(__dirname, 'config.json'));
const log = (...a) => console.log(new Date().toLocaleTimeString('de-DE'), ...a);
let cfg;
try { cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')); }
catch(e) { console.error('Konfiguration nicht lesbar: ' + cfgPath + '\n' + e.message + '\nTipp: config.beispiel.json nach config.json kopieren und ausfüllen.'); process.exit(1); }
{ const o = S.ohneOffene(cfg); cfg = o.cfg; o.uebersprungen.forEach(g => console.log('Übersprungen, noch nicht ausgefüllt: ' + (g.name || g.nummer))); }
const errs = S.checkConfig(cfg);
if(errs.length){ console.error('Bitte config.json korrigieren:\n- ' + errs.join('\n- ')); process.exit(1); }

const INTERVAL = Math.max(5, Number(cfg.intervall_sekunden) || 15) * 1000;
const NUR_BILDER = cfg.nur_bilder === true;
if(NUR_BILDER) console.log('Nur Kamerabilder: Den Zustand meldet ein anderes Gerät, z. B. der ESP32.');
const PIC_ACTIVE = Math.max(20, Number(cfg.bild_sekunden) || 60) * 1000;
const PIC_IDLE = Math.max(60, Number(cfg.bild_sekunden_leerlauf) || 600) * 1000;
const MAX_UPLOAD = 450000; // Bytes, passt zur Grenze in supabase/werkstatt.sql
const devices = cfg.geraete.map(g => ({g, raw:{}, status:{zustand:g.typ === 'kamera' ? 'kamera' : 'offline'}, seen:0, pic:null, picAt:0, picTry:0, picErr:'', err:''}));

// ---------- Bambu Lab: MQTT über TLS, Port 8883, Benutzer bblp, Passwort = LAN-Zugangscode ----------
function startBambu(d){
  let mqtt;
  try { mqtt = require('mqtt'); } catch { d.err = 'Paket „mqtt“ fehlt. Im Ordner werkstatt-bruecke einmal „npm install“ ausführen.'; log(d.g.name + ': ' + d.err); return; }
  const topic = 'device/' + d.g.seriennummer;
  const c = mqtt.connect('mqtts://' + d.g.ip + ':8883', {username:'bblp', password:String(d.g.zugangscode), rejectUnauthorized:false, reconnectPeriod:15000, connectTimeout:10000, clientId:'rohling-bruecke-' + Math.random().toString(16).slice(2, 10)});
  const pushall = () => c.connected && c.publish(topic + '/request', JSON.stringify({pushing:{sequence_id:String(Date.now() % 1e6), command:'pushall'}}));
  c.on('connect', () => { d.err = ''; log(d.g.name + ': verbunden.'); c.subscribe(topic + '/report', e => { if(e) d.err = 'Abo abgelehnt: ' + e.message; else pushall(); }); });
  c.on('message', (_t, buf) => { try { d.raw = S.mergeBambu(d.raw, JSON.parse(buf.toString('utf8'))); d.seen = Date.now(); } catch {} });
  c.on('error', e => { d.err = /Not authorized|Bad username/i.test(e.message) ? 'Zugangscode falsch oder LAN-Zugriff aus. Zugangscode am Drucker prüfen (Einstellungen, WLAN).' : e.message; });
  c.on('offline', () => log(d.g.name + ': nicht erreichbar, neuer Versuch läuft.'));
  setInterval(pushall, 5 * 60000); // P1-Drucker nicht zu oft komplett abfragen
  d.close = () => c.end(true);
}
function bambuSnapshot(d){
  return new Promise((resolve, reject) => {
    let buf = Buffer.alloc(0), done = false;
    const sock = tls.connect({host:d.g.ip, port:6000, rejectUnauthorized:false, timeout:10000}, () => sock.write(S.bambuCameraAuth(d.g.zugangscode)));
    const end = (e, jpg) => { if(done) return; done = true; sock.destroy(); e ? reject(e) : resolve(jpg); };
    sock.on('data', chunk => { buf = Buffer.concat([buf, chunk]); const f = S.bambuCameraFrame(buf); if(f.jpeg) end(null, f.jpeg); else if(f.kaputt) end(new Error('Kamerabild unlesbar')); else buf = f.rest; });
    sock.on('timeout', () => end(new Error('Kamera antwortet nicht (Port 6000). LAN-Liveview am Drucker an?')));
    sock.on('error', e => end(e));
    sock.on('end', () => end(new Error('Kamera hat die Verbindung beendet. Zugangscode prüfen.')));
  });
}

// ---------- Moonraker / Klipper (Snapmaker U1 u. a.): HTTP, Port 7125 ----------
async function pollMoonraker(d){
  const base = 'http://' + d.g.ip + ':' + (d.g.port || 7125);
  try {
    const r = await fetch(base + '/printer/objects/query?print_stats&display_status&virtual_sdcard', {headers:d.g.api_key ? {'X-Api-Key':d.g.api_key} : {}, signal:AbortSignal.timeout(6000)});
    if(r.status === 401 || r.status === 403) throw new Error('Moonraker verlangt einen API-Schlüssel („api_key“ in config.json).');
    if(!r.ok) throw new Error('Moonraker antwortet mit ' + r.status);
    d.raw = await r.json(); d.seen = Date.now(); d.err = '';
  } catch(e) { d.err = e.name === 'TimeoutError' || /fetch failed|ECONNREFUSED|EHOSTUNREACH/.test(e.message + (e.cause ? e.cause.code : '')) ? 'nicht erreichbar unter ' + base + '. Drucker an, IP-Adresse richtig, im selben Netz?' : e.message; }
}

// ---------- Kameras: Standbild-Adresse (HTTP) oder RTSP über ffmpeg ----------
async function httpSnapshot(url){
  const u = new URL(url), headers = {};
  if(u.username || u.password){ headers.Authorization = 'Basic ' + Buffer.from(decodeURIComponent(u.username) + ':' + decodeURIComponent(u.password)).toString('base64'); u.username = ''; u.password = ''; }
  const r = await fetch(u, {headers, signal:AbortSignal.timeout(10000)});
  if(r.status === 401) throw new Error('Kamera verlangt Anmeldung (Benutzer und Passwort in der Adresse, nur „Basic“-Anmeldung).');
  if(!r.ok) throw new Error('Kamera antwortet mit ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}
function rtspSnapshot(url){
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-rtsp_transport', 'tcp', '-i', url, '-frames:v', '1', '-vf', 'scale=960:-2', '-q:v', '6', '-f', 'image2', '-vcodec', 'mjpeg', 'pipe:1'], {stdio:['ignore', 'pipe', 'pipe']});
    const out = [], err = []; const t = setTimeout(() => p.kill('SIGKILL'), 15000);
    p.stdout.on('data', c => out.push(c)); p.stderr.on('data', c => err.push(c));
    p.on('error', e => { clearTimeout(t); reject(e.code === 'ENOENT' ? new Error('ffmpeg fehlt. Raspberry Pi: sudo apt install ffmpeg') : e); });
    p.on('close', () => { clearTimeout(t); const b = Buffer.concat(out); S.isJpeg(b) ? resolve(b) : reject(new Error('RTSP-Bild fehlgeschlagen: ' + (Buffer.concat(err).toString().trim().split('\n').pop() || 'keine Antwort'))); });
  });
}
function hasCamera(d){ return (d.g.typ === 'bambu' && d.g.kamera !== false) || !!d.g.kamera_url || !!d.g.rtsp; }
async function takePicture(d){
  d.picTry = Date.now();
  try {
    const jpg = d.g.rtsp ? await rtspSnapshot(d.g.rtsp) : d.g.kamera_url ? await httpSnapshot(d.g.kamera_url) : await bambuSnapshot(d);
    if(!S.isJpeg(jpg)) throw new Error('Antwort ist kein JPEG-Bild.');
    d.pic = jpg; d.picAt = Date.now(); d.picErr = '';
    return jpg;
  } catch(e) { d.picErr = e.message; return null; }
}

// ---------- Status für alle Geräte ----------
function statusOf(d){
  const fresh = Date.now() - d.seen < Math.max(90000, INTERVAL * 3);
  const st = d.g.typ === 'bambu' ? S.bambuStatus(d.raw, fresh) : d.g.typ === 'moonraker' ? S.moonrakerStatus(d.raw, fresh) : {zustand:'kamera'};
  return {nummer:d.g.nummer, name:d.g.name || d.g.nummer, quelle:d.g.typ, ...st};
}

// ---------- Melden an Rohling (Supabase), nur wenn in config.json eingetragen ----------
const sb = cfg.supabase && cfg.supabase.email ? {url:String(cfg.supabase.url).replace(/\/$/, ''), key:cfg.supabase.key, token:null, refresh:null, until:0, lastErr:0} : null;
async function sbLogin(){
  const body = sb.refresh && Date.now() < sb.until + 30 * 86400000 ? {refresh_token:sb.refresh} : {email:cfg.supabase.email, password:cfg.supabase.passwort};
  const grant = body.refresh_token ? 'refresh_token' : 'password';
  const r = await fetch(sb.url + '/auth/v1/token?grant_type=' + grant, {method:'POST', headers:{apikey:sb.key, 'Content-Type':'application/json'}, body:JSON.stringify(body), signal:AbortSignal.timeout(10000)});
  const j = await r.json().catch(() => ({}));
  if(!r.ok || !j.access_token){ sb.refresh = null; throw new Error('Anmeldung bei Rohling fehlgeschlagen' + (j.error_description || j.msg ? ': ' + (j.error_description || j.msg) : '') + '. E-Mail und Passwort des Brücken-Kontos prüfen.'); }
  sb.token = j.access_token; sb.refresh = j.refresh_token || null; sb.until = Date.now() + (Number(j.expires_in) || 3600) * 1000;
}
async function sbRpc(fn, payload){
  if(!sb.token || Date.now() > sb.until - 120000) await sbLogin();
  const call = () => fetch(sb.url + '/rest/v1/rpc/' + fn, {method:'POST', headers:{apikey:sb.key, Authorization:'Bearer ' + sb.token, 'Content-Type':'application/json'}, body:JSON.stringify(payload), signal:AbortSignal.timeout(15000)});
  let r = await call();
  if(r.status === 401){ sb.token = null; await sbLogin(); r = await call(); }
  if(!r.ok){ const t = await r.text().catch(() => ''); throw new Error(fn + ': ' + r.status + (/werkstatt_melden|werkstatt_bild_melden/.test(t) && r.status === 404 ? ' (supabase/werkstatt.sql ist noch nicht eingespielt)' : ' ' + t.slice(0, 200))); }
}
const sbWarn = e => { if(Date.now() - sb.lastErr > 60000){ sb.lastErr = Date.now(); log('Rohling: ' + e.message); } };

// ---------- Werkstatt-Seite im lokalen Netz ----------
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const LABEL = {druckt:'Druckt', pause:'Pause', fertig:'Fertig', fehler:'Fehler', bereit:'Bereit', offline:'Nicht erreichbar', kamera:'Kamera'};
function page(){
  const cards = devices.map(d => { const s = statusOf(d);
    return '<article class="' + esc(s.zustand) + '"><header><b>' + esc(s.name) + '</b><span>' + esc(LABEL[s.zustand] || s.zustand) + '</span></header>'
      + (d.pic ? '<img src="/bild/' + encodeURIComponent(d.g.nummer) + '.jpg?t=' + d.picAt + '" alt="Kamerabild ' + esc(s.name) + '">' : hasCamera(d) ? '<p class="leer">' + esc(d.picErr || 'Noch kein Bild') + '</p>' : '')
      + (s.fortschritt != null ? '<div class="bar"><i style="width:' + s.fortschritt + '%"></i></div><p>' + s.fortschritt + ' %' + (s.rest_min != null ? ' · noch ' + Math.floor(s.rest_min / 60) + ' h ' + (s.rest_min % 60) + ' min' : '') + (s.schicht != null && s.schichten ? ' · Schicht ' + s.schicht + '/' + s.schichten : '') + '</p>' : '')
      + (s.auftrag ? '<p>' + esc(s.auftrag) + '</p>' : '') + (s.fehler ? '<p class="err">' + esc(s.fehler) + '</p>' : '') + (d.err ? '<p class="err">' + esc(d.err) + '</p>' : '')
      + ((s.filament || []).length ? '<p class="fil">' + s.filament.map(f => '<span' + (f.aktiv ? ' class="on"' : '') + '><i style="background:' + esc(f.farbe || '#888') + '"></i>' + esc(f.typ) + '</span>').join('') + '</p>' : '')
      + '<small>' + esc(d.g.nummer) + (d.picAt ? ' · Bild ' + new Date(d.picAt).toLocaleTimeString('de-DE') : '') + '</small></article>'; }).join('');
  return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="15"><title>Werkstatt live</title><style>'
    + 'body{margin:0;font:15px/1.4 system-ui,sans-serif;background:#0d1714;color:#e7f2ee}h1{font-size:20px;margin:16px}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px;padding:0 16px 16px}'
    + 'article{background:#15241f;border:1px solid #24392f;border-radius:14px;padding:12px}header{display:flex;justify-content:space-between;gap:8px;margin-bottom:8px}header span{font-size:12px;padding:2px 8px;border-radius:99px;background:#24392f}'
    + '.druckt header span{background:#1f6b4c}.fehler header span{background:#8a2b23}.pause header span{background:#7a5a14}.offline{opacity:.7}img{width:100%;border-radius:10px;display:block;background:#000}'
    + '.bar{height:8px;background:#24392f;border-radius:9px;overflow:hidden;margin-top:8px}.bar i{display:block;height:100%;background:#5fd39d}p{margin:6px 0}.err{color:#ffb4a8}.leer{color:#9fb5ad;font-size:13px}small{color:#9fb5ad}'
    + '.fil span{display:inline-flex;align-items:center;gap:5px;margin-right:10px;font-size:13px;color:#9fb5ad}.fil span.on{color:#fff;font-weight:600}.fil i{width:11px;height:11px;border-radius:50%;border:1px solid #fff5}'
    + '</style></head><body><h1>Werkstatt live</h1><main>' + cards + '</main></body></html>';
}
function serve(){
  const port = Number(cfg.port) || 8787;
  http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if(u.pathname === '/status.json'){ res.writeHead(200, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'}); return res.end(JSON.stringify(devices.map(statusOf))); }
    const m = u.pathname.match(/^\/bild\/(.+)\.jpg$/);
    if(m){ const d = devices.find(x => x.g.nummer === decodeURIComponent(m[1])); if(d && d.pic){ res.writeHead(200, {'Content-Type':'image/jpeg', 'Cache-Control':'no-store'}); return res.end(d.pic); } res.writeHead(404); return res.end(); }
    if(u.pathname === '/'){ res.writeHead(200, {'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store'}); return res.end(page()); }
    res.writeHead(404); res.end();
  }).listen(port, cfg.nur_dieses_geraet ? '127.0.0.1' : '0.0.0.0', () => log('Werkstatt-Seite: http://<IP-dieses-Geräts>:' + port));
}

// ---------- Ablauf ----------
async function tick(){
  await Promise.all(devices.filter(d => d.g.typ === 'moonraker').map(pollMoonraker));
  const all = devices.map(statusOf);
  // nur_bilder: Den Zustand meldet ein anderes Gerät (z. B. der ESP32), dieser PC schickt nur die Kamerabilder.
  if(sb && !NUR_BILDER) await sbRpc('werkstatt_melden', {p_items:all.map(s => ({...s, filament:s.filament || []}))}).catch(sbWarn);
  for(const d of devices){
    if(!hasCamera(d)) continue;
    const s = all.find(x => x.nummer === d.g.nummer), busy = s.zustand === 'druckt' || s.zustand === 'pause' || s.zustand === 'kamera';
    if(s.zustand === 'offline' && d.g.typ !== 'kamera') continue;
    if(Date.now() - d.picTry < (busy ? PIC_ACTIVE : PIC_IDLE)) continue;
    const jpg = await takePicture(d);
    if(jpg && sb){ if(jpg.length > MAX_UPLOAD) log(d.g.name + ': Bild zu groß für Rohling (' + Math.round(jpg.length / 1024) + ' KB), nur auf der Werkstatt-Seite.'); else await sbRpc('werkstatt_bild_melden', {p_nummer:d.g.nummer, p_jpeg:jpg.toString('base64')}).catch(sbWarn); }
  }
}

async function check(){
  log('Prüfe ' + devices.length + ' Gerät(e) …');
  devices.filter(d => d.g.typ === 'bambu').forEach(startBambu);
  await new Promise(r => setTimeout(r, 8000));
  await Promise.all(devices.filter(d => d.g.typ === 'moonraker').map(pollMoonraker));
  let bad = 0;
  for(const d of devices){
    const s = statusOf(d), pic = hasCamera(d) ? await takePicture(d) : null;
    const okStatus = d.g.typ === 'kamera' || s.zustand !== 'offline';
    if(!okStatus || (hasCamera(d) && !pic)) bad++;
    console.log('\n' + (d.g.name || d.g.nummer) + ' (' + d.g.typ + ')\n  Status: ' + (okStatus ? 'OK, ' + (LABEL[s.zustand] || s.zustand) + (s.auftrag ? ', ' + s.auftrag : '') : 'FEHLT, ' + (d.err || 'keine Antwort')) + (hasCamera(d) ? '\n  Kamera: ' + (pic ? 'OK, Bild ' + Math.round(pic.length / 1024) + ' KB' : 'FEHLT, ' + d.picErr) : ''));
  }
  if(sb){ try { await sbLogin(); if(NUR_BILDER) console.log('\nRohling: OK, angemeldet. Nur Kamerabilder, den Zustand meldet der ESP32.'); else { await sbRpc('werkstatt_melden', {p_items:devices.map(statusOf)}); console.log('\nRohling: OK, Status gemeldet.'); } } catch(e) { bad++; console.log('\nRohling: FEHLT, ' + e.message); } }
  else console.log('\nRohling: nicht eingetragen (nur Werkstatt-Seite).');
  devices.forEach(d => d.close && d.close());
  console.log(bad ? '\n' + bad + ' Punkt(e) offen. Siehe LIESMICH.md, Abschnitt „Wenn etwas nicht geht“.' : '\nAlles bereit. Jetzt normal starten: node bruecke.js');
  process.exit(bad ? 1 : 0);
}

if(CHECK) check();
else {
  log('Werkstatt-Brücke startet mit ' + devices.length + ' Gerät(en)' + (sb ? ', meldet an Rohling.' : ', nur Werkstatt-Seite (Rohling nicht eingetragen).'));
  devices.filter(d => d.g.typ === 'bambu').forEach(startBambu);
  serve();
  let running = false;
  const loop = async () => { if(running) return; running = true; try { await tick(); } catch(e) { log('Fehler: ' + e.message); } finally { running = false; } };
  setTimeout(loop, 4000); setInterval(loop, INTERVAL);
}
