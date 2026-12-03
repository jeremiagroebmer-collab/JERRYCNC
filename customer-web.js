(function (root) {
  'use strict';
  const services = {cad:'CAD-Konstruktion',print:'3D-Druck',cnc:'CNC-Zerspanung',unsure:'Noch offen'};
  const target = service => service === 'print' ? 'printing' : 'cnc';
  const orderId = id => 'web-' + id;
  const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const attachment = row => row.file_name && uuid.test(row.organization_id) && uuid.test(row.id) &&
    typeof row.storage_path==='string' && row.storage_path.startsWith(row.organization_id+'/'+row.id+'/') &&
    /^[a-f0-9-]{36}\.bin$/.test(row.storage_path.split('/').at(-1)) ?
    {path:row.storage_path,name:row.file_name,org:row.organization_id} : null;
  function toOrder(row) {
    if (!uuid.test(row.id) || !Object.hasOwn(services,row.service)) throw Error('Ungültige Online-Anfrage.');
    const name = services[row.service];
    return {id:orderId(row.id),number:'WEB-'+row.id.replaceAll('-','').slice(0,12).toUpperCase(),
      status:'Anfrage',workflowVersion:1,createdAt:row.created_at,title:row.title,
      customer:row.company||row.contact_name,qty:row.quantity,due:row.due||'',
      notes:row.description+'\n\nLeistung: '+name+'\nKontakt: '+row.contact_name+' · '+row.email,
      webInquiry:{id:row.id,service:row.service,contact:row.contact_name,email:row.email,file:attachment(row)}};
  }
  const api = {services,target,orderId,attachment,toOrder};
  if (typeof module!=='undefined') module.exports=api;
  root.CncCustomerWeb=api;
})(typeof window!=='undefined'?window:globalThis);
