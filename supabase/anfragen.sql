-- Rohling: Kundenanfragen von der Kundenseite (bereits in Supabase ausgeführt).
-- Besucher dürfen nur einfügen (feste Spalten). Lesen, ändern, löschen dürfen nur admin und geschaeftsfuehrer.
-- Schutz: höchstens 60 neue Anfragen pro Stunde insgesamt.
-- Hinweis: Die Organisations-ID unten gehört zum Projekt Jerrycnc.
create table if not exists public.customer_inquiries (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null default '19441386-52e3-4c98-8db2-7c053f42945d' references public.organizations(id) on delete cascade,
 reference text not null default ('WEB-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
 created_at timestamptz not null default now(),
 status text not null default 'neu' check (status in ('neu','uebernommen','abgelehnt')),
 service text not null check (service in ('cad','print','cnc')),
 customer_type text not null check (customer_type in ('private','business')),
 name text not null check (char_length(name) between 1 and 120),
 company text check (company is null or char_length(company)<=120),
 email text not null check (char_length(email) between 5 and 200 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
 phone text check (phone is null or char_length(phone)<=40),
 part text not null check (char_length(part) between 1 and 120),
 description text check (description is null or char_length(description)<=2000),
 quantity integer not null check (quantity between 1 and 100000),
 material text check (material is null or char_length(material)<=120),
 consent boolean not null check (consent),
 handled_at timestamptz,
 handled_by uuid references auth.users(id)
);
alter table public.customer_inquiries enable row level security;
revoke all on public.customer_inquiries from anon, authenticated;
grant insert (service,customer_type,name,company,email,phone,part,description,quantity,material,consent) on public.customer_inquiries to anon;
grant select, delete on public.customer_inquiries to authenticated;
grant update (status,handled_at,handled_by) on public.customer_inquiries to authenticated;
-- Policies und Trigger: siehe Migration "customer_inquiries" im Supabase-Projekt (inquiry_public_insert, inquiry_admin_read/update/delete, customer_inquiries_limit).

-- Paket 87 (bereits in Supabase ausgeführt, Migration "inquiry_customer_status"): Auftragsstatus für Kunden.
-- Die Kundenseite erzeugt die Anfragenummer selbst (WEB- plus 8 Zeichen A-Z/0-9). Mit Nummer und E-Mail darf man NUR Stand und Notiz abfragen.
alter table public.customer_inquiries
 add column if not exists customer_stage text check (customer_stage is null or customer_stage in ('geprueft','angebot','fertigung','versandbereit','abgeschlossen')),
 add column if not exists customer_note text check (customer_note is null or char_length(customer_note)<=200);
alter table public.customer_inquiries drop constraint if exists customer_inquiries_reference_format;
alter table public.customer_inquiries add constraint customer_inquiries_reference_format check (reference ~ '^WEB-[A-Z0-9]{8}$');
create unique index if not exists customer_inquiries_reference_key on public.customer_inquiries(reference);
grant insert (reference) on public.customer_inquiries to anon;
grant update (customer_stage,customer_note) on public.customer_inquiries to authenticated;
create or replace function public.inquiry_status(p_ref text, p_email text)
returns table(status text, stage text, note text, created_at timestamptz)
language sql security definer set search_path='' stable as $$
 select i.status, i.customer_stage, i.customer_note, i.created_at
 from public.customer_inquiries i
 where i.reference = upper(trim(p_ref)) and lower(i.email) = lower(trim(p_email))
 limit 1
$$;
revoke all on function public.inquiry_status(text,text) from public;
grant execute on function public.inquiry_status(text,text) to anon, authenticated;
