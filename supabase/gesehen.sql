-- Rohling: "Erledigt/gesehen"-Hinweise (Glocke) über alle Geräte eines Kontos abgleichen.
-- Einmal im Supabase SQL-Editor ausführen, NACH team.sql. Mehrfaches Ausführen ist unschädlich.
-- Jeder sieht und ändert nur seine eigenen Einträge.

create table if not exists public.user_msg_done (
 user_id uuid primary key references auth.users(id) on delete cascade,
 done jsonb not null default '{}'::jsonb check (jsonb_typeof(done)='object' and pg_column_size(done)<=200000),
 updated_at timestamptz not null default now()
);
alter table public.user_msg_done enable row level security;
revoke all on public.user_msg_done from anon, authenticated;

-- Führt die Einträge dieses Geräts (p_done: {schlüssel: 'JJJJ-MM-TT'}) mit dem Konto zusammen und gibt alles zurück.
-- p_replace=true ersetzt alles (z. B. "Hinweise zurücksetzen"). Einträge älter als 60 Tage fallen weg.
create or replace function public.user_msg_done_merge(p_done jsonb default '{}'::jsonb, p_replace boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); cur jsonb; res jsonb; cutoff text:=to_char(now()-interval '60 days','YYYY-MM-DD');
begin
 if me is null then raise exception 'Nicht angemeldet'; end if;
 if p_done is null or jsonb_typeof(p_done)<>'object' then p_done:='{}'::jsonb; end if;
 select done into cur from public.user_msg_done where user_id=me;
 res:=case when p_replace then p_done else coalesce(cur,'{}'::jsonb)||p_done end;
 select coalesce(jsonb_object_agg(k,v),'{}'::jsonb) into res from (
  select k,v from jsonb_each(res) as e(k,v)
  where char_length(k)<=300 and jsonb_typeof(v)='string' and v#>>'{}'>=cutoff
  order by v#>>'{}' desc limit 2000) x;
 insert into public.user_msg_done(user_id,done,updated_at) values(me,res,now())
 on conflict (user_id) do update set done=excluded.done,updated_at=now();
 return res;
end $$;
revoke all on function public.user_msg_done_merge(jsonb,boolean) from public, anon;
grant execute on function public.user_msg_done_merge(jsonb,boolean) to authenticated;
