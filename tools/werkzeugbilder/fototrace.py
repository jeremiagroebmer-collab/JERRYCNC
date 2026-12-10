"""Turn the original photo contours into calmer catalogue vectors.
No photos or manufacturer text are shipped. Key silhouettes retain the original proportions.
"""
import json,sys,re,math
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as E
from io import BytesIO
from PIL import Image,ImageDraw,ImageFont,ImageOps
import cv2 as cv
import numpy as np
import fitz
from details import D
root=Path(sys.argv[2]).resolve()
repo=Path(sys.argv[1])
orig=ZipFile(next((root/'reference-out').glob('*Einzelbilder gerade*')))
trace=ZipFile(next((root/'reference-trace').glob('*.zip')))
files=[a for a in orig.namelist() if a.endswith('.jpg')]
svgfiles=[a for a in trace.namelist() if a.endswith('.svg')]
encoded=(repo/'werkzeugkonturen.js').read_text()
store=json.loads('{'+encoded.split('const data={',1)[1].split('\n};',1)[0]+'}')
keys=set(store)
ink='#293638'
keep={'spannzangenfutter-er-futter','gewindebohrer'}
pal=['#e1e9e7','#f2f6f5','#c1cfcc','#90a5a1','#4b615e']
dark={'bohrfutter','spannzange','schaftfraeser','kugelfraeser','radiusfraeser','vhm-bohrer','lollipopfraeser','sonstiges','drehmeissel','wendeplattenbohrer','weldon-aufnahme'}
# Areas carrying printed/cast codes in the photo instead of geometric details.
quiet={
 'abstechschwert':[(.18,.27,.87,.79)],
 'bohrstange':[(.26,.24,.89,.73)],
 'spindeltaster':[(.52,.23,.90,.76)],
 't-nutenfraeser':[(.79,.25,.95,.71)],
 'hydrodehnspannfutter':[(.44,.35,.60,.65)],
 'fraesdorn-fuer-messerkopf':[(.39,.36,.56,.63)],
 'weldon-aufnahme':[(.43,.34,.57,.60)],
 'platten-drehhalter':[(.18,.53,.9,.80)],
 'nc-anbohrer':[(.35,.25,.80,.63)],
}
def poly(d):
 return [np.array([tuple(map(float,x)) for x in re.findall(r'(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)',v)],np.float32) for v in d.split('M')[1:]]
def area(p):return abs(cv.contourArea(p))
def smoothed(p,err,maxround=3.0):
 p=cv.approxPolyDP(p,err,True).reshape(-1,2)
 if len(p)<3:return ''
 def xy(p):return f'{p[0]:.0f} {p[1]:.0f}'
 result=[]; before=[];after=[]
 for j,c in enumerate(p):
  a=p[(j-1)%len(p)]-c;b=p[(j+1)%len(p)]-c
  l,r=np.linalg.norm(a),np.linalg.norm(b)
  cos=np.dot(a,b)/(max(1,l*r))
  curvature=min(maxround,.22*l,.22*r) if cos<-.36 else 0
  if curvature<1.6:curvature=0
  before.append(c+a*curvature/max(1,l));after.append(c+b*curvature/max(1,r))
 for j,c in enumerate(p):
  result.append(('M' if j==0 else 'L')+xy(before[j]))
  if not np.allclose(before[j],after[j]):result.append('Q'+xy(c)+' '+xy(after[j]))
 return ''.join(result)+'Z'
def layer(path,f,s=None,w=1.5):return f'<path d="{path}" fill="{f}" fill-rule="evenodd"'+(f' stroke="{s}" stroke-width="{w}"' if s else '')+'/>'
def polygon_mask(ps,w,h):
 result=np.zeros((h,w),np.uint8)
 for p in ps:
  if len(p)<3:continue
  mat=np.zeros_like(result);cv.fillPoly(mat,[p.astype(np.int32)],255)
  result=cv.bitwise_xor(result,mat)
 return result
