// Rohling: Push-Nachrichten verschicken (Web Push). Bereitstellen ohne JWT-Prüfung, siehe supabase/push.sql.
// GET  -> öffentlicher Schlüssel für die Anmeldung des Handys
// POST {kind,key} -> vom Datenbank-Trigger: liest die Zeile selbst nach, nur frische Zeilen, jede nur einmal
// POST {kind:'test'} mit Anmelde-Token -> Testmitteilung an die eigenen Geräte
// POST {kind:'hint',key,title,body,roles} mit Anmelde-Token -> neuer Hinweis aus der Glocke an den Betrieb (jeder Hinweis nur einmal)
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const FRESH_MS = 120_000;

let keys: { public_key: string; private_key: string } | null = null;
async function vapid() {
  if (keys) return keys;
  let { data } = await db.from('push_config').select('public_key,private_key').eq('id', 1).maybeSingle();
  if (!data) {
    const k = webpush.generateVAPIDKeys();
    await db.from('push_config').upsert({ id: 1, public_key: k.publicKey, private_key: k.privateKey }, { onConflict: 'id', ignoreDuplicates: true });
    ({ data } = await db.from('push_config').select('public_key,private_key').eq('id', 1).single());
  }
  keys = data!;
  webpush.setVapidDetails('https://jeremiagroebmer-collab.github.io/JERRYCNC/', keys.public_key, keys.private_key);
  return keys;
}
// Jede Mitteilung nur einmal.
async function claim(key: string) { const { error } = await db.from('push_log').insert({ key }); return !error; }
const fresh = (t: string | null | undefined) => !!t && Date.now() - new Date(t).getTime() < FRESH_MS;
async function nameOf(id: string) {
  const { data } = await db.auth.admin.getUserById(id);
  const u = data?.user; return (u?.user_metadata?.name as string) || (u?.email || 'Jemand').split('@')[0];
}
async function bosses(org: string) {
  const { data } = await db.from('memberships').select('user_id').eq('organization_id', org).in('role', ['admin', 'geschaeftsfuehrer']);
  return (data || []).map((m) => m.user_id as string);
}
const day = (d: string, t?: string | null) => d.split('-').reverse().join('.') + (t ? ' · ' + t.slice(0, 5) : '');
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

type Note = { to: string[]; title: string; body: string; tag: string; go: string };
async function build(kind: string, key: string): Promise<Note | null> {
  if (kind === 'msg') {
    const { data: m } = await db.from('team_messages').select('*').eq('id', key).maybeSingle();
    if (!m || !fresh(m.created_at)) return null;
    let to: string[] = m.recipient ? [m.recipient] : [];
    if (!m.recipient) { const { data } = await db.from('memberships').select('user_id').eq('organization_id', m.organization_id); to = (data || []).map((x) => x.user_id); }
    to = to.filter((u) => u !== m.sender);
    const who = await nameOf(m.sender);
    return { to, title: m.recipient ? who : who + ' · Betriebs-Chat', body: cut(m.body, 160), tag: 'chat-' + (m.recipient ? m.sender : 'team'), go: 'chat' };
  }
  if (kind === 'invite') {
    const [eid, uid] = key.split(':');
    const { data: a } = await db.from('team_event_attendees').select('user_id').eq('event_id', eid).eq('user_id', uid).maybeSingle();
    const { data: e } = await db.from('team_events').select('*').eq('id', eid).maybeSingle();
    if (!a || !e || e.owner === uid) return null;
    return { to: [uid], title: 'Einladung: ' + cut(e.title, 80), body: (await nameOf(e.owner)) + ' lädt dich ein · ' + day(e.start_day, e.all_day ? null : e.from_time), tag: 'invite-' + eid, go: 'chat' };
  }
  if (kind === 'inquiry') {
    const { data: q } = await db.from('customer_inquiries').select('*').eq('id', key).maybeSingle();
    if (!q || !fresh(q.created_at)) return null;
    const svc = { cad: 'CAD', print: '3D-Druck', cnc: 'CNC' }[q.service as string] || q.service;
    return { to: await bosses(q.organization_id), title: 'Neue Kundenanfrage · ' + svc, body: cut(q.reference + ' · ' + q.part + ' · ' + (q.company || q.name), 160), tag: 'inquiry-' + q.id, go: 'orders' };
  }
  if (kind === 'member') {
    const [org, uid] = key.split(':');
    const { data: m } = await db.from('memberships').select('*').eq('organization_id', org).eq('user_id', uid).maybeSingle();
    if (!m || !fresh(m.created_at)) return null;
    const to = (await bosses(org)).filter((u) => u !== uid);
    return { to, title: 'Neu im Team', body: (await nameOf(uid)) + ' ist dem Betrieb beigetreten' + (m.titel ? ' (' + m.titel + ')' : '') + '.', tag: 'member-' + uid, go: 'roles' };
  }
  return null;
}

