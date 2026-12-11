"""Action feedback with no navigation side effects, real photos, and reduced motion."""
from pathlib import Path
from urllib.parse import urlparse
import mimetypes,os
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[2]
URL='http://rohling.test/JERRYCNC/kunden-demo/'
def route(r):
    u=urlparse(r.request.url)
    path=u.path.removeprefix('/JERRYCNC/')
    if path.endswith('/'):path+='index.html'
    target=ROOT/path
    if u.netloc=='rohling.test' and r.request.method=='GET' and target.is_file():
        return r.fulfill(body=target.read_bytes(),content_type=mimetypes.guess_type(target)[0] or 'application/octet-stream')
    return r.abort()
TRACE="""() => {
  const native=Element.prototype.animate;
  window.feedbackTrace=[];
  Element.prototype.animate=function (...args) {
    window.feedbackTrace.push(this.id || this.className);
    return native.apply(this,args);
  };
}"""
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for width,motion in [(320,'no-preference'),(390,'reduce'),(1280,'no-preference')]:
        ctx=br.new_context(viewport={'width':width,'height':870},has_touch=width<600,service_workers='block',reduced_motion=motion)
        ctx.route('**/*',route)
        p=ctx.new_page()
        p.add_init_script('('+TRACE+')()')
        errors=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        requests=[]
        p.on('request',lambda r:requests.append(r.url) if r.method!='GET' or urlparse(r.url).netloc!='rohling.test' else None)
        p.goto(URL)
        p.get_by_role('link',name='Pokale, Logos & mehr').click()
        expect(p.locator('.rh-stage')).not_to_have_class('rh-stage rh-leave')
        shots=p.locator('.personal-card figure img')
        expect(shots).to_have_count(3)
        for img in shots.all():
            img.scroll_into_view_if_needed()
            expect(img).to_have_js_property('complete',True)
            assert img.evaluate('e=>e.naturalWidth===768&&e.currentSrc.endsWith(".webp")')
        out=os.environ.get('ROHLING_PHOTOS')
        if out:p.locator('#personalisierte-produkte').screenshot(path=str(Path(out)/f'fotos-{width}.png'),animations='disabled')
        p.get_by_role('link',name='Pokal anfragen').click()
        expect(p.locator('#personal-context-title')).to_have_text('Personalisierter Pokal')
        expect(p.locator('.rh-stage')).to_have_class('rh-stage rh-enter')
        summary=p.locator('#optional-details > summary')
        summary.click()
        expect(p.locator('#optional-details')).to_have_js_property('open',True)
        p.locator('#customer-type').select_option('business')
        expect(p.locator('#company-field')).to_be_visible()
        p.get_by_role('radio',name='Echte Anfrage').check()
        p.get_by_role('radio',name='Testlauf').check()
        p.locator('#cname').fill('Test Kundenfeedback')
        p.locator('#cemail').fill('test@example.test')
        p.locator('#description').fill('Pokal für das Vereinsrennen.')
        p.get_by_role('button',name='Testanfrage erstellen').click()
        expect(p.locator('#result')).to_contain_text('Es wurde nichts gesendet.')
        if motion=='reduce':
            assert not p.evaluate('window.feedbackTrace')
            assert p.locator('.rh-stage').evaluate("e => getComputedStyle(e).display")=='none'
        else:
            assert p.evaluate("window.feedbackTrace.includes('fields') && window.feedbackTrace.includes('customer-type') && window.feedbackTrace.includes('check') && window.feedbackTrace.includes('result')"),p.evaluate('window.feedbackTrace')
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        assert not errors and not requests,(errors,requests)
        ctx.close()
    br.close()
print('Echte Fotos, Auswahl, Aufklappen, Testbestätigung und reduzierte Bewegung geprüft. Kein Versand.')
