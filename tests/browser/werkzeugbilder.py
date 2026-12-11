"""Regression through the real catalogue entry point, with only synthetic local stock."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from urllib.parse import urlparse
import json,mimetypes,os
root=Path(__file__).resolve().parents[2]
url='http://rohling.test/JERRYCNC/'
parts=[dict(id='c',number='WZ-C',title='Test-Schaftfräser',role='Schneidwerkzeug',toolKind='Schaftfräser',stockGroup='cutting',diameter=8,shaftDiameter=8,totalLength=70,qty=3)]
def route(r):
 u=urlparse(r.request.url)
 if u.netloc!='rohling.test': return r.abort()
 rel=u.path.removeprefix('/JERRYCNC/') or 'index.html'
 p=root/rel
 if not p.is_file():return r.fulfill(status=404,body='')
 r.fulfill(body=p.read_bytes(),content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream')
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,theme in [(320,'light'),(390,'dark'),(1280,'light')]:
  c=br.new_context(viewport={'width':width,'height':800},has_touch=width<400,device_scale_factor=3 if width<400 else 1,service_workers='block')
  c.route('**/*',route)
  c.add_init_script('''if(!sessionStorage.getItem('seeded')){localStorage.setItem('cncos_v03',JSON.stringify({tools:''' + json.dumps(parts) + '''}));localStorage.setItem('cncos_demo_cleanup_v1','1');localStorage.setItem('cncos_theme', '''+json.dumps(theme)+''');sessionStorage.setItem('seeded','1')}''')
  p=c.new_page();errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
  p.goto(url+'?ansicht=werkzeugbilder',wait_until='load')
  tiles=p.locator('#actionModal .tool-tile')
  expect(tiles).to_have_count(50)
  expect(tiles.locator('.contour-art')).to_have_count(50)
  assert len(set(tiles.locator('.contour-art').evaluate_all('(nodes)=>nodes.map(n=>n.dataset.toolArt)')))==50
  expect(tiles.locator('img, image, canvas, foreignObject, use')).to_have_count(0)
  assert tiles.locator('.contour-art').evaluate_all("(nodes)=>nodes.every(n=>n instanceof SVGSVGElement && getComputedStyle(n).shapeRendering==='geometricprecision')")
  if width >= 1000:
   p.evaluate("document.body.style.zoom='1.5'")
   zoomed=tiles.locator('[data-tool-art="schaftfraeser"]')
   assert zoomed.bounding_box()['width']>300 and zoomed.bounding_box()['height']>175
   assert zoomed.locator('path').count()>5
   p.evaluate("document.body.style.removeProperty('zoom')")
  assert p.locator('#actionModal').evaluate('(m)=>m.scrollWidth<=m.clientWidth')
  picker=p.locator('#toolGallerySection')
  categories=p.locator('[data-gallery-pick]')
  def pick(key):
   if width<=720:p.get_by_role('combobox',name='Werkzeuggruppe',exact=True).select_option(key)
   else:p.locator(f'[data-gallery-pick="{key}"]').click()
   expect(picker).to_have_value(key)
   expect(p.locator(f'[data-gallery-pick="{key}"]')).to_have_attribute('aria-pressed','true')
   expect(p.locator('.tool-gallery .tool-selection-group:visible')).to_have_count(1)
   shown=p.locator(f'[data-gallery-section="{key}"] .tool-tile').count()
   expect(p.locator('#toolGalleryCount')).to_have_text(f"{shown} {'Typ' if shown==1 else 'Typen'}")
  expect(categories).to_have_count(8)
  for key in ('mill','drill','thread','turn','spindle','holders','general','hand'):pick(key)
  pick('mill')
  if width>720:
   expect(picker).not_to_be_visible()
   control=p.locator('[data-gallery-pick="thread"]')
   control.focus()
   control.press('Space')
   expect(control).to_be_focused()
   expect(control).to_have_attribute('aria-pressed','true')
   pick('mill')
  else:
   expect(picker).to_be_visible()
   assert picker.bounding_box()['height']>=44
   expect(p.locator('.tool-gallery-desktop')).not_to_be_visible()
  assert p.locator('#actionModal').evaluate('(m)=>m.scrollWidth<=m.clientWidth')

  expect(picker).to_have_value('mill')
  expect(p.locator('.tool-gallery .tool-selection-group:visible')).to_have_count(1)
  cutter=p.get_by_role('button',name='Schaftfräser',exact=True).locator('.contour-art')
  assert cutter.bounding_box()['width']>=(120 if width<600 else 180)
  outline=cutter.locator('.contour-outline')
  assert outline.evaluate("(n)=>getComputedStyle(n).vectorEffect")=='non-scaling-stroke'
  assert outline.evaluate("(n)=>getComputedStyle(n).stroke") == ('rgb(191, 216, 209)' if theme=='dark' else 'rgb(41, 54, 56)')
  # The approved holder illustration, not the old outline-only trace.
  pick('holders')
  art=p.get_by_role('button',name='ER-Futter',exact=True).locator('.catalog-b')
  expect(art).to_be_visible()
  assert art.locator('path').count()>=20
  pick('mill')
  for label in ('Eckmesserkopf 90°','Planmesserkopf','Hochvorschubfräser','Rundplattenfräser'):
   head=p.get_by_role('button',name=label,exact=True).locator('.catalog-b')
   expect(head).to_be_visible()
   assert head.locator('clipPath').count()==0
   assert head.locator('ellipse').count()>=5
  for group,keys in {
   'mill':['scheibenfraeser','scheibennutfraeser','sonderwerkzeug','t-nutenfraeser'],
   'drill':['senker'],
   'thread':['gewindeformer'],
   'spindle':['sonderaufnahme','spindeltaster','fein-ausdrehkopf'],
   'general':['messschieber','buegelmessschraube'],
   'hand':['messuhr','lehre-pruefmittel','handwerkzeug','sonstiges'],
   'holders':['bohrfutter','schrumpffutter','hydrodehnspannfutter','fraesdorn-fuer-messerkopf','weldon-aufnahme','spannzange','reduzierhuelse','verlaengerung','zubehoer']
  }.items():
   pick(group)
   for key in keys:
    expect(tiles.locator(f'[data-tool-art="{key}"]')).to_be_visible()
  pick('hand')
  expect(p.get_by_role('region',name='Handwerkzeug',exact=True).locator('.tool-tile')).to_have_count(4)
  for label in ('Lehre / Prüfmittel','Messuhr','Sonstiges'):
   p.get_by_role('button',name=label,exact=True).click()
   expect(p.locator('#f_stockGroup')).to_have_value('general')
   expect(p.locator('#f_toolKind')).to_have_value(label)
   p.locator('#closeModal').click()
   p.get_by_role('button',name='Neues Teil mit Bild').click()
   expect(picker).to_have_value('hand')
  pick('mill')
  out=os.environ.get('GALLERY_SCREENSHOT_DIR')
  if out:p.screenshot(path=str(Path(out)/f'gallery-{width}.png'))
  pick('drill')
  p.get_by_role('button',name='Wechselkopfbohrer',exact=True).click()
  expect(p.locator('#f_toolKind')).to_have_value('Bohrer')
  expect(p.locator('#f_variant')).to_have_value('Wechselkopfbohrer')
  expect(p.locator('#f_title')).to_have_value('Wechselkopfbohrer')
  expect(p.locator('#toolPreview')).to_be_visible()
  p.locator('#closeModal').click()
  expect(p.locator('#app .art-thumb [data-tool-art="schaftfraeser"]').first).to_be_visible()
  p.get_by_role('button',name='Neues Teil mit Bild').click()
  expect(picker).to_have_value('drill')
  pick('mill')
  p.get_by_role('button',name='Planmesserkopf',exact=True).click()
  expect(p.locator('#f_toolKind')).to_have_value('Messerkopf')
  expect(p.locator('#f_variant')).to_have_value('Planmesserkopf')
  expect(p.locator('#toolPreview')).to_be_visible()
  p.locator('#closeModal').click()
  p.get_by_role('button',name='Neues Teil mit Bild').click()
  pick('spindle')
  p.get_by_role('button',name='Spindeltaster',exact=True).click()
  expect(p.locator('#f_stockGroup')).to_have_value('general')
  expect(p.locator('#f_variant')).to_have_value('Spindeltaster')
  p.locator('#closeModal').click()
  p.get_by_role('button',name='Neues Teil mit Bild').click()
  expect(p.locator('.tool-gallery .modal-footer')).not_to_be_visible()
  p.get_by_role('button',name='Anderes Werkzeug anlegen').click()
  expect(p.locator('#f_toolKind')).to_be_visible()
  p.locator('#closeModal').click()
  assert not errors,errors
  c.close()
 br.close()
print('50 Kacheln, 3 Formularvarianten und Lagerbild in 3 Ansichten geprüft.')
