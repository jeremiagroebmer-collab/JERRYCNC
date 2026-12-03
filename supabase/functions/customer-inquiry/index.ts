import {createHandler} from './intake.mjs';
import {publicMaterials} from './print-catalog.mjs';

const env = (key: string) => Deno.env.get(key) || '';
const base = env('SUPABASE_URL').replace(/\/$/, '');
const key = env('SUPABASE_SERVICE_ROLE_KEY');
const org = env('CNC_INQUIRY_ORG');
const secret = env('CNC_TURNSTILE_SECRET');
const origins = env('CNC_PORTAL_ORIGINS').split(',').map(s=>s.trim()).filter(Boolean);
const ready = Boolean(base && key && secret &&
  /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(org) &&
  origins.length && origins.every(origin => {
    try {const url = new URL(origin); return url.protocol==='https:' && url.origin===origin;} catch {return false;}
  }));
const api = (path: string, init: RequestInit = {}) => fetch(base+path,{
  ...init, headers:{apikey:key, authorization:'Bearer '+key, ...init.headers},
  signal:AbortSignal.timeout(10000)
});
const bucketPath = '/storage/v1/object/customer-inquiry-files';
const encoded = (path: string) => path.split('/').map(encodeURIComponent).join('/');
const table = '/rest/v1/customer_inquiries';
const handler = createHandler({org,origins},{
  catalog: async () => {
    if(env('CNC_PUBLIC_PRINT_CATALOG')!=='1') return [];
    const query=new URLSearchParams({select:'payload',organization_id:'eq.'+org,limit:'1'});
    const response=await api('/rest/v1/workspace_snapshots?'+query);
    if(!response.ok)throw Error('Material catalog unavailable');
    return publicMaterials((await response.json())[0]?.payload);
  },
  verify: async (token: string, hostname: string) => {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST', body:new URLSearchParams({secret,response:token}),signal:AbortSignal.timeout(6000)
    });
    if (!res.ok) throw Error('Verification unavailable');
    const v = await res.json();
    return v.success===true && v.hostname===hostname && v.action==='customer_inquiry';
  },
  exists: async (id: string) => {
    const q = new URLSearchParams({select:'id',id:'eq.'+id,organization_id:'eq.'+org,limit:'1'});
    const response = await api(table+'?'+q);
    if (!response.ok) throw Error('Lookup failed');
    return (await response.json()).length===1;
  },
  upload: async (path: string, file: File) => {
    const response = await api(bucketPath+'/'+encoded(path),{
      method:'POST',headers:{'content-type':'application/octet-stream','x-upsert':'false'},body:file
    });
    if (!response.ok) throw Error('File storage failed');
  },
  insert: async (row: unknown) => {
    const response = await api(table,{method:'POST',headers:{'content-type':'application/json',prefer:'return=minimal'},body:JSON.stringify(row)});
    if (response.ok) return 'ok';
    // 5xx and network errors are uncertain. Keep the attachment in case the row exists.
    if (response.status>=500) throw Error('Insert outcome uncertain');
    if (response.status===409 && (await response.json()).code==='23505') return 'duplicate';
    return 'rejected';
  },
  remove: async (path: string) => {
    const response = await api(bucketPath,{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({prefixes:[path]})});
    if (!response.ok) console.warn('An unlinked inquiry attachment needs storage cleanup.');
  }
});
Deno.serve(request => ready ? handler(request) : new Response('Not configured',{status:503,headers:{'cache-control':'no-store'}}));
