#!/usr/bin/env python3
"""Erzeugt die Screenshots für die Anleitung (docs/anleitung/*.png) aus dem Demo-Konto.
Aufruf im Projektordner:  python3 tools/anleitung-bilder.py
Braucht Google Chrome (headless) und Pillow. Bei jeder sichtbaren Änderung neu ausführen,
danach  node tools/handbuch.cjs  (erzeugt BENUTZERHANDBUCH.md)."""
import json,os,re,shutil,subprocess,sys,tempfile,threading,http.server,socketserver,functools,io
from PIL import Image
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT=os.path.join(ROOT,'docs','anleitung')
CHROME=shutil.which('google-chrome') or shutil.which('chromium') or shutil.which('chromium-browser')
# name, Seite (data-nav), Überschrift des Ausschnitts (oder None = Seitenanfang), Breite, Höhe des Seitenanfangs
SHOTS=[
 ('start','',None,1100,900),('bereiche','all',None,1100,900),('auftraege','orders',None,1100,1000),
 ('lager','inventory',None,1100,1000),('maschinen','machines',None,1100,900),('maschinenkosten','machinecost',None,1100,1000),
 ('finanzen','finance',None,1100,1000),('firma','company',None,1100,1500),('kosten-uebersicht','company','Alle laufenden Kosten im Überblick',1100,0),
 ('auswertung','analytics',None,1100,1500),('diagramme','analytics','Diagramme',1100,0),('prognose','analytics','Prognose und Abbezahlung',1100,0),
 ('ausprobieren','practice',None,1100,1000),('hilfe','help',None,1100,1000),('daten','data',None,1100,1000),
 ('handy-start','',None,500,900),('handy-prognose','analytics','Prognose und Abbezahlung',500,0),('handy-kosten','company','Alle laufenden Kosten im Überblick',500,0)]
def chrome(args,url):
    for versuch in range(3):
        try:
            return subprocess.run([CHROME,'--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars','--virtual-time-budget=12000']+args+[url],capture_output=True,text=True,timeout=60)
        except subprocess.TimeoutExpired:
            print('Chrome hängt, neuer Versuch ...')
    raise SystemExit('Chrome antwortet nicht')
def main():
    only=set(sys.argv[1:])
    tmp=tempfile.mkdtemp(prefix='anleitung-')
    for f in os.listdir(ROOT):
        p=os.path.join(ROOT,f)
        if f in ('.git','node_modules','tools','docs','tests','supabase','.claude'):continue
        (shutil.copytree if os.path.isdir(p) else shutil.copy)(p,os.path.join(tmp,f))
    html=open(os.path.join(tmp,'index.html'),encoding='utf8').read()
    probe="""<script>setTimeout(function(){var q=new URLSearchParams(location.search);if(q.get('dark'))document.documentElement.dataset.theme='dark';var p=q.get('p');if(p){var b=document.createElement('button');b.dataset.nav=p;document.body.appendChild(b);b.click();b.remove()}setTimeout(function(){var h=q.get('h'),r=null;if(h){var hs=[].slice.call(document.querySelectorAll('h2'));var e=hs.filter(function(x){return x.textContent.trim()===h})[0];if(e){var s=e.closest('section')||e.parentElement;var bb=s.getBoundingClientRect();r=[bb.left+scrollX,bb.top+scrollY,bb.width,bb.height]}}document.body.setAttribute('data-rect',JSON.stringify(r))},1500)},3500)</script>"""
    k=html.rfind('</body>');open(os.path.join(tmp,'probe.html'),'w',encoding='utf8').write(html[:k]+probe+html[k:])
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self,*a):pass
    srv=socketserver.TCPServer(('127.0.0.1',0),functools.partial(Q,directory=tmp));port=srv.server_address[1]
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    os.makedirs(OUT,exist_ok=True);made=[]
    for name,nav,h,w,top in SHOTS:
        if only and name not in only:continue
        q='demo=1&p='+nav+('&h='+h if h else '')
        url='http://127.0.0.1:%d/probe.html?%s'%(port,q.replace(' ','%20'))
        y0,height=0,top
        if h:
            r=chrome(['--window-size=%d,1400'%w,'--dump-dom'],url).stdout
            m=re.search(r'data-rect=\'([^\']*)\'|data-rect="([^"]*)"',r)
            rect=json.loads((m.group(1) or m.group(2)).replace('&quot;','"')) if m else None
            if not rect:print('Abschnitt fehlt:',name);continue
            if os.environ.get('DEBUG'):print(name,rect)
            y0=max(0,int(rect[1])-12);height=int(rect[3])+24
        win=y0+height+120
        png=os.path.join(tmp,name+'.png')
        chrome(['--window-size=%d,%d'%(w,win),'--screenshot='+png],url)
        im=Image.open(png).convert('RGB');x0=230 if (h and w>600) else 0;im=im.crop((x0,y0,w,min(im.height,y0+height)))
        im.save(os.path.join(OUT,name+'.png'),optimize=True);made.append(name)
    srv.shutdown();shutil.rmtree(tmp,ignore_errors=True)
    print('Bilder erzeugt:',', '.join(made))
main()
