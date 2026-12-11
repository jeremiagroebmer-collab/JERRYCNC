"""A mobile refresh gesture that doesn't capture regular scrolling or erase forms."""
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
def pull(p,selector,dy,dx=0):
    return p.locator(selector).evaluate("""(el,[dy,dx]) => {
      const touch=(x,y)=>new Touch({identifier:1,target:el,clientX:x,clientY:y});
      const fire=(type,points,changed)=>el.dispatchEvent(new TouchEvent(type,{
         bubbles:true,cancelable:true,touches:points,changedTouches:[changed]
      }));
      let start=touch(120,160), end=touch(120+dx,160+dy);
      fire('touchstart',[start],start);
      const prevented=!fire('touchmove',[end],end);
      const stage=document.querySelector('.rh-refresh')?.dataset.state||'';
      return {prevented,stage};
    }""",[dy,dx])
def finish(p,selector,dy,dx=0):
    p.locator(selector).evaluate("""(el,[dy,dx]) =>
      el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],
        changedTouches:[new Touch({identifier:1,target:el,clientX:120+dx,clientY:160+dy})]}))""",[dy,dx])
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for motion in ['no-preference','reduce']:
        ctx=br.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,service_workers='block',reduced_motion=motion)
        ctx.route('**/*',route)
        p=ctx.new_page()
        errors=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.goto(URL)
        expect(p.locator('html')).to_have_class('rh-touch-refresh')
        p.evaluate('window.marker = 123')
        assert pull(p,'h1',45)['stage']=='pull'
        finish(p,'h1',45)
        expect(p.locator('.rh-refresh')).to_have_attribute('data-state','idle')
        assert p.evaluate('window.marker')==123
        assert not pull(p,'h1',15,120)['prevented']
        finish(p,'h1',15,120)
        assert not pull(p,'h1',-90)['prevented']
        finish(p,'h1',-90)
        p.evaluate('scrollTo({top:320,behavior:"instant"})')
        assert p.evaluate('scrollY>250')
        assert not pull(p,'h1',170)['prevented']
        finish(p,'h1',170)
        p.evaluate('scrollTo({top:0,behavior:"instant"})')
        assert p.evaluate('scrollY <= 1')
        assert pull(p,'h1',130)['stage']=='ready'
        if motion=='reduce':
            assert p.locator('.rh-refresh img').evaluate("e => getComputedStyle(e).animationName")=='none'
        with p.expect_navigation(wait_until='load'):
            finish(p,'h1',130)
            expect(p.locator('.rh-refresh')).to_have_attribute('data-state','loading',timeout=2000)
        assert p.evaluate('typeof window.marker')=='undefined'
        p.goto(URL+'anfrage.html')
        p.locator('#description').fill('Meine Eingabe darf nicht verloren gehen.')
        p.evaluate('scrollTo({top:0,behavior:"instant"})')
        assert p.evaluate('scrollY <= 1')
        assert pull(p,'h1',140)['stage']=='protected'
        finish(p,'h1',140)
        expect(p.locator('.rh-refresh')).to_have_attribute('data-state','idle')
        expect(p.locator('#description')).to_have_value('Meine Eingabe darf nicht verloren gehen.')
        assert not errors,errors
        ctx.close()
    # Real Chromium touch input: confirm that the browser doesn't take the gesture away.
    ctx=br.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,service_workers='block')
    ctx.route('**/*',route)
    p=ctx.new_page()
    p.goto(URL)
    cdp=ctx.new_cdp_session(p)
    rect=p.locator('h1').bounding_box()
    x=int(rect['x']+16);y=int(rect['y']+12)
    def touch(kind,yy=None):
        cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if yy is None else [{'x':x,'y':yy}]})
    touch('touchStart',y)
    for offset in range(14,150,14):
        touch('touchMove',y+offset)
    expect(p.locator('.rh-refresh')).to_have_attribute('data-state','ready')
    with p.expect_navigation(wait_until='load'):
        touch('touchEnd')
    ctx.close()
    desktop=br.new_context(viewport={'width':1280,'height':850},service_workers='block')
    desktop.route('**/*',route)
    p=desktop.new_page()
    p.goto(URL)
    assert 'rh-touch-refresh' not in (p.locator('html').get_attribute('class') or '')
    expect(p.locator('.rh-refresh')).to_have_count(0)
    desktop.close()
    br.close()
print('Handygeste, Neuladen, normales Scrollen, geschützte Eingaben, weniger Bewegung und Desktop geprüft.')
