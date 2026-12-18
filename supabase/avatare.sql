-- Rohling: Profilbilder im Team sichtbar machen.
-- Einmal im Supabase SQL-Editor ausführen, NACH team.sql. Mehrfaches Ausführen ist unschädlich.
-- Jeder kann nur sein eigenes Bild setzen oder löschen. Sehen können es nur Mitglieder desselben Betriebs.
-- Das Bild ist ein kleines JPEG (etwa 160×160 Pixel) als data-URL, höchstens ~60 KB.

create table if not exists public.team_avatars (
 user_id uuid primary key references auth.users(id) on delete cascade,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 image text not null check (char_length(image)<=60000 and image like 'data:image/jpeg;base64,%'),
 updated_at timestamptz not null default now()
);
create index if not exists team_avatars_org on public.team_avatars(organization_id, updated_at);
alter table public.team_avatars enable row level security;
revoke all on public.team_avatars from anon, authenticated;

-- Eigenes Bild setzen (p_image null = löschen).
create or replace function public.team_avatar_set(p_image text) returns void
language plpgsql security definer set search_path='' as $$
declare org uuid:=public.team_my_org(); me uuid:=auth.uid();
begin
 if me is null or org is null then raise exception 'Kein Betrieb'; end if;
 if p_image is null or p_image='' then
  delete from public.team_avatars where user_id=me;
  return;
 end if;
 insert into public.team_avatars(user_id,organization_id,image,updated_at) values(me,org,p_image,now())
 on conflict (user_id) do update set organization_id=excluded.organization_id,image=excluded.image,updated_at=now();
end $$;
revoke all on function public.team_avatar_set(text) from public, anon;
grant execute on function public.team_avatar_set(text) to authenticated;

-- Alle Bilder des eigenen Betriebs. Ohne p_since: alle. Mit p_since: nur neuere, dazu immer die Liste aller user_id mit Bild
-- (damit gelöschte Bilder auch auf anderen Geräten verschwinden).
create or replace function public.team_avatar_list(p_since timestamptz default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare org uuid:=public.team_my_org();
begin
 if org is null then raise exception 'Kein Betrieb'; end if;
 return jsonb_build_object(
  'ids',coalesce((select jsonb_agg(a.user_id) from public.team_avatars a where a.organization_id=org),'[]'::jsonb),
  'items',coalesce((select jsonb_agg(jsonb_build_object('user_id',a.user_id,'image',a.image,'at',a.updated_at))
    from public.team_avatars a where a.organization_id=org and (p_since is null or a.updated_at>p_since)),'[]'::jsonb),
  'now',now());
end $$;
revoke all on function public.team_avatar_list(timestamptz) from public, anon;
grant execute on function public.team_avatar_list(timestamptz) to authenticated;
