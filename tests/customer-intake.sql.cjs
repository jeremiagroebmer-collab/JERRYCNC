/* Run with @electric-sql/pglite installed. Uses a new, ephemeral PostgreSQL instance. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const read=f=>fs.readFile(path.join(__dirname,'..',f),'utf8');
const uuid=i=>i+'aaa0000-0000-4000-8000-000000000001';
(async()=>{
  const db=new PGlite();
  try{
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
      $$;
      create schema storage; grant usage on schema storage to anon,authenticated,service_role;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      alter table storage.objects enable row level security;
      grant select on storage.objects to anon,authenticated;
    `);
    await db.exec((await read('supabase/schema.sql')).replace('create extension if not exists pgcrypto;',''));
    const schema=await read('supabase/customer-inquiries.sql');
    await db.exec(schema);
    await db.exec(schema);
    await db.exec(`
      insert into auth.users values ('${uuid(1)}'),('${uuid(2)}'),('${uuid(3)}');
      insert into public.organizations(id,name) values ('${uuid(4)}','Test A'),('${uuid(5)}','Test B');
      insert into public.memberships(organization_id,user_id,role) values
        ('${uuid(4)}','${uuid(1)}','admin'),('${uuid(5)}','${uuid(2)}','admin'),('${uuid(4)}','${uuid(3)}','viewer');
      set role service_role;
      insert into public.customer_inquiries(id,organization_id,service,contact_name,email,title,quantity,description,file_name,storage_path) values
       ('${uuid(6)}','${uuid(4)}','print','Test A','a@example.test','A',12,'Test','A.pdf','${uuid(4)}/${uuid(6)}/example.bin'),
       ('${uuid(7)}','${uuid(5)}','cad','Test B','b@example.test','B',1,'Test','B.pdf','${uuid(5)}/${uuid(7)}/example.bin');
      reset role;
      insert into storage.objects(bucket_id,name) select 'customer-inquiry-files',storage_path from public.customer_inquiries;
    `);
    const scope=async(role,id)=>{
      await db.exec('reset role; set role '+role+';');
      await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id||'']);
    };
    const attachments=()=>db.query('select name from storage.objects');
    for(const [role,id,title] of [['authenticated',uuid(1),'A'],['authenticated',uuid(2),'B'],['authenticated',uuid(3),null],['anon',null,null]]){
      await scope(role,id);
      if(role==='anon')await assert.rejects(db.query('select id from public.customer_inquiries'),/permission denied/);
      else assert.deepEqual((await db.query('select title from public.customer_inquiries')).rows,title?[{title}]:[]);
      assert.equal((await attachments()).rows.length,title?1:0);
      await assert.rejects(db.query("update public.customer_inquiries set title='x'"),/permission denied/);
    }
    await db.exec('reset role;');
    assert.equal((await db.query("select public from storage.buckets where id='customer-inquiry-files'")).rows[0].public,false);
    console.log('PASS: migration, private bucket, write denial and company/role isolation of rows and files.');
  }finally{await db.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
