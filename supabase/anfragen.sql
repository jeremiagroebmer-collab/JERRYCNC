-- CNC OS: Kundenanfragen von der Kundenseite (bereits in Supabase ausgeführt).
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
