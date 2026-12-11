"""Visual coherence smoke test for the real internal pages, with isolated demo data."""
import base64, json, mimetypes, os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[2]
URL='http://rohling.test/JERRYCNC/?demo=1'
AREAS='home all orders resources production files office costs admin planning tools toolassemblies machines materials purchasing customers suppliers finance company analytics pdf documents help account data settings knowledge quality time maintenance pdm cam scan masterdata machineplan employees inventory'.split()
# Deliberately synthetic pixel, no real records.
TEST_PNG=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a91sAAAAASUVORK5CYII=')

def route(r):
    u=urlparse(r.request.url)
    p=ROOT/(u.path.removeprefix('/JERRYCNC/') or 'index.html')
    if u.netloc=='rohling.test' and p.is_file():
        return r.fulfill(body=p.read_bytes(),content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream')
    return r.abort()

def go(page,area):
    # Exercise delegated application navigation, including unlinked empty states.
    page.evaluate("""id=>{const el=document.createElement('button');el.dataset.nav=id;
      document.body.appendChild(el);el.click();el.remove()}""",area)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for width,height,theme in [(320,760,'light'),(390,844,'dark'),(1280,920,'light'),(1440,940,'dark')]:
        ctx=browser.new_context(viewport={'width':width,'height':height},has_touch=width<600,service_workers='block',reduced_motion='reduce')
        ctx.route('**/*',route)
        ctx.add_init_script('localStorage.setItem("cncos_theme",'+json.dumps(theme)+');localStorage.setItem("demo:cncos_theme",'+json.dumps(theme)+')')
        page=ctx.new_page()
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(URL)
        for area in AREAS:
            go(page,area)
            expect(page.locator('#app h1, #app h2').first).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),(width,theme,area)
            expect(page.locator('#app .section-visual')).to_have_count(0)
            if area=='pdf':
                expect(page.get_by_role('heading',name='Kein PDF gewählt')).to_be_visible()
            if area=='finance':
                n=page.locator('.money-hero strong').first
                assert n.evaluate("e=>parseFloat(getComputedStyle(e).fontSize)<35")
        go(page,'resources')
        page.get_by_text('Bereichsbild hinzufügen',exact=True).click()
        page.locator('[data-section-photo=resources]').set_input_files({'name':'test.png','mimeType':'image/png','buffer':TEST_PNG})
        expect(page.locator('.section-visual-custom img')).to_be_visible()
        assert page.locator('.section-visual-custom img').evaluate('e=>e.naturalWidth')>0
        page.get_by_text('Bereichsbild ändern',exact=True).click()
        page.get_by_role('button',name='Foto entfernen',exact=True).click()
        expect(page.locator('.section-visual-custom')).to_have_count(0)
        expect(page.get_by_text('Bereichsbild hinzufügen',exact=True)).to_be_visible()
        assert not errors,(width,theme,errors)
        ctx.close()
    browser.close()
print(f'{len(AREAS)*4} interne Ansichten ohne Seitenüberlauf geprüft; Bereichsbild und leere PDF-Ansicht getestet.')