async function send(n: Note) {
  if (!n.to.length) return 0;
  await vapid();
  const { data: subs } = await db.from('push_subscriptions').select('endpoint,p256dh,auth').in('user_id', n.to);
  const payload = JSON.stringify({ title: n.title, body: n.body, tag: n.tag, go: n.go });
  let ok = 0;
  await Promise.all((subs || []).map(async (s) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency: 'high' }); ok++; }
    catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint); else console.error('push', c, String((e as Error).message).slice(0, 200)); }
  }));
  return ok;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (req.method === 'GET') return json({ publicKey: (await vapid()).public_key });
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    const b = await req.json().catch(() => ({}));
    const kind = String(b.kind || ''), key = String(b.key || '').slice(0, 100);
    if (kind === 'test') {
      const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      const { data } = await db.auth.getUser(token);
      const uid = data?.user?.id; if (!uid) return json({ error: 'login' }, 401);
      if (!(await claim('test:' + uid + ':' + Math.floor(Date.now() / 20000)))) return json({ sent: 0, wait: true });
      return json({ sent: await send({ to: [uid], title: 'Rohling', body: 'Mitteilungen funktionieren auf diesem Gerät.', tag: 'test', go: 'chat' }) });
    }
    if (kind === 'hint') {
      const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      const { data } = await db.auth.getUser(token);
      const uid = data?.user?.id; if (!uid) return json({ error: 'login' }, 401);
      const { data: me } = await db.from('memberships').select('organization_id').eq('user_id', uid).limit(1).maybeSingle();
      if (!me) return json({ error: 'org' }, 403);
      const hkey = String(b.key || '').slice(0, 200), title = cut(String(b.title || '').trim(), 90), body = cut(String(b.body || '').trim(), 180);
      if (!hkey || !title) return json({ error: 'bad' }, 400);
      const titles = (Array.isArray(b.roles) ? b.roles : []).slice(0, 12).map((t: unknown) => String(t || '').trim().toLowerCase()).filter(Boolean);
      // höchstens 10 Hinweise pro Minute und Person
      const win = Math.floor(Date.now() / 60000); let slot = -1;
      for (let i = 0; i < 10; i++) if (await claim('hintrate:' + uid + ':' + win + ':' + i)) { slot = i; break; }
      if (slot < 0) return json({ sent: 0, wait: true });
      if (!(await claim('hint:' + me.organization_id + ':' + new Date().toISOString().slice(0, 7) + ':' + hkey))) return json({ sent: 0, dup: true });
      const { data: ms } = await db.from('memberships').select('user_id,role,titel').eq('organization_id', me.organization_id);
      const to = (ms || []).filter((m) => m.user_id !== uid && (['admin', 'geschaeftsfuehrer'].includes(m.role) || (m.titel && titles.includes(String(m.titel).trim().toLowerCase())))).map((m) => m.user_id as string);
      return json({ sent: await send({ to, title, body, tag: 'hint-' + hkey.slice(0, 60), go: 'messages' }) });
    }
    if (!['msg', 'invite', 'inquiry', 'member'].includes(kind) || !/^[0-9a-f:-]{36,73}$/.test(key)) return json({ error: 'bad' }, 400);
    const n = await build(kind, key);
    if (!n || !n.to.length) return json({ sent: 0 });
    if (!(await claim(kind + ':' + key))) return json({ sent: 0, dup: true });
    return json({ sent: await send(n) });
  } catch (e) {
    console.error(e); return json({ error: 'intern' }, 500);
  }
});
