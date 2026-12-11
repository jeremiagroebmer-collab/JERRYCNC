"""Product cards, prefills and isolated demo intake, never real submissions."""
from pathlib import Path
from urllib.parse import urlparse
import mimetypes,os,re
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[2]
URL='http://rohling.test/JERRYCNC/kunden-demo/'
PRODUCTS=[('Pokal anfragen','pokal','Personalisierter Pokal'),('3D-Logo anfragen','logo','3D-Firmenlogo'),('Anhänger anfragen','anhaenger','Personalisierte Schlüsselanhänger')]
def route(r):
    u=urlparse(r.request.url)
    rel=u.path.removeprefix('/JERRYCNC/')
    if rel.endswith('/'):rel+='index.html'
    target=ROOT/rel
    if u.netloc=='rohling.test' and r.request.method=='GET' and target.is_file():
        return r.fulfill(body=target.read_bytes(),content_type=mimetypes.guess_type(target)[0] or 'application/octet-stream')
    return r.abort()
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for width,motion in [(320,'reduce'),(390,'no-preference'),(1280,'no-preference')]:
        ctx=br.new_context(viewport={'width':width,'height':900},has_touch=width<600,service_workers='block',reduced_motion=motion)
        ctx.route('**/*',route)
        p=ctx.new_page()
        errors=[]; foreign=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.on('request',lambda r: foreign.append(r.url) if urlparse(r.url).netloc!='rohling.test' or r.method!='GET' else None)
        def home():
            p.goto(URL,wait_until='load')
            p.get_by_role('link',name='Pokale, Logos & mehr').click()
            expect(p).to_have_url(re.compile('#personalisierte-produkte$'))
            expect(p.get_by_role('heading',name='Mach’s persönlich.')).to_be_visible()
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            expect(p.locator('.personal-card')).to_have_count(3)
            for image in p.locator('.personal-card img').all():
                image.scroll_into_view_if_needed()
                expect(image).to_have_js_property('complete',True)
                assert image.evaluate('e=>e.naturalWidth')>0
        home()
        out=os.environ.get('PRODUKT_SCREENSHOTS')
        if out:p.locator('#personalisierte-produkte').screenshot(path=str(Path(out)/f'produkte-{width}.png'))
        for label,key,title in PRODUCTS:
            home()
            p.get_by_role('link',name=label).click()
            expect(p).to_have_url(re.compile('produkt='+key))
            expect(p.locator('#personal-context-title')).to_have_text(title)
            expect(p.locator('#service')).to_have_value('print')
            expect(p.locator('#quantity')).to_have_value('')
            expect(p.locator('#part')).to_have_value(title)
            if key=='anhaenger':expect(p.locator('#kind')).to_have_value('kleinserie')
            p.get_by_role('button',name='Testanfrage erstellen').click()
            expect(p.locator('#result')).to_contain_text('Es wurde nichts gesendet')
            p.get_by_text('Im Demo-Eingang ansehen').click()
            expect(p.locator('#demo-inbox')).to_contain_text(title)
            p.get_by_role('radio',name='Echte Anfrage').check()
            expect(p.locator('#description')).to_have_value('')
            expect(p.locator('#cname')).to_have_value('')
            expect(p.locator('#personal-context-title')).to_have_text(title)
        p.goto(URL+'anfrage.html?produkt=constructor')
        expect(p.locator('#personal-context')).not_to_be_visible()
        p.goto(URL+'leistungen.html')
        p.get_by_role('link',name='Produkte entdecken').click()
        expect(p).to_have_url(re.compile('#personalisierte-produkte$'))
        assert not errors and not foreign,(width,errors,foreign)
        ctx.close()
    br.close()
print('Drei Produktwege in drei Ansichten, Testeingang und Wechsel zur echten Anfrage geprüft. Kein Versand.')