def from_mask(mask,minarea,epsilon,maxround):
 contours,hier=cv.findContours(mask,cv.RETR_TREE,cv.CHAIN_APPROX_SIMPLE)
 return ''.join(smoothed(p,epsilon,maxround) for p in contours if len(p)>=3 and area(p)>=minarea)
def shape(k,svg):
 root=E.fromstring(svg)
 w,h=map(int,root.attrib['viewBox'].split()[2:])
 pp=[poly(x.attrib['d']) for x in root.iter() if x.tag.endswith('}path')]
 main=max((p for p in pp[0] if len(p)>2),key=area)
 pp[0]=[p for p in pp[0] if len(p)>2 and (
    p is main or area(p)>area(main)*(.012 if k=='wechselkopfbohrer' else .032)
    or cv.pointPolygonTest(main,tuple(map(float,p[0])),False)>=0)]
 area0=sum(map(area,pp[0]))
 extent=[(p.min(axis=0),p.max(axis=0)) for p in pp[0]]
 lo=np.min([x[0] for x in extent],axis=0); dims=np.max([x[1] for x in extent],axis=0)-lo
 border=polygon_mask(pp[0],w,h)
 if k=='spannzange':
  # The photo shows a connected silver facet here, not a missing slice.
  pts=np.array([(36,63),(99,64),(98,82),(35,90),(27,81)])
  cv.fillPoly(border,[(lo+pts*dims/100).astype(np.int32)],255)
  outline=from_mask(border,13,1.9,4)
 else:
  outline=''.join(smoothed(p,max(.57,min(w,h)*.006),max(2,min(w,h)*.013)) for p in pp[0])
 colors=pal.copy()
 if k in dark:colors=['#79918b','#c5d3d0','#a4b7b3','#829a95','#455d57']
 if k=='wendeschneidplatte':colors=['#cbaa73','#efdcb8','#ded0a6','#9a7f51','#514b38']
 base=layer(outline,colors[0],ink,2.4)
 for j,ps in enumerate(pp[1:],1):
  mask=polygon_mask(ps,w,h)
  # Merge nearly touching reflections; do not expand beyond the exact silhouette.
  rad=1 if min(w,h)<200 else 2
  mask=cv.morphologyEx(mask,cv.MORPH_CLOSE,cv.getStructuringElement(cv.MORPH_ELLIPSE,(2*rad+1,2*rad+1)))
  mask=cv.bitwise_and(mask,cv.erode(border,np.ones((3,3),np.uint8)))
  if j>=2:
   for x1,y1,x2,y2 in quiet.get(k,[]):
    a=lo+np.array((x1,y1))*dims;b=lo+np.array((x2,y2))*dims
    mask[int(a[1]):int(b[1]),int(a[0]):int(b[0])]=0
  if j>=2:
   g=max(.9,min(w,h)*.012)
   mask=cv.GaussianBlur(mask,(0,0),g)
   mask=np.uint8(mask>112)*255
  cut=max(25,area0*[0,.004,.0048,.007,.0065][j])
  if k in ['schaftfraeser','kugelfraeser','schaftfraeser','lollipopfraeser','wechselkopfbohrer','hss-bohrer','vhm-bohrer','sonstiges','scheibenfraeser','schruppfraeser']: cut*=.67
  if k in ['bohrfutter','zubehoer','rundplattenfraeser','eckmesserkopf-90']:cut*=1.25
  d=from_mask(mask,cut,max(.95,min(w,h)*.0095),max(3,min(w,h)*.016))
  if d:
   base+=layer(d,colors[j],None,1.05)
 if k in D:
  base+=f'<defs><clipPath id="PHOTO_CLIP"><path d="{outline}" clip-rule="evenodd"/></clipPath></defs><g clip-path="url(#PHOTO_CLIP)"><g transform="translate({lo[0]:g} {lo[1]:g}) scale({dims[0]/100:g} {dims[1]/100:g})">'+D[k]+'</g></g>'
 # Fine light rims are visual only and stay on the observed outside edge.
 base+=layer(outline,'none',ink,2.2)

 return [w,h,base,0,0]
