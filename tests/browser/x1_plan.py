"""ToolDance X1: public equipment vs. editable, non-operational cost plan."""
import os,mimetypes
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[2]
URL='http://rohling.test/JERRYCNC/'
def route(r):
    u=urlparse(r.request.url)
    rel=u.path.removeprefix('/JERRYCNC/')
    if not rel or rel.endswith('/'):rel+='index.html'
    target=ROOT/rel
    if u.netloc=='rohling.test' and r.request.method=='GET' and target.is_file():
        return r.fulfill(body=target.read_bytes(),content_type=mimetypes.guess_type(target)[0] or 'application/octet-stream')
    return r.abort()
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for width in [320,390,1280]:
        ctx=br.new_context(viewport={'width':width,'height':850},service_workers='block',reduced_motion='reduce')
        ctx.route('**/*',route)
        p=ctx.new_page()
        errors=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.goto(URL+'kunden-demo/maschinen.html')
        p.get_by_role('link',name='Geplante CNC-Fräse ansehen').click()
        expect(p.locator('#cnc-planung')).to_contain_text('IN PLANUNG')
        expect(p.locator('#cnc-planung')).to_contain_text('noch nicht verfügbar')
        expect(p.locator('#cnc-planung')).not_to_contain_text('€')
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        p.goto(URL+'?ansicht=x1-planung')
        expect(p.get_by_role('heading',name='ToolDance X1 Flood Ultimate + Handrad')).to_be_visible()
        expect(p.locator('#planForm input[name=purchase]')).to_have_value('6000')
        expect(p.locator('#planResult')).to_contain_text('36,16')
        p.get_by_text('So setzt sich das Startbudget zusammen').click()
        expect(p.get_by_text('MPG-Handrad',exact=True)).to_be_visible()
        p.locator('#planForm input[name=annualHours]').fill('125')
        expect(p.locator('#planResult')).to_contain_text('41,96')
        expect(p.get_by_role('button',name='Als Maschine anlegen')).to_have_count(0)
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        p.get_by_role('button',name='Andere Maschine planen').click()
        expect(p.get_by_role('button',name='Geplante ToolDance X1 ansehen')).to_be_visible()
        p.get_by_role('button',name='Geplante ToolDance X1 ansehen').click()
        expect(p.locator('#planResult')).to_contain_text('36,16')
        assert not errors,errors
        ctx.close()
    br.close()
print('Kundenseite und X1-Planung bei 320, 390 und 1280 px geprüft. Keine Maschine angelegt.')
