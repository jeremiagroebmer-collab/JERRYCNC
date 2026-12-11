"""Navigate from start using the real desktop sidebar and phone menu."""
from pathlib import Path
from urllib.parse import urlparse
import mimetypes
import os
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[2]
url='http://rohling.test/JERRYCNC/'
def local(r):
 u=urlparse(r.request.url)
 path=root/(u.path.removeprefix('/JERRYCNC/') or 'index.html')
 if u.netloc=='rohling.test' and path.is_file():
  return r.fulfill(body=path.read_bytes(),content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
 return r.abort()
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,theme in [(320,'light'),(390,'dark'),(1280,'light'),(1280,'dark')]:
  c=br.new_context(viewport={'width':width,'height':860},has_touch=width<600,service_workers='block')
  c.route('**/*',local)
  c.add_init_script(f"localStorage.setItem('cncos_theme','{theme}'); localStorage.setItem('cncos_demo_cleanup_v1','1');")
  p=c.new_page()
  errors=[]
  p.on('pageerror',lambda e: errors.append(str(e)))
  p.goto(url,wait_until='load')
  nav=p.locator('#sidebar' if width>=901 else '#bottom')
  expect(nav).to_be_visible()
  expect(nav.locator('button[data-nav=home]')).to_have_attribute('aria-current','page')
  assert nav.locator('button[data-nav]').count() == nav.locator('button[data-nav] .nav-icon-tile .cnc-icon').count()
  assert nav.locator('button[data-nav] .nav-icon-tile .cnc-icon').evaluate_all("n=>n.every(i=>i instanceof SVGSVGElement&&getComputedStyle(i).width==='20px'&&getComputedStyle(i).strokeWidth==='1.75px'&&i.getAttribute('aria-hidden')==='true')")
  if width>=901:
   destination=nav.locator('button[data-nav=resources]')
   destination.focus()
   assert destination.evaluate("n=>getComputedStyle(n).outlineStyle==='solid'")
   destination.press('Enter')
   expect(destination).to_have_attribute('aria-current','page')
   page=p.get_by_role('navigation',name='Seitenpfad')
   expect(page).to_be_visible()
   page.get_by_role('button',name='Alle Bereiche').click()
  else:
   nav.locator('button[data-nav=all]').click()
   expect(nav.locator('button[data-nav=all]')).to_have_attribute('aria-current','page')
  expect(p.get_by_role('heading',name='Menü',exact=True)).to_be_visible()
  cards=p.locator('.nav-hub-grid button')
  expect(cards).to_have_count(11)
  expect(cards.locator('.nav-icon-tile svg')).to_have_count(11)
  if os.environ.get('NAV_SCREENSHOT_DIR'):
   p.screenshot(path=str(Path(os.environ['NAV_SCREENSHOT_DIR'])/f'nav-{width}-{theme}.png'))
  cards.filter(has_text='Lager & Werkzeug').click()
  expect(nav.locator('button[data-nav=resources]')).to_have_attribute('aria-current','page')
  page=p.get_by_role('navigation',name='Seitenpfad')
  expect(page.locator('[aria-current=location]')).to_have_text('Lager & Werkzeug')
  expect(page.get_by_role('button',name='Wie geht das?')).to_be_visible()
  assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
  assert not errors,errors
  c.close()
 br.close()
print('Navigation, Fokus, Symbole, aktive Seite und Seitenpfad in vier Ansichten geprüft.')
