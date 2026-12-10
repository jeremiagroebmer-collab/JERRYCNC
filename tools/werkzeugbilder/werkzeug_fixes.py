"""Artwork-only patch. Preserve the existing front exactly for Senker and Gewindeformer."""
import json,re,sys,math
from pathlib import Path
from xml.etree import ElementTree as ET
INK='#293638'
M='#728984'
G='#a5b8b4'
S='#c3d2ce'
L='#e0e9e6'
H='#f1f6f4'
R='#879d98'
D='#506763'
def p(d,f=L,s=INK,w=2.15,**extra):
 attributes=''.join(f' {k.replace("_","-")}="{v}"' for k,v in extra.items())
 return f'<path d="{d}" fill="{f}" stroke="{s}" stroke-width="{w}"{attributes}/>'
def l(d,s=INK,w=1.6):return p(d,'none',s,w)
def rear(k,item):
 w,h,old,x,y=item
 if k=='senker':
  seam=231
  paths=[
   p('M230 53.35 529 53.5Q533 53.5 536 56.7L590 110.6Q591.5 112 590 113.5L543.2 157.2Q541.5 159 538 159L230 160.7Z',S,'none'),
   p('M230 57H532L544 70H230Z',L,'none'),
   p('M230 94H568L576 102H230Z','#d4e0dc','none'),
   p('M230 132H570L543 157.2H230Z',R,'none'),
   # Spanner flat starts well behind the cutter; the square end remains visibly chamfered.
   p('M439 80h121l30.7 31.7-23.9 23.2H439q-5 0-5-5V85q0-5 5-5Z',G),
   l('M439 84h124',L,1.8),
   l('M230 53.35 529 53.5Q533 53.5 536 56.7L590 110.6Q591.5 112 590 113.5L543.2 157.2Q541.5 159 538 159L230 160.7',INK,2.2)]
 else:
  seam=189
  paths=[
   p('M188 32H414Q419 32 422 37H431Q435 37 437 32H550Q554 32 557 35L589.5 67Q591 68.5 589 70.5L557 100Q554 103 549 103H439Q435 103 431 100H422Q418 103 413 102H188Z',S,'none'),
   p('M188 38H413L421 43H431L438 38H553L562 46H188Z',H,'none'),
   p('M188 59H579L589 68 575 82H188Z',D,'none'),
   p('M188 83H574L557 100 549 102H438L431 99H422L414 101H188Z',R,'none'),
   p('M414 33Q418 37 422 37H431Q435 37 437 33V101Q434 100 431 100H422Q417 103 414 102Z',G,'none'),
   l('M415 33q8 33 0 69m18-65q6 27 1 62',INK,1.8),
   l('M188 32H414Q419 32 422 37H431Q435 37 437 32H550Q554 32 557 35L589.5 67Q591 68.5 589 70.5L557 100Q554 103 549 103H439Q435 103 431 100H422Q418 103 413 102H188',INK,2.2)]
 geo=''.join(paths)
 front=f'<defs><clipPath id="PHOTO_CLIP_FRONT"><rect x="{x}" y="{y}" width="{seam-x}" height="{h}"/></clipPath></defs><g clip-path="url(#PHOTO_CLIP_FRONT)">{old}</g>'
 return [w,h,geo+front,x,y]