def card_render(ref,artdir,stem):
 headers=[(4,'Schaftfräser'),(1,'Planmesserkopf'),(7,'Lollipopfräser'),(15,'Wechselkopfbohrer'),(35,'Spannzange'),(38,'Bohrfutter'),(44,'Messschieber'),(49,'Sechskantschraube')] if stem=='probe' else [(i,Path(n).stem) for i,n in enumerate(files)]
 cols=2
 cw,ch=555,188
 out=Image.new('RGB',(cols*cw+32,math.ceil(len(headers)/cols)*ch+86),'#edf1f0')
 draw=ImageDraw.Draw(out)
 def font(n,b=False):return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans'+('-Bold' if b else '')+'.ttf',n)
 draw.rectangle((0,0,out.width,10),fill='#255f53')
 draw.text((20,23),'ROHLING  /  FOTO UND ZEICHNUNG',font=font(27,True),fill='#255f53')
 draw.text((22,59),'Links die gesammelte Vorlage. Rechts die neue Vektorzeichnung.',font=font(17),fill='#293638')
 for idx,(i,label) in enumerate(headers):
  x=idx%cols*cw+15;y=idx//cols*ch+86
  draw.rounded_rectangle((x+4,y+2,x+cw-5,y+ch-8),fill='white',radius=14)
  draw.text((x+16,y+11),label,font=font(18,True),fill='#293638')
  a=Image.open(BytesIO(orig.read(files[i]))).convert('RGB'); a.thumbnail((245,130))
  # Trim only white canvas around the photo, not part of the tool.
  g=a.convert('L').point(lambda v: 255 if v<220 else 0)
  box=g.getbbox()
  if box:
   l,t,r,b=box; a=a.crop((max(0,l-2),max(0,t-2),min(a.width,r+2),min(a.height,b+2)))
  a=ImageOps.contain(a,(245,119))
  out.paste(a,(x+8+(250-a.width)//2,y+41+(126-a.height)//2))
  draw.line((x+cw//2,y+49,x+cw//2,y+161),fill='#dce6e2',width=2)
  k=Path(svgfiles[i]).stem
  a=fitz.open(str(artdir/f'{k}.svg'));w,h=a[0].rect.width,a[0].rect.height
  scale=min(251/w,128/h)
  pix=a[0].get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=True)
  p=Image.frombytes('RGBA',(pix.width,pix.height),pix.samples)
  out.paste(p,(x+cw//2+8+(253-p.width)//2,y+41+(128-p.height)//2),p)
 return out
out=Path('/tmp/ref-out')
artdir=out/'svg'
artdir.mkdir(parents=True,exist_ok=True)
assert len(files)==len(svgfiles)==len(keys)==50
assert {Path(n).stem for n in svgfiles}==keys
for i,f in enumerate(svgfiles):
 key=Path(f).stem
 xml=trace.read(f)
 a=store[key] if key in keep else shape(key,xml)
 w,h,d,x,y=a
 store[key]=a
 (artdir/f'{key}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{x} {y} {w} {h}"><g stroke-linecap="round" stroke-linejoin="round">{d}</g></svg>'.replace('PHOTO_CLIP','photo-clip-'+key))
proto=encoded.replace(encoded.split('const data={',1)[1].split('\n};',1)[0], '\n'+',\n'.join(json.dumps(k,ensure_ascii=False)+':'+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in sorted(store.items())),1)
(out/'werkzeugkonturen.js').write_text(proto)
card_render(orig,artdir,'probe').save(out/'probe.png')
card_render(orig,artdir,'alle').save(out/'alle.png')
