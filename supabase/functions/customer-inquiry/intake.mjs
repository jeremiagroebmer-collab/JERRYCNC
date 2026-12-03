export const MAX_FILE = 8 * 1024 * 1024;
const MAX_BODY = MAX_FILE + 65536;
const services = new Set(['cad','print','cnc','unsure']);
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
class Bad extends Error { constructor(status = 400) { super('Invalid inquiry'); this.status = status; } }
const field = (form, key, max, required = false) => {
  const values = form.getAll(key);
  if (values.length > 1 || (values.length && typeof values[0] !== 'string')) throw new Bad();
  const value = (values[0] || '').trim();
  if (value.length > max || (required && !value) || /[\0\x01-\x08\x0b\x0c\x0e-\x1f]/.test(value)) throw new Bad();
  return value;
};
const matchFile = async (file, ext) => {
  const bytes = new Uint8Array(await file.slice(0,512).arrayBuffer());
  const head = new TextDecoder().decode(bytes).replace(/^\uFEFF/, '').trimStart();
  if (ext === 'pdf') return head.startsWith('%PDF-');
  if (ext === 'step' || ext === 'stp') return head.startsWith('ISO-10303-21;');
  if (ext === 'png') return [137,80,78,71,13,10,26,10].every((v,i) => bytes[i]===v);
  if (ext === 'jpg' || ext === 'jpeg') return bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
  if (ext === 'stl') {
    if (bytes.length >= 84 && 84 + 50 * new DataView(bytes.buffer).getUint32(80,true) === file.size) return true;
    return /^solid\b/i.test(head) && /\bfacet\s+normal\b/i.test(head);
  }
  return false;
};
export async function decodeInquiry(form, org) {
  if (field(form,'website',120)) throw new Bad();
  const id = field(form,'requestId',36,true).toLowerCase();
  const service = field(form,'service',12,true);
  const email = field(form,'email',254,true);
  const company = field(form,'company',120);
  const client = field(form,'customerType',12)||'unspecified';
  if (!['private','business','unspecified'].includes(client) || (client==='business'&&!company)) throw new Bad();
  const material = service==='print'?field(form,'material',120):'';
  const candidate = service==='print'?field(form,'materialId',100):'';
  if(candidate&&!/^[a-zA-Z0-9_-]{1,100}$/.test(candidate)) throw new Bad();
  const quantityText = field(form,'quantity',7,true);
  const quantity = Number(quantityText);
  const due = field(form,'due',10);
  if (!uuid.test(id) || !services.has(service) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !/^\d+$/.test(quantityText) || quantity < 1 || quantity > 1000000) throw new Bad();
  if (due && (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(due) || !Number.isFinite(Date.parse(due)) ||
      new Date(due).toISOString().slice(0,10) !== due)) throw new Bad();
  const files = form.getAll('file');
  if (files.length > 1 || typeof files[0] === 'string') throw new Bad();
  const file = files[0]?.size ? files[0] : null;
  let fileName = null;
  if (file) {
    if (file.size > MAX_FILE) throw new Bad(413);
    fileName = file.name.replace(/[^\p{L}\p{N} _.-]/gu,'_').replace(/^\.+/,'').slice(-120);
    const ext = fileName.split('.').pop().toLowerCase();
    if (!fileName.includes('.') || !(await matchFile(file,ext))) throw new Bad();
  }
  return {token:field(form,'token',2048,true),file,row:{
    id, organization_id:org, service, contact_name:field(form,'name',100,true),
    email, company:client==='private'?'':company, customer_type:client, material_label:material, material_catalog_id:material&&candidate?candidate:null, title:field(form,'title',140,true),
    quantity, due:due || null, description:field(form,'description',3000,true), file_name:fileName,
    storage_path:file ? org + '/' + id + '/' + crypto.randomUUID() + '.bin' : null
  }};
}
async function boundedForm(request) {
  if (!/^multipart\/form-data\s*;/i.test(request.headers.get('content-type')||'')) throw new Bad();
  if (Number(request.headers.get('content-length')) > MAX_BODY) throw new Bad(413);
  const reader = request.body?.getReader();
  if (!reader) throw new Bad();
  const chunks = [];
  let length = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      length += value.length;
      if (length > MAX_BODY) { await reader.cancel(); throw new Bad(413); }
      chunks.push(value);
    }
    const body = new Uint8Array(length);
    let at = 0;
    for (const chunk of chunks) {body.set(chunk,at); at += chunk.length;}
    return await new Response(body,{headers:{'content-type':request.headers.get('content-type')}}).formData();
  } catch (e) { if (e instanceof Bad) throw e; throw new Bad(); }
  finally {reader.releaseLock();}
}
export function createHandler(config, deps) {
  return async request => {
    const origin = request.headers.get('origin');
    const allowed = Boolean(origin && config.origins.includes(origin));
    const cors = allowed ? {'access-control-allow-origin':origin,'vary':'Origin'} : {};
    const json = (status, data) => new Response(JSON.stringify(data),{status,headers:{
      ...cors,'content-type':'application/json; charset=utf-8','cache-control':'no-store'
    }});
    if (!allowed && !(request.method==='GET' && !origin)) return json(403,{ok:false});
    if (request.method==='OPTIONS') return new Response(null,{status:204,headers:{
      ...cors,'access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'content-type','cache-control':'no-store'
    }});
    if (request.method==='GET'){
      try{return json(200,{materials:deps.catalog?await deps.catalog():[]});}catch{return json(503,{ok:false});}
    }
    if (request.method!=='POST') return json(405,{ok:false});
    try {
      const {row,file,token} = await decodeInquiry(await boundedForm(request),config.org);
      if (!await deps.verify(token,new URL(origin).hostname)) return json(403,{ok:false});
      if(row.material_catalog_id){
        const fold=v=>String(v||'').trim().normalize('NFKC').toLocaleLowerCase('de');
        try {
          const catalog=deps.catalog?await deps.catalog():[];
          const m=catalog.find(x=>x.id===row.material_catalog_id&&fold(x.label)===fold(row.material_label));
          row.material_catalog_id=m?.id||null;
          if(m)row.material_label=m.label;
        }catch{row.material_catalog_id=null;}
      }
      if (await deps.exists(row.id)) return json(200,{reference:'WEB-' + row.id.toUpperCase()});
      if (file) await deps.upload(row.storage_path,file);
      // A transport failure can mean the row was committed. Do not delete the file
      // on an uncertain insert. Only remove it after a definitive database rejection.
      const outcome = await deps.insert(row);
      if (outcome !== 'ok' && file) await deps.remove(row.storage_path);
      if (outcome!=='ok' && (outcome!=='duplicate' || !await deps.exists(row.id))) return json(503,{ok:false});
      return json(outcome==='ok'?201:200,{reference:'WEB-' + row.id.toUpperCase()});
    } catch (e) {
      return json(e instanceof Bad ? e.status : 503,{ok:false});
    }
  };
}
