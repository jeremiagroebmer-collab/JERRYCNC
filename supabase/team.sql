-- Rohling: Kalender & Chat im Team (Urlaub, Krank, Termine, Meetings mit Einladung, Betriebs-Chat und Direktnachrichten).
-- Einmal im Supabase SQL-Editor ausführen, NACH schema.sql, workspace.sql und konten.sql.
-- Es werden keine bestehenden Daten gelöscht. Mehrfaches Ausführen ist unschädlich.
--
-- Datenschutz:
--  * Die Tabellen sind nicht direkt lesbar. Alles läuft über die Funktionen unten, die nur den eigenen Betrieb zeigen.
--  * "Nur ich" (private) sieht niemand sonst, auch nicht der Chef.
--  * "Belegt" (busy) sehen andere nur als "Belegt" bzw. "Abwesend", ohne Titel und Notiz.
--  * Krank wird anderen IMMER nur als "Abwesend" gezeigt (Gesundheitsdaten), egal welche Sichtbarkeit gewählt ist.
--  * Direktnachrichten lesen nur die beiden Beteiligten. Der Betriebs-Chat ist für alle Mitglieder des Betriebs.

create table if not exists public.team_events (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 owner uuid not null references auth.users(id) on delete cascade,
 kind text not null check (kind in ('urlaub','krank','termin','meeting','sonstiges')),
 title text not null check (char_length(title) between 1 and 120),
 start_day date not null,
 end_day date not null,
 all_day boolean not null default true,
 from_time time,
 to_time time,
 visibility text not null default 'busy' check (visibility in ('private','busy','team')),
 note text check (note is null or char_length(note)<=1000),
 location text check (location is null or char_length(location)<=200),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (end_day>=start_day and end_day-start_day<=366),
 check (all_day or (from_time is not null and to_time is not null))
);
create index if not exists team_events_org_days on public.team_events(organization_id, start_day, end_day);

create table if not exists public.team_event_attendees (
 event_id uuid not null references public.team_events(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'offen' check (status in ('offen','zugesagt','abgesagt')),
 primary key (event_id, user_id)
);

create table if not exists public.team_messages (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 sender uuid not null references auth.users(id) on delete cascade,
 recipient uuid references auth.users(id) on delete cascade,  -- leer = Betriebs-Chat
 body text not null check (char_length(body) between 1 and 2000),
 event_id uuid references public.team_events(id) on delete set null,
 created_at timestamptz not null default now()
);
create index if not exists team_messages_org_time on public.team_messages(organization_id, created_at);

alter table public.team_events enable row level security;
alter table public.team_event_attendees enable row level security;
alter table public.team_messages enable row level security;
revoke all on public.team_events, public.team_event_attendees, public.team_messages from anon, authenticated;

-- Betrieb des angemeldeten Nutzers (alle Rollen, auch viewer).
create or replace function public.team_my_org() returns uuid
language sql stable security definer set search_path='' as $$
 select m.organization_id from public.memberships m where m.user_id=auth.uid() order by m.created_at limit 1
$$;
revoke all on function public.team_my_org() from public, anon;
grant execute on function public.team_my_org() to authenticated;

create or replace function public.team_name(p_user uuid) returns text
language sql stable security definer set search_path='' as $$
 select coalesce(nullif(trim(u.raw_user_meta_data->>'name'),''), split_part(u.email,'@',1)) from auth.users u where u.id=p_user
$$;
revoke all on function public.team_name(uuid) from public, anon, authenticated;

-- Berechtigung "viewer" = nur lesen: im Chat nur mitlesen, keine Einladungen verschicken.
create or replace function public.team_is_viewer(org uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.memberships m where m.user_id=auth.uid() and m.organization_id=org and m.role='viewer')
$$;
revoke all on function public.team_is_viewer(uuid) from public, anon, authenticated;

-- Alle Mitglieder des eigenen Betriebs (Name, Rohling-Rolle, Berechtigung). Keine E-Mail-Adressen.
create or replace function public.team_members() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare org uuid:=public.team_my_org();
begin
 if org is null then raise exception 'Kein Betrieb'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('user_id',m.user_id,'name',public.team_name(m.user_id),'titel',m.titel,'role',m.role) order by public.team_name(m.user_id))
  from public.memberships m where m.organization_id=org),'[]'::jsonb);
