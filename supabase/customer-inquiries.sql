-- Apply after schema.sql. No change to existing order data.
begin;
create table if not exists public.customer_inquiries (
 id uuid primary key,
 organization_id uuid not null references public.organizations(id) on delete restrict,
 created_at timestamptz not null default now(),
 service text not null check (service in ('cad','print','cnc','unsure')),
 contact_name text not null check (length(contact_name) between 1 and 100),
 email text not null check (length(email) between 3 and 254),
 company text not null default '' check (length(company) <= 120),
 title text not null check (length(title) between 1 and 140),
 quantity integer not null check (quantity between 1 and 1000000),
 due date,
 description text not null check (length(description) between 1 and 3000),
 file_name text,
 storage_path text unique,
 check ((file_name is null and storage_path is null) or
        (file_name is not null and length(file_name) between 1 and 120 and storage_path like organization_id::text || '/' || id::text || '/%'))
);
alter table public.customer_inquiries
 add column if not exists customer_type text not null default 'unspecified' check (customer_type in ('private','business','unspecified')),
 add column if not exists material_label text not null default '' check (length(material_label)<=120),
 add column if not exists material_catalog_id text check (material_catalog_id is null or material_catalog_id ~ '^[A-Za-z0-9_-]{1,100}$');
create index if not exists customer_inquiries_org_created_idx on public.customer_inquiries(organization_id, created_at desc, id desc);
alter table public.customer_inquiries enable row level security;
revoke all on public.customer_inquiries from public, anon, authenticated;
grant select on public.customer_inquiries to authenticated;
grant select,insert,delete on public.customer_inquiries to service_role;
drop policy if exists customer_inquiry_staff_read on public.customer_inquiries;
create policy customer_inquiry_staff_read on public.customer_inquiries for select to authenticated
 using (public.has_org_role(organization_id, array['admin','geschaeftsfuehrer']));
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('customer-inquiry-files','customer-inquiry-files',false,8388608,array['application/octet-stream'])
on conflict (id) do update set public=false,file_size_limit=8388608,allowed_mime_types=array['application/octet-stream'];
drop policy if exists customer_inquiry_file_staff_read on storage.objects;
create policy customer_inquiry_file_staff_read on storage.objects for select to authenticated
 using (bucket_id='customer-inquiry-files' and exists (
   select 1 from public.customer_inquiries i where i.storage_path=storage.objects.name
 ));
-- The subquery is subject to customer_inquiries RLS. No public read or browser write grants.
commit;