def wrench():
 w,h=462,108
 body='M15 43C25 19 43 14 57 17C68 19 75 29 85 34Q94 39 105 39L356 40C379 40 395 35 411 30C428 25 445 33 451 48C458 67 444 86 425 87C414 88 400 82 386 79Q369 75 356 75H105C91 75 80 82 68 93C54 103 34 99 23 90Q22 88 25 88L41 83Q52 80 54 67Q57 55 49 48L42 42Q37 39 31 41L18 45Q14 46 15 43Z'
 # Twelve lobes of the box end. The hole is transparent, not painted white.
 cx,cy=424,58
 pts=[]
 for j in range(24):
  a=(j+.5)*math.tau/24
  r=17.8 if j%2==0 else 15.9
  pts.append((cx+r*math.cos(a),cy+r*math.sin(a)))
 ring=''
 for j,v in enumerate(pts):
  u=pts[j-1];t=pts[(j+1)%len(pts)]
  before=tuple(v[i]*.80+u[i]*.20 for i in [0,1]);after=tuple(v[i]*.8+t[i]*.20 for i in [0,1])
  ring+=('M' if j==0 else 'L')+f'{before[0]:.1f} {before[1]:.1f}Q{v[0]:.1f} {v[1]:.1f} {after[0]:.1f} {after[1]:.1f}'
 ring+='Z'
 outer=p(body+ring,L,INK,2.6,fill_rule='evenodd')
 bevel=p('M24 89Q43 101 60 91C77 77 91 69 105 69H357Q385 69 403 77Q422 84 439 76Q432 86 424 87Q411 85 387 79Q369 75 356 75H105C91 75 80 82 68 93Q54 104 31 96Z',R,'none')
 upper=l('M25 35q17-21 34-12 11 5 18 13 10 10 29 10h251q27 0 53-10',H,2.4)
 channel=p('M87 52H361q4 0 4 4t-4 4H86Q77 60 71 65L64 73 70 60q6-8 17-8Z',S,R,1.25)
 shoulder=l('M393 43q10-12 24-12m-27 39q6 5 13 7',R,1.5)
 inside_rim=f'<path d="M401 58a23 23 0 1 0 46 0 23 23 0 1 0-46 0Z{ring}" fill="{G}" fill-rule="evenodd" stroke="{INK}" stroke-width="1.45"/>'
 return [w,h,outer+bevel+upper+channel+shoulder+inside_rim,0,0]
def standalone(path):
 raw=path.read_text().strip()
 raw=re.sub(r'<!--.*?-->','',raw,flags=re.S)
 assert not any(token in raw.lower() for token in ('<!doctype','<script','<image','href=','<filter','<lineargradient','<foreignobject','<style','<pattern','<mask','<clippath','<use')),path
 svg=ET.fromstring(raw)
 x,y,w,h=(float(v) for v in svg.get('viewBox').split())
 assert all(math.isfinite(z) for z in [x,y,w,h]) and min(w,h)>0
 allowed={'svg','title','desc','g','path','ellipse','circle','line','polyline','polygon','rect'}
 for child in svg.iter():
  local=child.tag.split('}')[-1]
  assert local in allowed and not any(a.lower().startswith('on') for a in child.attrib), (path,local)
 raw=raw[raw.index('>',raw.index('<svg'))+1:raw.rindex('</svg>')]
 raw=re.sub(r'<(desc|title)(?:\s[^>]*)?>.*?</\1>','',raw,flags=re.S)
 raw=re.sub(r'>\s+<','><',raw).strip()
 return [int(w),int(h),raw,int(x),int(y)]
if __name__=='__main__':
 source,output=map(Path,sys.argv[1:3])
 s=source.read_text()
 state=json.loads('{'+s.split('const data={',1)[1].split('\n};',1)[0]+'}')
 changes={}
 for key in ('senker','gewindeformer'):changes[key]=rear(key,state[key])
 for src in map(Path,sys.argv[3:]):
  for f in sorted(src.glob('*.svg')):
   assert f.stem in state and f.stem not in changes,f
   changes[f.stem]=standalone(f)
 changes.setdefault('handwerkzeug',wrench())
 state.update(changes)
 output.mkdir(parents=True,exist_ok=True)
 svgdir=output/'svg';svgdir.mkdir(exist_ok=True)
 for key,(w,h,raw,x,y) in changes.items():
  pic=f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{x} {y} {w} {h}"><g shape-rendering="geometricPrecision" stroke-linecap="round" stroke-linejoin="round">{raw}</g></svg>'
  pic=pic.replace('PHOTO_CLIP','photo-clip-'+key)
  ET.fromstring(pic)
  (svgdir/f'{key}.svg').write_text(pic)
 hdr=s.split('const data={',1)[0]
 trail=s.split('const data={',1)[1].split('\n};',1)[1]
 (output/'werkzeugkonturen.js').write_text(hdr+'const data={\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in sorted(state.items()))+'\n};'+trail)
 print(', '.join(sorted(changes)))
