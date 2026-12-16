-- Rohling: Anmeldung und Registrierung für Mitarbeiter (mit Einladungscode) und freiwillige Kundenkonten.
-- Einmal im Supabase SQL-Editor ausführen, NACH schema.sql, anfragen.sql und workspace.sql.
-- Erster Schritt danach: In der App registrieren (Einladungscode leer lassen), anmelden und "Neuen Betrieb anlegen".
-- Es werden keine bestehenden Daten gelöscht. Mehrfaches Ausführen ist unschädlich.
--
-- Danach im Supabase-Dashboard einstellen (Authentication):
--  1. Sign In / Providers → Email: "Allow new users to sign up" an, "Confirm email" an.
--  2. URL Configuration: Site URL = Adresse der App (z. B. https://<name>.github.io/JERRYCNC/),
--     Redirect URLs: dieselbe Adresse und .../kunden-demo/konto.html
--  3. Für echten Betrieb einen eigenen SMTP-Versand eintragen (Supabase schickt sonst nur wenige Mails pro Stunde).

-- ---------- Mitarbeiter: Einladungen ----------
-- Der Chef (admin oder geschaeftsfuehrer) erzeugt in der App einen Code. Wer sich mit diesem Code registriert,
-- kommt in denselben Betrieb, mit der Berechtigung und der Rohling-Rolle (titel) aus der Einladung.
create table if not exists public.team_invites (
 code text primary key check (code ~ '^ROH-[A-Z2-9]{4}-[A-Z2-9]{4}$'),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 role text not null check (role in ('geschaeftsfuehrer','manager','employee')),
 titel text check (titel is null or char_length(titel)<=60),
 note text check (note is null or char_length(note)<=120),
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null,
 used_by uuid references auth.users(id) on delete set null,
 used_at timestamptz
);
alter table public.team_invites enable row level security;
revoke all on public.team_invites from anon, authenticated;
-- Versuche zählen, damit niemand Codes durchprobieren kann.
create table if not exists public.team_invite_attempts (user_id uuid not null, at timestamptz not null default now());
alter table public.team_invite_attempts enable row level security;
revoke all on public.team_invite_attempts from anon, authenticated;
create index if not exists team_invite_attempts_user on public.team_invite_attempts(user_id, at);

-- Jeder darf die eigene Mitgliedschaft lesen (die App fragt beim Anmelden danach).
drop policy if exists member_read_self on public.memberships;
create policy member_read_self on public.memberships for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.team_boss_org() returns uuid
language sql stable security definer set search_path='' as $$
 select m.organization_id from public.memberships m where m.user_id=auth.uid() and m.role in ('admin','geschaeftsfuehrer') order by m.organization_id limit 1
$$;
revoke all on function public.team_boss_org() from public, anon;

create or replace function public.create_invite(p_role text, p_titel text, p_note text default null, p_days int default 7)
returns text language plpgsql security definer set search_path='' as $$
declare org uuid; me text; c text; chars text:='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int; b bytea; pos int[]:=array[0,1,2,3,4,5,10,11];
begin
 org:=public.team_boss_org();
 if org is null then raise exception 'Nur Chef oder Admin darf einladen'; end if;
 select role into me from public.memberships where user_id=auth.uid() and organization_id=org;
 if p_role not in ('geschaeftsfuehrer','manager','employee') then raise exception 'Unbekannte Berechtigung'; end if;
 if p_role='geschaeftsfuehrer' and me<>'admin' then raise exception 'Nur der Admin darf Geschäftsführer einladen'; end if;
 loop
  -- Zufall aus gen_random_uuid (kryptografisch sicher), nur die freien Bytes der UUID.
  c:='ROH-'; b:=uuid_send(gen_random_uuid());
  for i in 1..8 loop c:=c||substr(chars,1+(get_byte(b,pos[i])%32),1); if i=4 then c:=c||'-'; end if; end loop;
  exit when not exists(select 1 from public.team_invites where code=c);
 end loop;
 insert into public.team_invites(code,organization_id,role,titel,note,created_by,expires_at)
 values (c,org,p_role,nullif(trim(p_titel),''),nullif(trim(p_note),''),auth.uid(),now()+make_interval(days=>greatest(1,least(coalesce(p_days,7),30))));
 return c;
end $$;
revoke all on function public.create_invite(text,text,text,int) from public, anon;
grant execute on function public.create_invite(text,text,text,int) to authenticated;

create or replace function public.redeem_invite(p_code text)
returns table(organization_id uuid, role text, titel text)
language plpgsql security definer set search_path='' as $$
declare inv public.team_invites; uid uuid:=auth.uid();
begin
 if uid is null then raise exception 'Bitte zuerst anmelden'; end if;
 if (select count(*) from public.team_invite_attempts a where a.user_id=uid and a.at>now()-interval '1 hour')>=10 then raise exception 'Zu viele Versuche. Bitte in einer Stunde noch einmal.'; end if;
 delete from public.team_invite_attempts a where a.at<now()-interval '1 day';
 insert into public.team_invite_attempts(user_id) values (uid);
 select * into inv from public.team_invites i where i.code=upper(trim(p_code)) for update;
 -- Kein Fehler werfen: sonst würde der gezählte Versuch zurückgerollt. Leeres Ergebnis heißt: Code ungültig.
 if inv.code is null or inv.used_at is not null or inv.expires_at<now() then return; end if;
 if exists(select 1 from public.memberships m where m.user_id=uid and m.organization_id=inv.organization_id) then raise exception 'Dieses Konto gehört schon zum Betrieb'; end if;
 insert into public.memberships(organization_id,user_id,role,titel) values (inv.organization_id,uid,inv.role,inv.titel);
 update public.team_invites set used_by=uid, used_at=now() where code=inv.code;
 return query select inv.organization_id, inv.role, inv.titel;
end $$;
revoke all on function public.redeem_invite(text) from public, anon;
grant execute on function public.redeem_invite(text) to authenticated;

create or replace function public.team_list() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare org uuid:=public.team_boss_org();
begin
 if org is null then raise exception 'Nur Chef oder Admin'; end if;
 return jsonb_build_object(
  'members',coalesce((select jsonb_agg(jsonb_build_object('user_id',m.user_id,'email',u.email,'name',u.raw_user_meta_data->>'name','role',m.role,'titel',m.titel,'since',m.created_at,'last_sign_in',u.last_sign_in_at) order by m.created_at)
   from public.memberships m join auth.users u on u.id=m.user_id where m.organization_id=org),'[]'::jsonb),
  'invites',coalesce((select jsonb_agg(jsonb_build_object('code',i.code,'role',i.role,'titel',i.titel,'note',i.note,'expires_at',i.expires_at) order by i.created_at desc)
   from public.team_invites i where i.organization_id=org and i.used_at is null and i.expires_at>now()),'[]'::jsonb));
end $$;
revoke all on function public.team_list() from public, anon;
grant execute on function public.team_list() to authenticated;

create or replace function public.update_member(p_user uuid, p_role text, p_titel text)
returns void language plpgsql security definer set search_path='' as $$
declare org uuid:=public.team_boss_org(); me text; target text;
begin
 if org is null then raise exception 'Nur Chef oder Admin'; end if;
 select role into me from public.memberships where user_id=auth.uid() and organization_id=org;
 select role into target from public.memberships where user_id=p_user and organization_id=org;
 if target is null then raise exception 'Mitglied nicht gefunden'; end if;
 if p_user=auth.uid() and p_role is distinct from target then raise exception 'Die eigene Berechtigung kann man nicht ändern'; end if;
 if (target in ('admin','geschaeftsfuehrer') or p_role in ('admin','geschaeftsfuehrer')) and me<>'admin' and p_user<>auth.uid() then raise exception 'Nur der Admin darf das'; end if;
 if p_role not in ('admin','geschaeftsfuehrer','manager','employee') then raise exception 'Unbekannte Berechtigung'; end if;
 update public.memberships set role=p_role, titel=nullif(trim(p_titel),'') where user_id=p_user and organization_id=org;
end $$;
revoke all on function public.update_member(uuid,text,text) from public, anon;
grant execute on function public.update_member(uuid,text,text) to authenticated;

create or replace function public.remove_member(p_user uuid)
returns void language plpgsql security definer set search_path='' as $$
declare org uuid:=public.team_boss_org(); me text; target text;
begin
 if org is null then raise exception 'Nur Chef oder Admin'; end if;
 if p_user=auth.uid() then raise exception 'Sich selbst kann man nicht entfernen'; end if;
 select role into me from public.memberships where user_id=auth.uid() and organization_id=org;
 select role into target from public.memberships where user_id=p_user and organization_id=org;
 if target in ('admin','geschaeftsfuehrer') and me<>'admin' then raise exception 'Nur der Admin darf das'; end if;
 delete from public.memberships where user_id=p_user and organization_id=org;
end $$;
revoke all on function public.remove_member(uuid) from public, anon;
grant execute on function public.remove_member(uuid) to authenticated;

create or replace function public.revoke_invite(p_code text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if public.team_boss_org() is null then raise exception 'Nur Chef oder Admin'; end if;
 delete from public.team_invites where code=upper(trim(p_code)) and organization_id=public.team_boss_org() and used_at is null;
end $$;
revoke all on function public.revoke_invite(text) from public, anon;
grant execute on function public.revoke_invite(text) to authenticated;

-- ---------- Gemeinsamer Datenstand auch für Mitarbeiter ----------
-- Mitarbeiter (employee, manager) laden und speichern denselben Datenstand wie der Chef.
-- Achtung: Wer ein Konto im Betrieb hat, kann technisch den ganzen Datenstand laden. Die Rolle in Rohling
-- steuert nur, was angezeigt wird. Nur Leute einladen, denen du die Betriebsdaten anvertraust.
drop policy if exists "workspace_admin_read" on public.workspace_snapshots;
drop policy if exists "workspace_team_read" on public.workspace_snapshots;
create policy "workspace_team_read" on public.workspace_snapshots for select to authenticated
 using (exists(select 1 from public.memberships m where m.organization_id=workspace_snapshots.organization_id and m.user_id=auth.uid() and m.role in ('admin','geschaeftsfuehrer','manager','employee')));
create or replace function public.save_workspace(expected_revision bigint, new_payload jsonb)
returns bigint language plpgsql security invoker set search_path=public as $$
declare org uuid; rev bigint;
begin
 select organization_id into org from public.memberships where user_id=auth.uid() and role in ('admin','geschaeftsfuehrer','manager','employee') order by organization_id limit 1;
 if org is null then raise exception 'Kein Konto im Betrieb'; end if;
 update public.workspace_snapshots set payload=new_payload, revision=revision+1,updated_at=now(),updated_by=auth.uid()
 where organization_id=org and revision=expected_revision returning revision into rev;
 if rev is null then raise exception 'Versionskonflikt: Cloud wurde auf anderem Gerät geändert'; end if;
 return rev;
end $$;
drop policy if exists "workspace_admin_update" on public.workspace_snapshots;
drop policy if exists "workspace_team_update" on public.workspace_snapshots;
create policy "workspace_team_update" on public.workspace_snapshots for update to authenticated
 using (exists(select 1 from public.memberships m where m.organization_id=workspace_snapshots.organization_id and m.user_id=auth.uid() and m.role in ('admin','geschaeftsfuehrer','manager','employee')))
 with check (exists(select 1 from public.memberships m where m.organization_id=workspace_snapshots.organization_id and m.user_id=auth.uid() and m.role in ('admin','geschaeftsfuehrer','manager','employee')) and updated_by=auth.uid());
-- Den ersten Datenstand legt weiterhin nur der Chef an (Policy workspace_admin_insert aus workspace.sql bleibt).

-- ---------- Kundenkonten (freiwillig) ----------
-- Kunden registrieren sich auf der Kundenseite. Sie bekommen KEINE Mitgliedschaft und sehen nur ihre eigenen Anfragen.
alter table public.customer_inquiries add column if not exists customer_user uuid default auth.uid() references auth.users(id) on delete set null;
create index if not exists customer_inquiries_customer_user on public.customer_inquiries(customer_user);
grant insert (reference,service,customer_type,name,company,email,phone,part,description,quantity,material,consent) on public.customer_inquiries to authenticated;
drop policy if exists inquiry_customer_insert on public.customer_inquiries;
create policy inquiry_customer_insert on public.customer_inquiries for insert to authenticated
 with check (customer_user = (select auth.uid()) and status='neu' and consent and customer_stage is null and handled_at is null);

-- Eigene Anfragen: mit Konto angelegte und frühere Anfragen mit derselben, bestätigten E-Mail-Adresse.
create or replace function public.my_inquiries()
returns table(reference text, created_at timestamptz, part text, service text, quantity int, status text, stage text, note text)
language sql stable security definer set search_path='' as $$
 select i.reference, i.created_at, i.part, i.service, i.quantity, i.status, i.customer_stage, i.customer_note
 from public.customer_inquiries i
 where i.customer_user = auth.uid()
    or lower(i.email) = (select lower(u.email) from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null)
 order by i.created_at desc limit 100
$$;
revoke all on function public.my_inquiries() from public, anon;
grant execute on function public.my_inquiries() to authenticated;

-- Konto löschen: nur Kundenkonten (Mitarbeiter entfernt der Chef). Anfragen bleiben für Angebot und Rechnung erhalten,
-- verlieren aber die Verbindung zum Konto.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
 if exists(select 1 from public.memberships m where m.user_id=auth.uid()) then raise exception 'Mitarbeiterkonten löscht der Chef in Rohling'; end if;
 update public.customer_inquiries set customer_user=null where customer_user=auth.uid();
 delete from auth.users where id=auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------- Ersten Betrieb anlegen (Chef) ----------
-- Wer ein Konto hat, aber noch zu keinem Betrieb gehört, kann genau einen eigenen Betrieb anlegen und ist dort Admin (Chef).
-- Mitarbeiter kommen danach nur über einen Einladungscode dazu.
create or replace function public.create_company(p_name text) returns uuid
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); org uuid; n text:=left(trim(coalesce(p_name,'')),150);
begin
 if me is null then raise exception 'Bitte zuerst anmelden'; end if;
 if exists(select 1 from public.memberships where user_id=me) then raise exception 'Du gehörst schon zu einem Betrieb'; end if;
 if char_length(n)<2 then raise exception 'Bitte den Namen des Betriebs eintragen'; end if;
 -- Der erste Betrieb bekommt die feste ID aus anfragen.sql, damit Anfragen der Kundenseite bei ihm ankommen.
 lock table public.organizations in share row exclusive mode;
 if not exists(select 1 from public.organizations where id='19441386-52e3-4c98-8db2-7c053f42945d') then
  insert into public.organizations(id,name) values('19441386-52e3-4c98-8db2-7c053f42945d',n) returning id into org;
 else
  insert into public.organizations(name) values(n) returning id into org;
 end if;
 insert into public.memberships(organization_id,user_id,role,titel) values(org,me,'admin','Büro & Leitung');
 return org;
end $$;
revoke all on function public.create_company(text) from public, anon;
grant execute on function public.create_company(text) to authenticated;
