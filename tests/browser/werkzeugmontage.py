from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import base64
import json
import mimetypes
import os
from urllib.parse import urlparse
root=Path(__file__).resolve().parents[2]
url='http://rohling.test/JERRYCNC/'
db={'machines':[dict(id='m',title='SK40 Kombi',spindle='SK40',turret='20x20'),dict(id='other',title='Zweite Maschine',spindle='BT40')],
'tools':[
dict(id='h',number='WZ-H',title='ER32 Futter',toolKind='Spannzangenfutter',componentType='Halter',stockGroup='holders',role='Aufnahme/Futter',system='Spannzangenfutter',inKind='Maschinenkegel',inSize='SK40',interface='SK40',outKind='ER-Spannsystem',outSize='ER32',projection=63,totalLength=90,qty=1),
dict(id='z',number='WZ-Z',title='Spannzange ER32',toolKind='Spannzange',componentType='Spannzange',stockGroup='holders',role='Spannmittel',system='Spannzange',inKind='ER-Spannsystem',inSize='ER32',interface='ER32',outKind='Zylinderschaft',minDiameter=8,maxDiameter=12,acceptShaft='glatt,Weldon',projection=2,totalLength=40,qty=1),
dict(id='c',number='WZ-C',title='Lollipop-Testfräser',toolKind='Lollipopfräser',componentType='Schneidwerkzeug',stockGroup='cutting',role='Schneidwerkzeug',inKind='Zylinderschaft',inSize='12',shaftType='glatt',shaftDiameter=12,diameter=14,neckDiameter=5,neckLength=20,cuttingLength=24,totalLength=80,projection=44,qty=3),
dict(id='oos',number='WZ-NULL',title='Fräser ohne Bestand',toolKind='Schaftfräser',componentType='Schneidwerkzeug',role='Schneidwerkzeug',inKind='Zylinderschaft',inSize='12',shaftType='glatt',qty=0),
dict(id='unknown',number='WZ-UN',title='Lagerbestand unbekannt',toolKind='Schaftfräser',componentType='Schneidwerkzeug',role='Schneidwerkzeug',inKind='Zylinderschaft',inSize='12',shaftType='glatt',qty=None),
dict(id='wrong',number='WZ-W',title='Zu großer Schaft',toolKind='Schaftfräser',componentType='Schneidwerkzeug',role='Schneidwerkzeug',inKind='Zylinderschaft',inSize='20',shaftType='glatt',qty=4)],
'orders':[dict(id='o',number='A-TEST',title='Testauftrag',status='Neu',qty=1),dict(id='o2',number='B-TEST',title='Anderer Auftrag',status='Neu',qty=1),dict(id='closed',number='C-TEST',title='Geschlossen',status='Storniert')],
'planning':[dict(id='p',order='A-TEST',title='Passender Arbeitsgang',machineId='m',machine='SK40 Kombi'),dict(id='q',order='A-TEST',title='Andere Maschine',machineId='other',machine='Zweite Maschine'),dict(id='r',order='B-TEST',title='Anderer Arbeitsgang',machineId='m',machine='SK40 Kombi')]}
def route(r):
 u=urlparse(r.request.url)
 if u.netloc!='rohling.test': return r.abort()
 rel=u.path.removeprefix('/JERRYCNC/')
 if not rel: rel='index.html'
 p=root/rel
 if not p.is_file(): return r.fulfill(status=404,body='')
 r.fulfill(body=p.read_bytes(),content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,theme in [(320,'light'),(390,'dark'),(1280,'light')]:
  c=browser.new_context(viewport=dict(width=width,height={320:568,390:844,1280:920}[width]),has_touch=width<400,service_workers='block',accept_downloads=True)
  c.route('**/*',route)
  c.add_init_script('''if(!sessionStorage.getItem('seeded')){localStorage.setItem('cncos_v03',JSON.stringify('''+json.dumps(db,ensure_ascii=False)+'''));localStorage.setItem('cncos_demo_cleanup_v1','1');localStorage.setItem('cncos_theme', '''+json.dumps(theme)+''');sessionStorage.setItem('seeded','1')}''')
  p=c.new_page(); p.set_default_timeout(5000); errors=[]; p.on('pageerror',lambda e: errors.append(str(e)))
  p.goto(url+'?ansicht=werkzeuge',wait_until='load')
  p.locator('[data-new="toolassemblies"]').click()
  p.locator('#actionForm [name=machine]').select_option('m')
  p.get_by_role('button',name='Zusammenbau starten').click()
  expect(p.get_by_role('heading',name='Werkzeugaufbau')).to_be_visible()
  expect(p.locator('[data-assembly-part="h"]')).to_be_enabled()
  expect(p.locator('[data-assembly-part="h"] .assembly-stock-art svg[data-tool-art="spannzangenfutter-er-futter"]')).to_be_visible()
  def points_down(locator):
   expect(locator).to_be_visible()
   assert locator.evaluate("""svg=>{
    const g=svg.querySelector('.tool-silhouette'),b=g.getBBox(),m=g.transform.baseVal.getItem(0).matrix,v=svg.viewBox.baseVal;
    const left=new DOMPoint(b.x,b.y).matrixTransform(m);
    const right=new DOMPoint(b.x+b.width,b.y+b.height).matrixTransform(m);
    return left.y>right.y && right.y>=v.y-.5 && left.y<=v.y+v.height+.5 &&
      left.x>=v.x-.5 && right.x<=v.x+v.width+.5 && svg.getBoundingClientRect().height>=45;
   }""")
  points_down(p.locator('[data-assembly-part="h"] .assembly-stock-art svg'))
  expect(p.locator('.assembly-preview-empty')).to_be_visible()
  p.locator('#componentQuery').fill('nicht vorhanden')
  expect(p.locator('#componentInfo')).to_contain_text('0 verfügbare')
  p.locator('#componentQuery').fill('ER32')
  p.locator('[data-assembly-part="h"]').click()
  expect(p.locator('.assembly-part-art svg[data-tool-art="spannzangenfutter-er-futter"]')).to_be_visible()
  expect(p.locator('.assembly-preview .t3d-tabs')).to_be_visible()
  expect(p.locator('#componentQuery')).to_have_value('')
  p.locator('#assemblyCode').fill('WZ-KEIN')
  p.locator('#assemblyCode').press('Enter')
  expect(p.locator('#componentInfo')).to_contain_text('Keine passende Werkzeugnummer')
  p.locator('#assemblyCode').fill('WZ-Z')
  p.locator('#assemblyCode').press('Enter')
  p.locator('#showIncompatible').check()
  expect(p.locator('[data-assembly-part=oos]')).to_be_disabled()
  expect(p.locator('[data-assembly-part=oos]')).to_contain_text('Kein freier Bestand')
  expect(p.locator('[data-assembly-part=unknown]')).to_contain_text('Bestand unbekannt')
  expect(p.locator('[data-assembly-part=wrong]')).to_contain_text('außerhalb')
  target=p.locator('[data-component-scan]').get_attribute('data-component-scan')
  p.locator('[data-component-scan]').click()
  expect(p.get_by_text('Komponente für die Werkzeugmontage scannen.',exact=False)).to_be_visible()
  p.locator('#scanCode').fill(url+'?fachrichtung=cnc#record=tools:oos')
  p.locator('#scanCodeForm button').click()
  expect(p.locator('#scanMessage')).to_contain_text('Kein freier Bestand')
  uri=p.evaluate('link=>{const qr=qrcode(0,"M"); qr.addData(link); qr.make(); return qr.createDataURL(8,24)}',url+'?fachrichtung=cnc#record=tools:c')
  p.locator('#scanPhoto').set_input_files({'name':'test-qr.gif','mimeType':'image/gif','buffer':base64.b64decode(uri.split(',',1)[1])})
  expect(p.get_by_role('heading',name='Bereit zur Zuordnung')).to_be_visible()
  for key in ('spannzangenfutter-er-futter','spannzange','lollipopfraeser'):
   points_down(p.locator(f'.assembly-visual-list svg[data-tool-art="{key}"]'))
  out=os.environ.get('ASSEMBLY_SCREENSHOT_DIR')
  if out:p.locator('.assembly-visual-list').screenshot(path=str(Path(out)/f'aufbau-{width}.png'))
  expect(p.locator('.assembly-workspace')).to_contain_text('109 mm')
  expect(p.locator('[data-t3d-key="assemblyLength"]')).to_contain_text('109')
  p.locator('[data-stickout]').fill('90')
  p.locator('[data-stickout]').press('Tab')
  expect(p.locator('#assemblyMeasureHint')).to_contain_text('kleiner')
  expect(p.locator('[data-t3d-key="assemblyLength"]')).to_contain_text('109')
  p.locator('[data-stickout]').fill('42.5')
  p.locator('[data-stickout]').press('Tab')
  expect(p.locator('[data-t3d-key="assemblyLength"]')).to_contain_text('107,5')
  p.locator('[data-t3d-tab="3d"]').click()
  expect(p.locator('.t3d-view canvas')).to_be_visible()
  p.locator('[data-t3d-tab="draw"]').click()
  assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),(width,p.evaluate('document.documentElement.scrollWidth'))
  p.locator('[data-assembly-assign]').click()
  expect(p.locator('#actionForm option[value=closed]')).to_have_count(0)
  p.locator('#actionForm [name=order]').select_option('o')
  expect(p.locator('#actionForm option[value=r]')).to_have_count(0)
  assert p.locator('#actionForm option[value=q]').get_attribute('disabled') is not None
  p.locator('#actionForm [name=step]').select_option('p')
  p.locator('#actionForm button[type=submit]').click()
  expect(p.get_by_role('dialog')).to_have_count(0)
  # Reopening through the same URL verifies actual persisted values.
  p.reload(wait_until='load')
  p.locator(f'[data-view="toolassemblies:{target}"]').click()
  expect(p.locator('[data-stickout]')).to_have_value('42.5')
  expect(p.locator('[data-tms-remove]')).to_have_count(1)
  p.on('dialog',lambda d:d.accept())
  p.locator('[data-tms-remove]').click()
  expect(p.get_by_role('button',name='Auftrag zuordnen')).to_have_count(0)
  expect(p.locator('[data-assembly-part=c]')).to_contain_text('frei: 3')
  p.locator('button.backbtn[data-nav=toolassemblies]').last.click()
  p.locator('[data-tms-tab=parts]').click()
  p.get_by_role('button',name='Neues Teil mit Bild').click()
  p.locator('button[data-tool-kind="cutting|Lollipopfräser"]').click()
  p.locator('#f_shaftDiameter').fill('8')
  p.locator('#f_diameter').fill('10')
  p.locator('#f_neckDiameter').fill('4')
  p.locator('#f_neckLength').fill('17')
  p.locator('#f_totalLength').fill('65')
  p.locator('#f_qty').fill('2')
  expect(p.locator('#f_title')).to_have_value('Ø10 Lollipopfräser')
  p.locator('#entryForm button[type=submit]').click()
  expect(p.locator('#modal')).not_to_be_visible()
  expect(p.locator('.tms-item').filter(has_text='Ø10 Lollipopfräser')).to_contain_text('frei: 2')
  p.get_by_role('button',name='Neues Teil mit Bild').click()
  p.locator('button[data-tool-kind="cutting|Schaftfräser"]').click()
  expect(p.locator('#toolPreview')).to_be_visible()
  expect(p.locator('#toolPreview .dim[data-dim=totalLength]')).to_have_attribute('role','button')
  l1=p.locator('#toolPreview .dim[data-dim=totalLength] text')
  l1.tap() if width<400 else l1.click()
  expect(p.locator('#f_totalLength')).to_be_focused()
  p.keyboard.type('65,5')
  expect(p.locator('#toolPreview .dim[data-dim=totalLength]')).to_have_attribute('aria-label','l1 · Gesamtlänge · 65,5 mm bearbeiten')
  p.locator('#toolPreview .dim[data-dim=diameter] text').click()
  expect(p.locator('#f_diameter')).to_be_focused()
  p.keyboard.type('10')
  p.locator('#toolPreview .dim[data-dim=shaftDiameter]').press('Enter')
  expect(p.locator('#f_shaftDiameter')).to_be_focused()
  p.keyboard.type('8')
  p.locator('#toolPreview .dim[data-dim=cornerChamfer] text').click()
  expect(p.locator('#f_cornerChamfer')).to_be_focused()
  p.keyboard.type('5')
  p.locator('#entryForm button[type=submit]').click()
  expect(p.locator('#formError')).to_contain_text('Eckenfase muss kleiner')
  p.locator('#f_cornerChamfer').fill('0,5')
  p.locator('#toolPreview .dim[data-dim=projection] text').click()
  expect(p.locator('#f_projection')).to_be_focused()
  assert p.locator('#f_projection').evaluate("e => e.closest('details').open")
  box=p.locator('#toolPreview').bounding_box()
  p.locator('#fields').evaluate('e=>e.scrollBy(0,600)')
  assert p.locator('#fields').evaluate('e=>e.scrollTop')>0
  assert abs(p.locator('#toolPreview').bounding_box()['y']-box['y'])<2, p.locator('#toolPreview').bounding_box()
  assert p.evaluate("document.querySelector('#modal').scrollWidth <= document.querySelector('#modal').clientWidth+1")
  p.locator('#toolPreview [data-t3d-tab="3d"]').click()
  expect(p.locator('#toolPreview canvas')).to_be_visible()
  p.locator('#toolPreview [data-t3d-tab="sketch"]').click()
  p.locator('#entryForm button[type=submit]').click()
  expect(p.locator('#modal')).not_to_be_visible()
  row=p.locator('.tms-item').filter(has_text='Ø10 Schaftfräser')
  row.get_by_role('button',name='Ansehen').click()
  p.locator('button[data-edit^="tools:"]').first.click()
  expect(p.locator('#f_cornerChamfer')).to_have_value('0.5')
  expect(p.locator('#f_totalLength')).to_have_value('65.5')
  expect(p.locator('#toolPreview .dim[data-dim=cornerChamfer]')).to_have_attribute('aria-label','C · Eckenfase 45° · 0,5 mm bearbeiten')
  p.locator('#closeModal').click()
  p.goto(url+'?ansicht=werkzeuge',wait_until='load')
  p.locator('[data-tms-tab=parts]').click()
  p.locator('#stockGroup').select_option('holders')
  p.locator('.tms-item').filter(has_text='ER32 Futter').get_by_role('button',name='Ansehen').click()
  p.locator('button[data-edit^="tools:"]').first.click()
  p.locator('#toolPreview .dim[data-dim=totalLength] text').click()
  expect(p.locator('#f_totalLength')).to_be_focused()
  expect(p.locator('#f_totalLength')).to_have_value('90')
  p.locator('#toolPreview .dim[data-dim=projection] text').click()
  expect(p.locator('#f_projection')).to_be_focused()
  expect(p.locator('#f_projection')).to_have_value('63')
  p.locator('#toolPreview .dim[data-dim=outSize] text').click()
  expect(p.locator('#toolErSize')).to_be_focused()
  expect(p.locator('#toolErSize')).to_have_value('ER32')
  p.locator('#closeModal').click()
  p.goto(url+'?ansicht=werkzeugbilder',wait_until='load')
  expect(p.get_by_role('heading',name='Werkzeug nach Bild auswählen')).to_be_visible()
  expect(p.locator('.tool-gallery .tool-tile')).to_have_count(50)
  assert p.locator('.tool-gallery').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
  groups=[]
  for key in ['mill','drill','thread','turn','spindle','holders','hand','general']:
   if width<=720:p.get_by_role("combobox",name="Werkzeuggruppe").select_option(key)
   else:p.locator(f'[data-gallery-pick="{key}"]').click()
   expect(p.locator('.tool-selection-group:visible')).to_have_count(1)
   shown=p.locator('.tool-selection-group:visible')
   groups.extend(shown.locator('.tool-art .tool-silhouette').evaluate_all("""els => els.map(el=>{
    const b=el.getBBox(),v=el.ownerSVGElement.viewBox.baseVal;
    return {key:el.parentNode.dataset.toolArt,contents:el.innerHTML,bounds:[b.x,b.y,b.width,b.height],frame:[v.x,v.y,v.width,v.height]};
   })"""))
   frames=shown.locator('.tool-stage').evaluate_all('els=>els.map(e=>{const b=e.getBoundingClientRect();return [Math.round(b.width),Math.round(b.height)]})')
   assert min(f[0] for f in frames)>=130
   assert max(f[0] for f in frames)-min(f[0] for f in frames)<=1
   assert max(f[1] for f in frames)-min(f[1] for f in frames)<=1
  assert len({g['contents'] for g in groups})==50
  for g in groups:
   x,y,w,h=g['bounds']
   vx,vy,vw,vh=g['frame']
   assert vx<=x and vy<=y and x+w<=vx+vw and y+h<=vy+vh and w>=15 and h>=8,g['key']
   assert '<image' not in g['contents'] and 'linearGradient' not in g['contents']
  p.locator('button[data-tool-kind="general|Messschieber"]').click()
  expect(p.locator('#f_toolKind')).to_have_value('Messschieber')
  p.locator('#closeModal').click()
  assert not errors,errors
  print(f'PASS {width}px {theme}: search, stock, QR link/photo, tool creation, chain, measures, 3D, assignment, reload, removal, sticky dimension editing, chamfer, holder lengths, flat SVG gallery',flush=True)
  c.close()
 browser.close()
