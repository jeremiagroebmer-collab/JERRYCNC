/* Loaded after CNC OS's main script. Public and internal views share a deployment, not credentials. */
window.CncCustomerUi = {install(app) {
  'use strict';
  const PAGE=25;
  const {actionButton,esc,cloudEl,cloudNotice,openAction,$,toast,notify,switchDiscipline,discipline,save}=app;
  const state=app.state;
  const catalog=window.CncPrintMaterial;
  const printBadge=(m,status)=>'<span class="tag">'+esc(status.label)+'</span>'+(m?'<span> '+esc(m.title)+'</span>':'');
  function materialBadge(o){
    const req=o.webInquiry?.material;
    if(!req||!catalog)return '';
    const c=app.quoteCalc(o);
    const stock=c.mat&&c.free!==null?c.free+c.consumed:c.free;
    const need=(o.quoteMaterialQty===null||o.quoteMaterialQty===undefined||o.quoteMaterialQty==='')?null:c.need;
    const availability=catalog.status(c.mat,need,stock);
    const amount=c.mat&&availability.free!==null?' · frei: '+esc(Number(availability.free.toFixed(5)))+' '+esc(c.mat.unit||''):'';
    return '<p class="notice">Kundenwunsch: '+esc(req.label)+' · '+printBadge(c.mat,availability)+amount+'</p>';
  }
  function allScopes(db){return {[discipline()]:db,...(db._disciplines||{})};}
  function localMaterial(db,row){
    if(!row.material_catalog_id||!catalog)return null;
    const found=Object.entries(allScopes(db)).find(([,area])=>area.materials?.some(m=>m.id===row.material_catalog_id&&catalog.isPrint(m)));
    if(!found)return null;
    const [scope,area]=found, item=area.materials.find(m=>m.id===row.material_catalog_id);
    return {scope,item};
  }
  const model=window.CncCustomerWeb;
  let activeDownload=false;
  const ready=()=>{const {demoMode,practiceMode,cloudClient,cloudUser,cloudOrg,cloudRole}=state();return !demoMode&&!practiceMode&&cloudClient&&cloudUser&&cloudOrg&&['admin','geschaeftsfuehrer'].includes(cloudRole);};
  const related=(db,id)=>[db,...Object.values(db._disciplines||{})].flatMap(a=>a.orders||[]).find(o=>o.id===model.orderId(id));
  const fileButton=(id,name)=>actionButton('Datei herunterladen: '+esc(name),'web-order-file',id);
  const links=()=>'<div class="actions"><a class="secondary" href="kunden/">Kundenseite</a>'+actionButton('Online-Anfragen','web-inbox','1')+'</div>';
  const orderAttachment=o=>{
    const f=o.webInquiry?.file;
    return f&&ready()&&f.org===state().cloudOrg?'<section class="card"><h3>Datei aus der Online-Anfrage</h3>'+fileButton(o.id,f.name)+'</section>':'';
  };
  async function download(file) {
    const {cloudOrg,cloudUser,cloudClient}=state();
    if (!ready() || !file || file.org!==cloudOrg) throw Error('Datei nicht verfügbar. Bitte im richtigen Firmenkonto anmelden.');
    if (activeDownload) return;
    activeDownload=true;
    try {
      const org=cloudOrg,user=cloudUser.id;
      const {data,error}=await cloudClient.storage.from('customer-inquiry-files').download(file.path);
      if (error || !data || !ready() || state().cloudOrg!==org || state().cloudUser.id!==user) throw Error('Datei konnte nicht geladen werden.');
      const link=document.createElement('a'),url=URL.createObjectURL(data);
      link.href=url; link.download=file.name; document.body.append(link); link.click(); link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
    } finally {activeDownload=false;}
  }
  function inbox(){
    const {demoMode,practiceMode,cloudOrg,cloudUser,cloudClient}=state();
    if (demoMode||practiceMode) {toast('Online-Anfragen sind im Demo- und Übungsmodus gesperrt.');return;}
    if (!ready()) {cloudEl('cloudAuth').hidden=false;cloudNotice('Bitte anmelden und „Online-Anfragen“ erneut öffnen.');return;}
    const org=cloudOrg,user=cloudUser.id;
    openAction('Online-Anfragen','<p class="muted">Website-Anfragen kommen automatisch hier an. Erst nach eurer Prüfung werden sie weiterbearbeitet.</p><div class="list" id="webInquiryList" aria-live="polite"></div><button type="button" class="secondary" id="webMore" hidden>Weitere laden</button>',()=>true,'Schließen');
    const dialog=$('actionModal'), list=$('webInquiryList'), more=$('webMore');
    let offset=0;
    const valid=()=>dialog.open&&dialog.contains(list)&&ready()&&state().cloudOrg===org&&state().cloudUser.id===user;
    async function load(){
      if(!valid())return;
      more.disabled=true;
      if(offset===0)list.textContent='Anfragen werden geladen …';
      try{
        const {data,error}=await cloudClient.from('customer_inquiries').select('id,organization_id,created_at,service,contact_name,email,company,title,quantity,due,description,file_name,storage_path,customer_type,material_label,material_catalog_id').eq('organization_id',org).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+PAGE-1);
        if(!valid())return;
        if(error)throw Error('Online-Eingang konnte nicht geladen werden. Ist die Portal-Datenbank bereits eingerichtet?');
        if(offset===0)list.replaceChildren();
        if(!data.length&&offset===0)list.textContent='Noch keine Online-Anfragen.';
        for(const row of data){
          const seen=related(state().db,row.id);
          const card=document.createElement('section');
          card.className='card';
          const info=document.createElement('p'); info.className='muted small';
          info.textContent=[model.services[row.service],row.quantity+' Stk.',row.due?'Wunschtermin '+row.due:'',new Date(row.created_at).toLocaleString('de-DE')].filter(Boolean).join(' · ');
          const title=document.createElement('h3');title.textContent=row.title;
          const client=document.createElement('p');client.textContent=[row.customer_type==='private'?'Privatperson':row.customer_type==='business'?'Firma':'',row.company,row.contact_name,row.email].filter(Boolean).join(' · ');
          const desc=document.createElement('p');desc.textContent=row.description;desc.style.whiteSpace='pre-wrap';
          card.style.overflowWrap='anywhere';
          const actions=document.createElement('div');actions.className='actions';
          const add=document.createElement('button');add.type='button';add.className='primary';
          add.textContent=seen?'In CNC OS öffnen':'Zur Kalkulation übernehmen';
          add.onclick=()=>{
            if(!valid())return;
            try {
              let {db}=state();
              const old=related(db,row.id), area=old&&db.orders.some(o=>o.id===old.id)?discipline():old?Object.keys(db._disciplines||{}).find(k=>db._disciplines[k].orders?.some(o=>o.id===old.id)):(localMaterial(db,row)?.scope||model.target(row.service));
              if(!area||!switchDiscipline(area,false))return;
              ({db}=state());
              const existing=related(db,row.id);
              if(!existing){
                const fresh=model.toOrder(row,db.materials,catalog);
                db.orders.push(fresh);
                try {save();}catch(e){db.orders.pop();throw e;}
              }
              dialog.close();
              app.openQuote(model.orderId(row.id));
            } catch(e) {notify('Anfrage konnte nicht übernommen werden. Bitte erneut versuchen.');}
          };
          actions.append(add);
          const f=model.attachment(row);
          if(f){
            const get=document.createElement('button');get.type='button';get.className='secondary';
            get.textContent='Datei herunterladen: '+f.name;
            get.onclick=()=>{if(valid())download(f).catch(e=>notify(e.message));};
            actions.append(get);
          }
          card.append(info,title,client,desc);
          if(row.service==='print'&&row.material_label&&catalog){
            const item=localMaterial(state().db,row)?.item;
            const status=catalog.status(item,null);
            const label=document.createElement('p');
            label.textContent='Druckmaterial: '+row.material_label+' · '+status.label;
            card.append(label);
          }
          card.append(actions);list.append(card);
        }
        offset+=data.length;more.hidden=data.length<PAGE;
      }catch(e){if(valid()){list.textContent=e.message;offset=0;more.textContent='Erneut versuchen';more.hidden=false;}}
      finally {more.disabled=false;}
    }
    more.onclick=()=>{more.textContent='Weitere laden';load();};
    load();
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(b?.dataset.webInbox)inbox();
    if(b?.dataset.webOrderFile){
      const o=state().db.orders.find(x=>x.id===b.dataset.webOrderFile);
      if(o)download(o.webInquiry?.file).catch(err=>notify(err.message));
    }
  });
  return {links,orderAttachment,materialBadge};
}};
