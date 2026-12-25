-- Rohling: Live-Status aus der Werkstatt (Werkstatt-Brücke → Rohling).
-- Einmal im Supabase SQL-Editor ausführen, NACH team.sql. Mehrfaches Ausführen ist unschädlich.
-- Die Werkstatt-Brücke (Programm auf PC oder Raspberry Pi in der Werkstatt) meldet sich mit einem eigenen
-- Team-Konto an (Rolle nicht „viewer“) und schreibt Druckerstatus und Kamerabilder. Alle im Betrieb dürfen lesen.
-- Kein direkter Tabellenzugriff: nur über die Funktionen unten.

create table if not exists public.werkstatt_live (
 organization_id uuid not null,
 nummer text not null check (char_length(nummer) between 1 and 40),
 name text check (char_length(name)<=120),
 quelle text not null check (quelle in ('bambu','moonraker','kamera')),
 zustand text not null check (zustand in ('druckt','pause','fertig','fehler','bereit','offline','kamera')),
 fortschritt smallint check (fortschritt between 0 and 100),
 rest_min integer check (rest_min between 0 and 100000),
 auftrag text check (char_length(auftrag)<=200),
 schicht integer check (schicht >= 0),
 schichten integer check (schichten >= 0),
 fehler text check (char_length(fehler)<=300),
 filament jsonb not null default '[]'::jsonb check (jsonb_typeof(filament)='array' and pg_column_size(filament)<=4000),
 hat_bild boolean not null default false,
 gemeldet timestamptz not null default now(),
 primary key (organization_id, nummer)
);
alter table public.werkstatt_live enable row level security;
revoke all on public.werkstatt_live from anon, authenticated;

create table if not exists public.werkstatt_bild (
 organization_id uuid not null,
 nummer text not null check (char_length(nummer) between 1 and 40),
 jpeg text not null check (char_length(jpeg) <= 600000),
 aufgenommen timestamptz not null default now(),
 primary key (organization_id, nummer)
);
alter table public.werkstatt_bild enable row level security;
revoke all on public.werkstatt_bild from anon, authenticated;

-- Schreibrecht: Mitglied des Betriebs, aber nicht nur-lesen.
create or replace function public.werkstatt_org_schreiben() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare org uuid:=public.team_my_org();
begin
 if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
 if org is null then raise exception 'Kein Betrieb'; end if;
 if public.team_is_viewer(org) then raise exception 'Nur Lesezugriff'; end if;
 return org;
end $$;
revoke all on function public.werkstatt_org_schreiben() from public, anon, authenticated;

-- Die Brücke meldet alle Geräte auf einmal: [{nummer,name,quelle,zustand,fortschritt,rest_min,auftrag,schicht,schichten,fehler,filament}]
create or replace function public.werkstatt_melden(p_items jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare org uuid:=public.werkstatt_org_schreiben(); it jsonb; n integer:=0;
begin
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)>40 then raise exception 'Ungültige Meldung'; end if;
 for it in select * from jsonb_array_elements(p_items) loop
  insert into public.werkstatt_live(organization_id,nummer,name,quelle,zustand,fortschritt,rest_min,auftrag,schicht,schichten,fehler,filament,gemeldet)
  values(org, it->>'nummer', left(it->>'name',120), it->>'quelle', it->>'zustand',
   nullif(it->>'fortschritt','')::smallint, nullif(it->>'rest_min','')::integer, left(it->>'auftrag',200),
   nullif(it->>'schicht','')::integer, nullif(it->>'schichten','')::integer, left(it->>'fehler',300),
   coalesce(case when jsonb_typeof(it->'filament')='array' then it->'filament' end,'[]'::jsonb), now())
  on conflict (organization_id,nummer) do update set name=excluded.name,quelle=excluded.quelle,zustand=excluded.zustand,
   fortschritt=excluded.fortschritt,rest_min=excluded.rest_min,auftrag=excluded.auftrag,schicht=excluded.schicht,
   schichten=excluded.schichten,fehler=excluded.fehler,filament=excluded.filament,gemeldet=now();
  n:=n+1;
 end loop;
 return n;
end $$;
revoke all on function public.werkstatt_melden(jsonb) from public, anon;
grant execute on function public.werkstatt_melden(jsonb) to authenticated;

-- Ein Kamerabild (JPEG als Base64, höchstens ca. 440 KB) ersetzt das letzte Bild dieses Geräts.
create or replace function public.werkstatt_bild_melden(p_nummer text, p_jpeg text) returns void
language plpgsql security definer set search_path='' as $$
declare org uuid:=public.werkstatt_org_schreiben();
begin
 if p_nummer is null or char_length(p_nummer) not between 1 and 40 then raise exception 'Ungültige Nummer'; end if;
 if p_jpeg is null or char_length(p_jpeg)>600000 or left(p_jpeg,4)<>'/9j/' then raise exception 'Kein JPEG oder zu groß'; end if;
 insert into public.werkstatt_bild(organization_id,nummer,jpeg,aufgenommen) values(org,p_nummer,p_jpeg,now())
 on conflict (organization_id,nummer) do update set jpeg=excluded.jpeg,aufgenommen=now();
 update public.werkstatt_live set hat_bild=true where organization_id=org and nummer=p_nummer;
end $$;
revoke all on function public.werkstatt_bild_melden(text,text) from public, anon;
grant execute on function public.werkstatt_bild_melden(text,text) to authenticated;

-- Lesen für alle im Betrieb: Status ohne Bilder, Bild einzeln auf Wunsch.
create or replace function public.werkstatt_live() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare org uuid:=public.team_my_org();
begin
 if org is null then raise exception 'Kein Betrieb'; end if;
 return coalesce((select jsonb_agg(to_jsonb(w)-'organization_id' order by w.nummer) from public.werkstatt_live w where w.organization_id=org),'[]'::jsonb);
end $$;
revoke all on function public.werkstatt_live() from public, anon;
grant execute on function public.werkstatt_live() to authenticated;

create or replace function public.werkstatt_bild(p_nummer text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare org uuid:=public.team_my_org();
begin
 if org is null then raise exception 'Kein Betrieb'; end if;
 return (select jsonb_build_object('jpeg',b.jpeg,'aufgenommen',b.aufgenommen) from public.werkstatt_bild b where b.organization_id=org and b.nummer=p_nummer);
end $$;
revoke all on function public.werkstatt_bild(text) from public, anon;
grant execute on function public.werkstatt_bild(text) to authenticated;
