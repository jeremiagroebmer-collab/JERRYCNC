"""Non-submitting customer journeys from the real landing page."""
import mimetypes, os, re, struct
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[2]
URL='http://rohling.test/JERRYCNC/kunden-demo/'
VERT=[(0,0,0),(20,0,0),(20,20,0),(0,20,0),(0,0,20),(20,0,20),(20,20,20),(0,20,20)]
TRI=[(0,2,1),(0,3,2),(4,5,6),(4,6,7),(0,1,5),(0,5,4),(1,2,6),(1,6,5),(2,3,7),(2,7,6),(3,0,4),(3,4,7)]
STL=bytes(80)+struct.pack('<I',len(TRI))+b''.join(struct.pack('<12fH',0,0,0,*(val for i in tri for val in VERT[i]),0) for tri in TRI)
def route(r):
    u=urlparse(r.request.url)
    rel=u.path.removeprefix('/JERRYCNC/')
    if rel.endswith('/'):rel+='index.html'
    target=ROOT/rel
    if u.netloc=='rohling.test' and target.is_file():
        return r.fulfill(body=target.read_bytes(),content_type=mimetypes.guess_type(target)[0] or 'application/octet-stream')
    return r.abort()
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for width,height,motion in [(320,700,'reduce'),(390,844,'no-preference'),(768,850,'reduce'),(1440,950,'no-preference')]:
        ctx=br.new_context(viewport={'width':width,'height':height},has_touch=width<600,service_workers='block',reduced_motion=motion)
        ctx.route('**/*',route)
        p=ctx.new_page()
        errors=[]; foreign=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.on('request',lambda r: foreign.append(r.url) if urlparse(r.url).netloc!='rohling.test' or r.method!='GET' else None)
        def home():
            p.goto(URL,wait_until='load')
            expect(p.get_by_role('heading',name='Deine Idee. Zum Anfassen.')).to_be_visible()
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            expect(p.get_by_text('TESTVERSION')).to_be_visible()
        home()
        expect(p.locator('.launch-picture img')).to_have_js_property('complete',True)
        assert p.locator('.launch-picture img').evaluate('e=>e.naturalWidth')>0
        assert p.get_by_role('link',name='3D-Druckpreis berechnen').bounding_box()['y'] < height
        image_dir=os.environ.get('KUNDENSTART_SCREENSHOTS')
        if image_dir:
            p.wait_for_timeout(1050)
            p.screenshot(path=str(Path(image_dir)/f'start-{width}.png'))
        p.get_by_role('link',name='3D-Druckpreis berechnen').click()
        expect(p).to_have_url(re.compile(r'anfrage.html\?.*sofortpreis=1.*#stl-field$'))
        expect(p.locator('#service')).to_have_value('print')
        expect(p.locator('#stl-file')).to_be_visible()
        p.locator('#stl-file').set_input_files({'name':'test-20mm.stl','mimeType':'model/stl','buffer':STL})
        expect(p.locator('#stl-result')).to_contain_text('15 bis 20 € netto')
        expect(p.locator('#stl-result')).to_contain_text('nicht verbindlich')
        home()
        p.get_by_role('link',name='Projekt besprechen').click()
        expect(p.locator('#advice-request')).to_be_visible()
        expect(p.locator('#service')).to_have_value('')
        home()
        p.locator('.launch-repair').click()
        expect(p.locator('#advice-request')).to_be_visible()
        expect(p.locator('#kind')).to_have_value('einzelteil')
        home()
        p.locator('.launch-print').click()
        expect(p.locator('#service')).to_have_value('print')
        expect(p.locator('#kind')).to_have_value('prototyp')
        home()
        p.locator('.launch-cnc').click()
        expect(p.locator('#service')).to_have_value('cnc')
        expect(p.locator('#stl-field')).not_to_be_visible()
        assert not errors and not foreign,(width,errors,foreign)
        ctx.close()
    br.close()
print('4 Ansichten: Sofortpreis mit 20-mm-STL, Beratung, Ersatzteil, 3D-Prototyp und CNC-Vorauswahl ohne Absenden geprüft.')
