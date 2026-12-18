-- Rohling: Push-Nachrichten aufs Handy (Chat, Meeting-Einladungen, neue Kundenanfragen, neue Mitarbeiter).
-- Einmal im Supabase SQL-Editor ausführen, NACH team.sql. Mehrfaches Ausführen ist unschädlich.
-- Dazu gehört die Edge Function "push" (supabase/functions/push/index.ts, ohne JWT-Prüfung bereitgestellt).
--
-- Ablauf: Ein Trigger meldet der Funktion nur Art und ID der neuen Zeile. Die Funktion liest die Zeile selbst
-- mit dem Service-Schlüssel nach, schickt nur für frische Zeilen (höchstens 2 Minuten alt) und nur einmal
-- (push_log). Deshalb kann ein fremder Aufruf der Funktion keine falschen oder doppelten Mitteilungen auslösen.
-- Der Inhalt einer Mitteilung ist Ende-zu-Ende verschlüsselt (Web Push), Apple und Google sehen ihn nicht.

create extension if not exists pg_net;

-- Angemeldete Geräte. Lesen und ändern nur über die Funktionen unten.
create table if not exists public.push_subscriptions (
 endpoint text primary key check (endpoint ~ '^https://' and char_length(endpoint)<=1000),
 user_id uuid not null references auth.users(id) on delete cascade,
 p256dh text not null check (char_length(p256dh)<=200),
 auth text not null check (char_length(auth)<=100),
 created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions(user_id);
-- Schlüsselpaar für Web Push (VAPID). Legt die Funktion beim ersten Aufruf selbst an, verlässt Supabase nie.
create table if not exists public.push_config (id int primary key default 1 check (id=1), public_key text not null, private_key text not null, created_at timestamptz not null default now());
-- Bereits verschickt (gegen doppelte Mitteilungen).
create table if not exists public.push_log (key text primary key, at timestamptz not null default now());

alter table public.push_subscriptions enable row level security;
alter table public.push_config enable row level security;
alter table public.push_log enable row level security;
revoke all on public.push_subscriptions, public.push_config, public.push_log from anon, authenticated;

create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
 if (select count(*) from public.push_subscriptions where user_id=auth.uid())>=10 then
  delete from public.push_subscriptions where endpoint in (select endpoint from public.push_subscriptions where user_id=auth.uid() order by created_at limit 1);
 end if;
 insert into public.push_subscriptions(endpoint,user_id,p256dh,auth) values(p_endpoint,auth.uid(),p_p256dh,p_auth)
 on conflict (endpoint) do update set user_id=auth.uid(), p256dh=excluded.p256dh, auth=excluded.auth, created_at=now();
end $$;
create or replace function public.push_unsubscribe(p_endpoint text) returns void
language sql security definer set search_path='' as $$
 delete from public.push_subscriptions where endpoint=p_endpoint and user_id=auth.uid()
$$;
revoke all on function public.push_subscribe(text,text,text), public.push_unsubscribe(text) from public, anon;
grant execute on function public.push_subscribe(text,text,text), public.push_unsubscribe(text) to authenticated;

-- Trigger: nur Art und Schlüssel an die Funktion melden (asynchron, blockiert das Speichern nicht).
create or replace function public.push_notify() returns trigger
language plpgsql security definer set search_path='' as $$
declare k text; j jsonb;
begin
 -- Felder über JSON lesen: Jede Tabelle hat andere Spalten (new.user_id gibt es z. B. bei Chat-Nachrichten nicht).
 begin
  j:=to_jsonb(new);
  k:=case TG_ARGV[0]
   when 'msg' then j->>'id'
   when 'inquiry' then j->>'id'
   when 'invite' then (j->>'event_id')||':'||(j->>'user_id')
   when 'member' then (j->>'organization_id')||':'||(j->>'user_id') end;
  perform net.http_post(url:='https://hhtarwvodqiszfmlrtiu.supabase.co/functions/v1/push',
   body:=jsonb_build_object('kind',TG_ARGV[0],'key',k),
   headers:='{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds:=8000);
 exception when others then null; -- Push darf nie das Speichern verhindern
 end;
 return null;
end $$;
revoke all on function public.push_notify() from public, anon, authenticated;

drop trigger if exists push_msg on public.team_messages;
create trigger push_msg after insert on public.team_messages for each row execute function public.push_notify('msg');
drop trigger if exists push_invite on public.team_event_attendees;
create trigger push_invite after insert on public.team_event_attendees for each row execute function public.push_notify('invite');
drop trigger if exists push_inquiry on public.customer_inquiries;
create trigger push_inquiry after insert on public.customer_inquiries for each row execute function public.push_notify('inquiry');
drop trigger if exists push_member on public.memberships;
create trigger push_member after insert on public.memberships for each row execute function public.push_notify('member');