end $$;
revoke all on function public.team_members() from public, anon;
grant execute on function public.team_members() to authenticated;

-- Kalender von p_from bis p_to, schon gefiltert und maskiert für den angemeldeten Nutzer.
create or replace function public.team_calendar(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare org uuid:=public.team_my_org(); me uuid:=auth.uid();
begin
 if org is null then raise exception 'Kein Betrieb'; end if;
 if p_to<p_from or p_to-p_from>400 then raise exception 'Zeitraum zu groß'; end if;
 return coalesce((select jsonb_agg(x order by x->>'start') from (
  select case
   when e.owner=me or exists(select 1 from public.team_event_attendees a where a.event_id=e.id and a.user_id=me) then
    jsonb_build_object('id',e.id,'owner',e.owner,'ownerName',public.team_name(e.owner),'kind',e.kind,'title',e.title,'start',e.start_day,'end',e.end_day,'allDay',e.all_day,
     'from',to_char(e.from_time,'HH24:MI'),'to',to_char(e.to_time,'HH24:MI'),'visibility',e.visibility,'note',e.note,'location',e.location,
     'attendees',coalesce((select jsonb_agg(jsonb_build_object('user',a.user_id,'name',public.team_name(a.user_id),'status',a.status)) from public.team_event_attendees a where a.event_id=e.id),'[]'::jsonb))
   when e.visibility='busy' or e.kind='krank' then
    jsonb_build_object('id',e.id,'owner',e.owner,'ownerName',public.team_name(e.owner),'kind',case when e.kind in ('urlaub','krank') then 'abwesend' else 'belegt' end,
     'title',case when e.kind in ('urlaub','krank') then 'Abwesend' else 'Belegt' end,'start',e.start_day,'end',e.end_day,'allDay',e.all_day,
     'from',to_char(e.from_time,'HH24:MI'),'to',to_char(e.to_time,'HH24:MI'),'visibility','busy','masked',true,'attendees','[]'::jsonb)
   else
    jsonb_build_object('id',e.id,'owner',e.owner,'ownerName',public.team_name(e.owner),'kind',e.kind,'title',e.title,'start',e.start_day,'end',e.end_day,'allDay',e.all_day,
     'from',to_char(e.from_time,'HH24:MI'),'to',to_char(e.to_time,'HH24:MI'),'visibility',e.visibility,'note',case when e.kind='meeting' then e.note else '' end,'location',e.location,
     'attendees',coalesce((select jsonb_agg(jsonb_build_object('user',a.user_id,'name',public.team_name(a.user_id),'status',a.status)) from public.team_event_attendees a where a.event_id=e.id),'[]'::jsonb))
   end as x
  from public.team_events e
  where e.organization_id=org and e.start_day<=p_to and e.end_day>=p_from
   and (e.visibility<>'private' or e.owner=me or exists(select 1 from public.team_event_attendees a where a.event_id=e.id and a.user_id=me))
 ) s),'[]'::jsonb);
end $$;
revoke all on function public.team_calendar(date,date) from public, anon;
grant execute on function public.team_calendar(date,date) to authenticated;

-- Anlegen oder ändern (nur der Besitzer). p: {id?, kind, title, start, end, allDay, from, to, visibility, note, location, attendees:[user_id,...]}
create or replace function public.team_save_event(p jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare org uuid:=public.team_my_org(); me uuid:=auth.uid(); eid uuid:=nullif(p->>'id','')::uuid; owner_id uuid; u uuid;
 v_all boolean:=coalesce((p->>'allDay')::boolean,true);
begin
 if org is null then raise exception 'Kein Betrieb'; end if;
 if eid is not null then
  select owner into owner_id from public.team_events where id=eid and organization_id=org;
  if owner_id is null then eid:=null; elsif owner_id<>me then raise exception 'Nur wer den Eintrag angelegt hat, kann ihn ändern'; end if;
 end if;
 if eid is null then
  insert into public.team_events(organization_id,owner,kind,title,start_day,end_day,all_day,from_time,to_time,visibility,note,location)
  values(org,me,p->>'kind',left(trim(p->>'title'),120),(p->>'start')::date,coalesce(nullif(p->>'end','')::date,(p->>'start')::date),v_all,
   case when v_all then null else (p->>'from')::time end,case when v_all then null else (p->>'to')::time end,coalesce(p->>'visibility','busy'),nullif(p->>'note',''),nullif(p->>'location',''))
  returning id into eid;
 else
  update public.team_events set kind=p->>'kind',title=left(trim(p->>'title'),120),start_day=(p->>'start')::date,end_day=coalesce(nullif(p->>'end','')::date,(p->>'start')::date),
   all_day=v_all,from_time=case when v_all then null else (p->>'from')::time end,to_time=case when v_all then null else (p->>'to')::time end,
   visibility=coalesce(p->>'visibility','busy'),note=nullif(p->>'note',''),location=nullif(p->>'location',''),updated_at=now() where id=eid;
 end if;
 -- Gäste: nur Mitglieder desselben Betriebs; bisherige Antworten bleiben erhalten.
 delete from public.team_event_attendees where event_id=eid and user_id not in (select (jsonb_array_elements_text(coalesce(p->'attendees','[]'::jsonb)))::uuid);
 for u in select (jsonb_array_elements_text(coalesce(p->'attendees','[]'::jsonb)))::uuid loop
  if u<>me and not public.team_is_viewer(org) and exists(select 1 from public.memberships m where m.user_id=u and m.organization_id=org) then
   insert into public.team_event_attendees(event_id,user_id) values(eid,u) on conflict do nothing;
  end if;
 end loop;
 return eid;
end $$;
revoke all on function public.team_save_event(jsonb) from public, anon;
grant execute on function public.team_save_event(jsonb) to authenticated;

create or replace function public.team_delete_event(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 delete from public.team_events where id=p_id and owner=auth.uid();
 if not found then raise exception 'Nur wer den Eintrag angelegt hat, kann ihn löschen'; end if;
end $$;
revoke all on function public.team_delete_event(uuid) from public, anon;
grant execute on function public.team_delete_event(uuid) to authenticated;

create or replace function public.team_rsvp(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if p_status not in ('zugesagt','abgesagt','offen') then raise exception 'Unbekannte Antwort'; end if;
 update public.team_event_attendees set status=p_status where event_id=p_id and user_id=auth.uid();
 if not found then raise exception 'Du bist zu diesem Termin nicht eingeladen'; end if;
end $$;
revoke all on function public.team_rsvp(uuid,text) from public, anon;
grant execute on function public.team_rsvp(uuid,text) to authenticated;

-- Kanal: 'team' (Betriebs-Chat) oder 'dm:<uuid>:<uuid>' (zwei Personen, sortiert; einer davon muss man selbst sein).
create or replace function public.team_partner(p_channel text) returns uuid
language plpgsql stable security definer set search_path='' as $$
declare a text; b text; me text:=auth.uid()::text;
begin
 if p_channel='team' then return null; end if;
 if p_channel !~ '^dm:[0-9a-f-]{36}:[0-9a-f-]{36}$' then raise exception 'Unbekannter Kanal'; end if;
 a:=split_part(p_channel,':',2); b:=split_part(p_channel,':',3);
 if a=me then return b::uuid; elsif b=me then return a::uuid; end if;
 raise exception 'Kein Zugriff auf diese Unterhaltung';
end $$;
revoke all on function public.team_partner(text) from public, anon, authenticated;

create or replace function public.team_channel(s uuid, r uuid) returns text language sql immutable set search_path='' as $$
 select case when r is null then 'team' else 'dm:'||least(s::text,r::text)||':'||greatest(s::text,r::text) end
$$;

-- Letzte Nachrichten eines Kanals (älteste zuerst).
create or replace function public.team_messages(p_channel text, p_limit int default 200) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare org uuid:=public.team_my_org(); me uuid:=auth.uid(); other uuid:=public.team_partner(p_channel);
begin
 if org is null then raise exception 'Kein Betrieb'; end if;
 return coalesce((select jsonb_agg(x order by x->>'at') from (
  select jsonb_build_object('id',t.id,'channel',p_channel,'sender',t.sender,'senderName',public.team_name(t.sender),'text',t.body,'eventId',t.event_id,'at',t.created_at) as x
  from public.team_messages t where t.organization_id=org
   and ((other is null and t.recipient is null) or (other is not null and ((t.sender=me and t.recipient=other) or (t.sender=other and t.recipient=me))))
  order by t.created_at desc limit least(greatest(coalesce(p_limit,200),1),500)) s),'[]'::jsonb);
end $$;
revoke all on function public.team_messages(text,int) from public, anon;
grant execute on function public.team_messages(text,int) to authenticated;

create or replace function public.team_send(p_channel text, p_body text, p_event uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare org uuid:=public.team_my_org(); me uuid:=auth.uid(); other uuid:=public.team_partner(p_channel); r public.team_messages;
begin
 if org is null then raise exception 'Kein Betrieb'; end if;
 if other is not null and not exists(select 1 from public.memberships m where m.user_id=other and m.organization_id=org) then raise exception 'Diese Person ist nicht im Betrieb'; end if;
 if public.team_is_viewer(org) then raise exception 'Mit der Berechtigung „nur lesen“ kann man im Chat nur mitlesen'; end if;
 if (select count(*) from public.team_messages where sender=me and created_at>now()-interval '1 minute')>=30 then raise exception 'Zu viele Nachrichten in kurzer Zeit'; end if;
 if p_event is not null and not exists(select 1 from public.team_events e where e.id=p_event and e.organization_id=org and e.owner=me) then p_event:=null; end if;
 insert into public.team_messages(organization_id,sender,recipient,body,event_id) values(org,me,other,left(trim(p_body),2000),p_event) returning * into r;
 delete from public.team_typing where user_id=me;
 return jsonb_build_object('id',r.id,'channel',p_channel,'sender',r.sender,'senderName',public.team_name(r.sender),'text',r.body,'eventId',r.event_id,'at',r.created_at);
end $$;
revoke all on function public.team_send(text,text,uuid) from public, anon;
grant execute on function public.team_send(text,text,uuid) to authenticated;

-- Für die Ungelesen-Zahlen: Kopfdaten aller sichtbaren Nachrichten seit p_since (höchstens 500).
create or replace function public.team_recent(p_since timestamptz) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare org uuid:=public.team_my_org(); me uuid:=auth.uid();
begin
 if org is null then raise exception 'Kein Betrieb'; end if;
 return coalesce((select jsonb_agg(x) from (
  select jsonb_build_object('channel',public.team_channel(t.sender,t.recipient),'sender',t.sender,'at',t.created_at) as x
  from public.team_messages t where t.organization_id=org and t.created_at>greatest(p_since,now()-interval '60 days')
   and (t.recipient is null or t.sender=me or t.recipient=me)
  order by t.created_at desc limit 500) s),'[]'::jsonb);
end $$;
revoke all on function public.team_recent(timestamptz) from public, anon;
grant execute on function public.team_recent(timestamptz) to authenticated;

-- ---------- Wer ist online ----------
-- Die App meldet sich alle 30 Sekunden ("Herzschlag"), solange sie sichtbar offen ist. Online = Herzschlag in den letzten 90 Sekunden.
-- Wer "unsichtbar" wählt, erscheint für andere nie als online und ohne "zuletzt aktiv".
create table if not exists public.team_presence (
 user_id uuid primary key references auth.users(id) on delete cascade,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 last_seen timestamptz not null default now(),
 online boolean not null default true,
 visible boolean not null default true
);
alter table public.team_presence enable row level security;
revoke all on public.team_presence from anon, authenticated;

-- Herzschlag senden und dabei den Status aller anderen im Betrieb holen.
create or replace function public.team_ping(p_visible boolean default true) returns jsonb
language plpgsql security definer set search_path='' as $$
declare org uuid:=public.team_my_org(); me uuid:=auth.uid();
begin
 if org is null then raise exception 'Kein Betrieb'; end if;
 insert into public.team_presence(user_id,organization_id,last_seen,online,visible) values(me,org,now(),true,coalesce(p_visible,true))
 on conflict (user_id) do update set organization_id=excluded.organization_id,last_seen=now(),online=true,visible=excluded.visible;
 return coalesce((select jsonb_agg(jsonb_build_object('user_id',p.user_id,'online',p.online and p.last_seen>now()-interval '90 seconds','ago',extract(epoch from now()-p.last_seen)::int))
  from public.team_presence p join public.memberships m on m.user_id=p.user_id and m.organization_id=org
  where p.organization_id=org and p.user_id<>me and p.visible and p.last_seen>now()-interval '30 days'),'[]'::jsonb);
end $$;
revoke all on function public.team_ping(boolean) from public, anon;
grant execute on function public.team_ping(boolean) to authenticated;

-- Beim Schließen der App oder Abmelden sofort als offline melden.
create or replace function public.team_leave() returns void
language sql security definer set search_path='' as $$
 update public.team_presence set online=false, last_seen=now() where user_id=auth.uid()
$$;
revoke all on function public.team_leave() from public, anon;
grant execute on function public.team_leave() to authenticated;

-- ---------- Wer schreibt gerade ----------
-- Beim Tippen meldet die App höchstens alle 3 Sekunden "ich schreibe in Kanal X". Angezeigt wird es 6 Sekunden lang.
-- Gespeichert wird nur Kanal und Zeit, nie der Text. Beim Absenden wird der Eintrag gelöscht.
create table if not exists public.team_typing (
 user_id uuid primary key references auth.users(id) on delete cascade,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 channel text not null,
 at timestamptz not null default now()
);
alter table public.team_typing enable row level security;
revoke all on public.team_typing from anon, authenticated;

create or replace function public.team_typing_set(p_channel text) returns void
language plpgsql security definer set search_path='' as $$
declare org uuid:=public.team_my_org(); me uuid:=auth.uid();
begin
 if org is null then raise exception 'Kein Betrieb'; end if;
 if p_channel is null or p_channel='' then delete from public.team_typing where user_id=me; return; end if;
 if public.team_is_viewer(org) then return; end if;
 perform public.team_partner(p_channel);  -- prüft, dass man zu dieser Unterhaltung gehört
 insert into public.team_typing(user_id,organization_id,channel,at) values(me,org,p_channel,now())
 on conflict (user_id) do update set organization_id=excluded.organization_id,channel=excluded.channel,at=now();
end $$;
revoke all on function public.team_typing_set(text) from public, anon;
grant execute on function public.team_typing_set(text) to authenticated;

-- Wer tippt gerade in diesem Kanal (ohne einen selbst)? Liefert auch die Zeit der neuesten Nachricht, damit die App weiß, ob sie nachladen muss.
create or replace function public.team_typing_get(p_channel text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare org uuid:=public.team_my_org(); me uuid:=auth.uid(); other uuid:=public.team_partner(p_channel);
begin
 if org is null then raise exception 'Kein Betrieb'; end if;
 return jsonb_build_object(
  'typing',coalesce((select jsonb_agg(jsonb_build_object('user_id',t.user_id,'name',public.team_name(t.user_id)))
    from public.team_typing t where t.organization_id=org and t.channel=p_channel and t.user_id<>me and t.at>now()-interval '6 seconds'),'[]'::jsonb),
  'last',(select max(m.created_at) from public.team_messages m where m.organization_id=org
    and ((other is null and m.recipient is null) or (other is not null and ((m.sender=me and m.recipient=other) or (m.sender=other and m.recipient=me))))));
end $$;
revoke all on function public.team_typing_get(text) from public, anon;
grant execute on function public.team_typing_get(text) to authenticated;
