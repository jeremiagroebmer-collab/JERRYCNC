"""Smooth inherited photo-mask contours; preserve separate heads as native curved linework."""
import json,re,sys,math
from pathlib import Path
from messer import A
source,wdir=Path(sys.argv[1]),Path(sys.argv[2])
s=source.read_text()
data=json.loads('{'+s.split('const data={',1)[1].split('\n};',1)[0]+'}')
store={}
P=r'(-?\d+(?:\.\d+)?)'
def mix(a,p,t):return (a[0]+(p[0]-a[0])*t,a[1]+(p[1]-a[1])*t)
def length(a,b):return math.dist(a,b)
def deviation(p,a,b):
 vx,vy=b[0]-a[0],b[1]-a[1]
 t=max(0,min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vy)/max(.0001,vx*vx+vy*vy)))
 return length(p,mix(a,b,t))
def xy(a):
 return ' '.join(f'{v:.1f}'.removesuffix('.0') for v in a)
def clear_outline(d,tol,r,bite):
 loops=[]
 for block in filter(str.strip,d.split('M')):
  commands=re.findall(r'([LQ]?)(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)',block)
  if not commands:continue
  # Restore intermediate points of quadratics, then reduce tiny traced corners.
  pts=[]
  for i,(command,x,y) in enumerate(commands):
   b=(float(x),float(y))
   if i>0 and commands[i-1][0]=='Q':
    a=pts[-2];c=pts.pop()
    pts.append(mix(mix(a,c,.5),mix(c,b,.5),.5))
   pts.append(b)
  while len(pts)>4:
   departures=[deviation(pts[i],pts[i-1],pts[(i+1)%len(pts)]) for i in range(len(pts))]
   j=min(range(len(pts)),key=departures.__getitem__)
   if departures[j]>tol:break
   pts.pop(j)
  arr=[]
  for i,v in enumerate(pts):
   a=pts[i-1];b=pts[(i+1)%len(pts)]
   la=max(.0001,length(v,a));lb=max(.0001,length(v,b))
   cos=((a[0]-v[0])*(b[0]-v[0])+(a[1]-v[1])*(b[1]-v[1]))/(la*lb)
   # Keep long machined shoulders and tooth corners; round short serrations and traced steps.
   if abs(cos)<.29 and min(la,lb)>3.4*r: c=.14*r
   elif bite and cos>-.42: c=.19*r
   elif cos>.25:c=.32*r
   else:c=r*(.82 if cos<-.36 else .55)
   k=min(la*.38,lb*.38,c)
   arr.append((mix(v,a,k/la),v,mix(v,b,k/lb)))
  parts=[]
  for before,v,after in arr:
   parts.append(('M' if not parts else 'L')+xy(before))
   if length(before,after)>=.24:parts.append('Q'+xy(v)+' '+xy(after))
  loops.append(''.join(parts)+'Z')
 return ''.join(loops)
keep={'spannzangenfutter-er-futter','gewindebohrer'}
toothed={'scheibenfraeser','sonderwerkzeug','schruppfraeser','gewindefraeser','gewindeformer','sonstiges','zubehoer'}
for k,raw in data.items():
 w,h,d,x,y=raw
 if k in A:
  w,h,d,x,y=A[k]
 elif k not in keep:
  first=re.search(r'<path d="([^"]+)"([^>]*)/>',d)
  assert first and 'PHOTO_CLIP' in d
  old=first.group(1)
  if 'transform=' not in first.group(2):
   assert old and set(re.findall('[a-zA-Z]',old)).issubset(set('MLQZ')),k
   base=min(w,h); teeth=k in toothed
   fixed=clear_outline(old,max(.47,base*(.006 if teeth else .009)),max(.9,base*(.013 if teeth else .023)),teeth)
   assert fixed.count('M')==old.count('M'),k
   d=d.replace(f'd="{old}"',f'd="{fixed}"')
  # Strip the first outline stroke without changing any inner feature strokes.
  start=d.index('/>')+2
  d=re.sub(r' stroke="[^"]+" stroke-width="[^"]+"','',d[:start],count=1)+d[start:]
  # Outline and clip use exactly the same geometry. Only the top line is stroked.
  d=d[:d.rfind('<path')]+d[d.rfind('<path'):].replace('<path ','<path class="contour-outline" ',1)
 store[k]=[w,h,d,x,y]
 svgdir=wdir/'svg'
 svgdir.mkdir(parents=True,exist_ok=True)
 (svgdir/f'{k}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{x} {y} {w} {h}"><g shape-rendering="geometricPrecision" stroke-linecap="round" stroke-linejoin="round">{d}</g></svg>'.replace('PHOTO_CLIP','photo-clip-'+k))
text='/* Rohling: geglättete Originalkonturen und separat nachgezeichnete Messerköpfe. Keine Maßskizzen. */\n'+s.split('\n',1)[1]
pre,rest=text.split('const data={',1);_,post=rest.split('\n};',1)
(wdir/'werkzeugkonturen.js').write_text(pre+'const data={\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in sorted(store.items()))+'\n};'+post)
