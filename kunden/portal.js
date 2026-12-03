'use strict';
(() => {
  const cfg = window.CNC_PORTAL || {};
  const form = document.getElementById('inquiry');
  const button = document.getElementById('submit');
  const result = document.getElementById('result');
  const allowed = /\.(pdf|step|stp|stl|png|jpe?g)$/i;
  const MAX = 8 * 1024 * 1024;
  let widget, sending = false, started = false, requestId;
  const message = (text, error = false) => { result.textContent = text; result.dataset.error = String(error); };
  const material = form.elements.material;
  const list = document.getElementById('print-materials');
  let chosen = CncPrintMaterial.bindInput(material,list,[]);
  const refresh = () => {
    const printing = form.elements.service.value === 'print';
    const business = form.elements.customerType.value === 'business';
    document.getElementById('material-field').hidden = !printing; material.disabled = !printing;
    document.getElementById('company-field').hidden = !business;
    form.elements.company.disabled = !business; form.elements.company.required = business;
  };
  const params = new URLSearchParams(location.search);
  const adviceRequested = params.get('hilfe') === '1';
  const initialService = adviceRequested ? 'cad' : params.get('leistung');
  document.getElementById('advice-request').hidden = !adviceRequested;
  if (['cad','print','cnc'].includes(initialService)) form.elements.service.value = initialService;
  if (adviceRequested) form.elements.description.placeholder = 'Was möchtest du umsetzen? Hast du ein Muster, ein Foto oder ein kaputtes Teil?';
  form.elements.service.addEventListener('change',refresh);
  form.elements.customerType.addEventListener('change',refresh);
  refresh();
  for (const link of document.querySelectorAll('[data-service]')) {
    link.addEventListener('click', () => { form.elements.service.value = link.dataset.service; refresh(); });
  }
  const linkTo = (holder, title, href) => {
    const link = document.createElement('a'); link.textContent = title; link.href = href; holder.append(link);
  };
  if (cfg.email || cfg.phone) {
    const contact = document.getElementById('direct-contact'); contact.hidden = false;
    contact.append('Alternativ: ');
    if (cfg.email) linkTo(contact, cfg.email, 'mailto:' + cfg.email);
    if (cfg.email && cfg.phone) contact.append(' · ');
    if (cfg.phone) linkTo(contact, cfg.phone, 'tel:' + cfg.phone.replace(/[^+\d]/g, ''));
  }
  const legal = document.getElementById('legal');
  if (cfg.imprintUrl) linkTo(legal, 'Impressum', cfg.imprintUrl);
  if (cfg.privacyUrl) linkTo(legal, 'Datenschutz', cfg.privacyUrl);
  legal.hidden = !legal.children.length;
  const fileInput = form.elements.file;
  const checkFile = () => {
    const f = fileInput.files[0];
    fileInput.setCustomValidity(!f ? '' : !allowed.test(f.name) ? 'Bitte PDF, STEP, STL, PNG oder JPG auswählen.' : f.size > MAX ? 'Die Datei darf maximal 8 MB groß sein.' : '');
  };
  fileInput.addEventListener('change', checkFile);
  form.addEventListener('input', () => { if (!sending) requestId = undefined; });
  if (!cfg.endpoint || !cfg.siteKey || !cfg.imprintUrl || !cfg.privacyUrl) {
    message('Vorschau: Das Formular ist noch nicht für Kunden freigeschaltet.');
    return;
  }
  fetch(cfg.endpoint,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6000)})
    .then(r=>r.ok?r.json():Promise.reject())
    .then(({materials})=>{
      if(Array.isArray(materials))chosen=CncPrintMaterial.bindInput(material,list,
        materials.filter(m=>m&&typeof m.id==='string'&&typeof m.label==='string'));
    }).catch(()=>{document.getElementById('material-help').textContent='Vorschläge gerade nicht verfügbar. Du kannst dein Wunschmaterial trotzdem eingeben.';});
  const bot = document.createElement('script');
  bot.async = true;
  bot.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  bot.onerror = () => message('Der Spamschutz ist gerade nicht erreichbar. Bitte lade die Seite neu.', true);
  bot.onload = () => {
    widget = window.turnstile.render('#bot-check', {
      sitekey: cfg.siteKey, action: 'customer_inquiry', size: 'flexible',
      callback: () => { started = true; if (!sending) button.disabled = false; },
      'expired-callback': () => { started = false; button.disabled = true; },
      'error-callback': () => { started = false; button.disabled = true; message('Spamschutz nicht verfügbar. Bitte lade die Seite neu.', true); }
    });
  };
  document.head.append(bot);
  form.addEventListener('submit', async e => {
    e.preventDefault(); checkFile();
    if (sending || !started || !form.reportValidity()) return;
    const token = window.turnstile.getResponse(widget);
    if (!token) { message('Bitte warte kurz auf den Spamschutz.', true); return; }
    sending = true; button.disabled = true;
    const data = new FormData(form);
    requestId ||= crypto.randomUUID();
    if(!material.disabled)data.set('materialId',chosen());
    data.set('requestId', requestId); data.set('token', token);
    const fields = form.querySelector('.fields');
    fields.inert = true;
    message('Anfrage wird gesendet …');
    try {
      const response = await fetch(cfg.endpoint, {method:'POST', body:data, credentials:'omit', cache:'no-store', signal:AbortSignal.timeout(35000)});
      const reply = await response.json();
      if (!response.ok || !reply.reference) {
        const known = {400:'Bitte prüfe deine Angaben und die Datei.',403:'Spamschutz abgelaufen. Bitte versuche es erneut.',413:'Die Datei ist größer als 8 MB.',429:'Zu viele Anfragen. Bitte versuche es später erneut.'};
        throw Error(known[response.status] || 'Die Anfrage konnte nicht bestätigt werden. Bitte versuche es erneut.');
      }
      form.reset(); refresh(); requestId = undefined;
      message('Deine Anfrage ist angekommen. Eingangsnummer: ' + reply.reference + '. Das ist noch keine Auftragsbestätigung.');
    } catch (e) { message(e.name === 'TypeError' || e.name === 'TimeoutError' ? 'Verbindung unterbrochen. Bitte versuche es erneut.' : e.message, true); }
    finally { sending = false; fields.inert = false; started = false; button.disabled = true; window.turnstile.reset(widget); }
  });
})();
