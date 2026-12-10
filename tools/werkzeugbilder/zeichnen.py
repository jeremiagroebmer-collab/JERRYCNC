"""Original 2D illustrations. Cutting end on the left; no manufacturing dimensions."""
import json, math, sys
from pathlib import Path
from xml.etree import ElementTree as ET
here=Path(__file__).parent
ink='#293638'
dark='#304643'
deep='#485d5a'
body='#6a7e7b'
mid='#a5b8b4'
rim='#879d98'
metal='#cbd9d6'
light='#e1e9e7'
hi='#f3f6f5'
gold='#c7a86f'
arts={}
def path(d,f=metal,s=ink,w=2.65):
 return f'<path d="{d}" fill="{f}" stroke="{s}" stroke-width="{w}"/>'
def line(d,s=rim,w=1.65): return path(d,'none',s,w)
def el(x,y,rx,ry,f=metal,s=ink,w=2.4):
 return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{f}" stroke="{s}" stroke-width="{w}"/>'
def ring(x,y,r,f=metal): return el(x,y,r,r,f)
def rr(x,y,w,h,r=4,f=metal,s=ink,sw=2.5):
 return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{f}" stroke="{s}" stroke-width="{sw}"/>'
def dot(x,y,r=3):
 return ring(x,y,r,dark)
def add(k,w,h,*elements,ey=0,ex=0):
 art=''.join(elements)
 assert art and k not in arts
 arts[k]=[w,h,art,ex,ey]
def face(x,y,rx,ry): return el(x,y,rx,ry,mid)+el(x,y,max(2,rx*.57),ry*.63,dark)+line(f'M{x} {y-ry*.44:g}q{-rx*.4:g} {ry*.23:g} {-rx*.25:g} {ry*.75:g}',rim,1.3)
def cyl(x1,x2,y,h,f=metal,curve=8,edge=True):
 a=y-h;b=y+h;r=curve
 p=path(f'M{x1} {a}H{x2}c{r} 0 {r} {2*h} 0 {2*h}H{x1}Z',f)
 p+=path(f'M{x1+2} {y+int(h*.50)}H{x2+r*.45:g}q-1 {int(h*.4)} {-r*.5:g} {int(h*.43)}H{x1+2}Z',rim,'none')
 p+=line(f'M{x1+3} {a+max(2,h//6)}H{x2-1}',hi,1.8)
 if edge:p+=el(x1,y,max(2,r*.46),h,mid)
 return p
def screw(x,y,r=4):
 return ring(x,y,r,dark)+line(f'M{x-r*.45:g} {y+1}l{r*.85:g} -2',metal,1.45)
def spiral(x0,x1,y,rad,n,f=dark):
 out=''
 step=(x1-x0)//n
 for j in range(n):
  x=x0+j*step;e=min(x1+11,x+step+16)
  a=y-rad+1;b=y+rad-1
  t=e-x
  out+=path(f'M{x} {a}C{x+int(t*.32)} {a} {x+int(t*.59)} {y-5} {e-11} {b-1}Q{e-18} {b+1} {e-26} {b-1}C{x+int(t*.4)} {y+5} {x+int(t*.24)} {y-4} {x} {y-int(rad*.4)}Z',f,ink,1.3)
  out+=line(f'M{x+5} {a+2}Q{x+int(t*.5)} {y-5} {e-14} {b-3}',mid,1.4)
 return out
def mill(k,y,a,b,neck,end,n=4,typ='flat'):
 top=y-a;bot=y+a
 if typ=='ball':
  nose=f'M{end} {top}C8 {top} 8 {bot} {end} {bot}';fl=27
 elif typ=='lolli':
  add(k,424,132,path('M53 82V50h48q22 0 30-10h269c15 0 15 52 0 52H131q-12-10-30-10Z',metal),path('M87 73h48l12 9h259l-5 7H131l-21-7H87Z',rim,'none'),line('M149 49h253',hi,2),ring(48,66,34,body),path('M16 62c14-23 51-25 64 1-24-11-40-7-63 7Z',dark,ink,1.8),path('M18 77q26-10 61 12Q58 115 24 90Z',deep,ink,1.8),line('M29 45q23-13 42 3',metal,2))
  return
 elif typ=='radius':
  nose=f'M{end+14} {top}Q{end} {top} {end} {top+15}V{bot-15}Q{end} {bot} {end+14} {bot}';fl=end+12
 else:
  nose=f'M{end+6} {top}L{end} {top+6}V{bot-6}l6 6';fl=end
 p=path(f'{nose}H{neck}L{neck+86} {y+b}h151c12 0 12 -{2*b} 0 -{2*b}H{neck+86}L{neck} {top}Z',metal)
 p+=path(f'M{neck+9} {bot-9}L{neck+89} {y+b-9}H{neck+241}l-4 6H{neck+85}L{neck} {bot-2}Z',rim,'none')
 p+=line(f'M{neck+9} {top+4}L{neck+87} {y-b+5}H{neck+236} M{neck+111} {y-b+1}q7 {b} 0 {2*b-2}',hi,2)
 p+=spiral(fl,neck-9,y,a,n)
 if typ=='rough':
  for j in range(10):
   v=fl+8+j*11
   p+=line(f'M{v} {top-1}l3 5m-4 {2*a-10}l4 4',ink,2.2)
 add(k,424,2*y,p)
mill('schaftfraeser',58,21,32,175,15)
mill('schruppfraeser',58,25,26,174,14,4,'rough')
mill('kugelfraeser',58,23,34,176,35,3,'ball')
mill('lollipopfraeser',66,24,26,175,14,4,'lolli')
mill('radiusfraeser',58,27,30,172,13,3,'radius')
def head(k,y,r,style):
 h=y+r;t=y-r
 p=path(f'M58 {t+1}H173l24 9q20 16 21 {y-t-8}v18q-4 31-22 50l-25 12H54C20 {h} 19 {t} 58 {t+1}Z',metal)
 p+=path(f'M107 {h-24}H193l-13 17H78Z',rim,'none')+line(f'M175 {t+5}Q214 {y} 178 {h-5}',rim,2.2)
 if style in ('45','high','round'):
  p+=path(f'M{197 if style=="high" else 190} {y-17}q12-1 27-9l1 31q-15 1-27 4Z',body,ink,1.9)
  p+=line(f'M196 {y-16}l17-5',hi,1.4)
 p+=face(54,y,39,r-1)
 if style=='90':
  data=[(91,t+12),(108,y-17),(111,y+22),(91,h-17)]
  for x,a in data:
   p+=path(f'M{x} {a-9}l42 9 10 12-27 4-28-13Z',deep)+path(f'M{x-5} {a-9}l22 4-1 16-23-4Z',gold)+screw(x+4,a,3)
 elif style=='45':
  for x,a,sg in [(91,t+11,1),(111,y,1),(91,h-11,-1)]:
   p+=path(f'M{x} {a-12*sg}l51 {11*sg} 12 {19*sg}-45 3Z',deep)+path(f'M{x-13} {a-2*sg}l23 {-11*sg} 12 {17*sg}-22 {12*sg}Z',gold)+screw(x+3,a,3)
 elif style=='high':
  for x,a in [(53,t+12),(89,y-19),(90,y+24),(59,h-10)]:
   p+=path(f'M{x-11} {a-7}l25-5 20 9-5 12-31 4Z',deep)+path(f'M{x-7} {a-4}h22l1 10-22 3Z',gold,ink,1.9)+screw(x+4,a+1,3)
 else:
  for x,a in [(63,t+10),(100,y-21),(102,y+19),(69,h-10)]:
   p+=el(x+15,a+3,28,14,deep)+ring(x,a,12,gold)+screw(x,a,4)
 add(k,238,2*y,p)
head('eckmesserkopf-90',95,77,'90')
head('planmesserkopf',96,70,'45')
head('hochvorschubfraeser',95,72,'high')
head('rundplattenfraeser',96,71,'round')
def wheel(cx,cy,rx,ry,n,d,f=deep,skew=0):
 pts=[]
 for j in range(n*4):
  a=j*2*math.pi/(n*4);m=[.82,1,1,.83][j%4]
  pts.append((round(cx+rx*math.cos(a)*m),round(cy+ry*math.sin(a)*m)))
 xy=lambda shift:'L'.join(f'{x+shift} {y}' for x,y in pts)
 p=path('M'+xy(d)+'Z',body)+path('M'+xy(0)+'Z',f)
 for j in range(1,len(pts),4):
  x,y=pts[j];p+=line(f'M{x} {y}l{d} 0',rim,1.28)
 return p
p=wheel(86,94,58,80,24,25,body)+el(84,94,41,62,metal)+face(82,94,20,36)+line('M73 63v13h10v-16',ink,1.6)+line('M64 46Q37 90 60 136',hi,2)
add('scheibenfraeser',195,190,p)
p=wheel(91,94,64,78,11,45,body)+el(90,94,45,61,metal)+face(89,94,26,39)+path('M77 62v14h17V62',dark,ink,2)
for a in [0,1.07,2.14,3.21,4.28,5.35]:
 y=int(94+63*math.sin(a));x=int(90+48*math.cos(a))
 p+=line(f'M{x} {y}q11 11 31 4',ink,2.15)
add('sonderwerkzeug',220,188,p)
def disktool(k,typ):
 p=cyl(162,404,76,23,metal)+cyl(73,163,76,12,body)
 if typ=='side': p+=wheel(44,76,17,50,12,24,body)+face(44,76,9,39)
 if typ=='slot': p+=wheel(44,76,22,43,7,32,body)+face(44,76,11,32)+line('M150 66l8 6m142-15h36l9 17-11 13h-34Z',ink,2)
 if typ=='bevel': p+=path('M33 76l18-31 14 12 16 8v22l-16 8-14 12-18-31Z',metal)+path('M33 76h48v11l-16 8-14 12Z',deep)+line('M51 46l9 30-9 29',ink,2)
 add(k,424,152,p)
disktool('scheibennutfraeser','side');disktool('t-nutenfraeser','slot');disktool('doppelfasenfraeser','bevel')
def drill(k,r,n,typ):
 y=59; a=y-r;b=y+r;start={'wk':91,'vhm':23,'hss':17,'wp':26}[typ];end={'wk':342,'vhm':334,'hss':257,'wp':336}[typ]
 point=f'M{start} {y}l20 -{r}' if typ in ('hss','vhm') else f'M{start} {a+4}l16 -4'
 p=path(f'{point}H{end}l14 -7h50q12 0 12 13v{2*r-12}q0 13-12 13h-50l-14-7H{start+20}L{start} {y if typ in ("hss","vhm") else b-4}Z',metal)
 p+=path(f'M{end+8} {b-6}H{end+73}l-5 10h-62Z',rim,'none')+line(f'M{end+13} {a-1}h49',hi,2)
 if typ in ('hss','vhm'):
  p+=spiral(start+15,end-12,y,r,n)+line(f'M{start+1} {y}l25 -3',ink,2)
 elif typ=='wk':
  p+=spiral(start+10,end-8,y,r,n)
  p+=path(f'M12 {y}l15 -{r+2} 42 8 9 -5v{2*r-2}l-9-5-42 8Z',gold)+path(f'M12 {y}h66v{r-1}l-9-5-42 8Z',deep)+line(f'M32 {a+5}l12 12 23 5',hi,1.8)+line(f'M94 {a+6}h18m-18 {2*r-13}h18',ink,2)
 else:
  p+=path(f'M{start+20} {a+4}q59 -19 152 6t{end-start-187} 6l12 13q-79 9-158 -4t-140 2Z',deep,ink,2)
  p+=path(f'M{start+14} {y-2}c89 17 197 29 265 6l8 11q-33 10-84 11q-100-8-189-13Z',body,ink,2)
  p+=path(f'M{start+4} {y-3}h23l4 16-18 9-11-7Z',gold)+screw(start+17,y+8,4)+path(f'M{start+35} {a}l17 1 5 14-22 1Z',gold)+screw(start+44,a+6,3)
 add(k,430,118,p)
drill('hss-bohrer',19,3,'hss');drill('vhm-bohrer',24,3,'vhm');drill('wechselkopfbohrer',28,3,'wk');drill('wendeplattenbohrer',29,2,'wp')
p=cyl(80,401,57,23)+path('M17 57l21-24h52v48H38Z',body)+path('M17 57l46-8 23 15-3 15H39Z',deep)+line('M40 38q28 4 41 22',hi,2)+line('M86 46h31',rim)
add('nc-anbohrer',424,114,p)
p=path('M15 56l10-11h19l44-23h231l48 23h21l19 11-19 10h-21l-48 24H88L44 67H25Z',metal)+path('M15 56h30l49 13h225l52-13h34l-16 9h-22l-48 23H88L43 65H25Z',deep,'none')+line('M51 47l43-19h220l41 19',hi,2)+line('M22 57l40 1 27 16m254-29l22 12h34',ink,2)
add('zentrierbohrer',424,114,p)
p=cyl(113,402,76,25)+path('M15 76l68-48 34 19v58l-35 22Z',body)+path('M15 76q32-8 59 8l33 28-25 15Z',deep)+path('M15 76l68-48 15 17-26 20Z',metal)+line('M76 84l11 25m212-42h76l20 9-20 8h-76Z',ink,2)
add('senker',424,152,p)
p=cyl(276,405,55,17)+cyl(67,277,55,13,body)+path('M15 46l12-12h63v42H27L15 64Z',metal)
for y in [40,48,55,63,70]:
 p+=path(f'M24 {y}h62v4H21Z',dark,ink,1.1)
p+=line('M93 48h170m34 0h105',hi,2)
add('reibahle',424,110,p)
def thread(k,typ):
 y=61;r=25
 end={'tap':171,'form':158,'mill':245}[typ]
 p=cyl(end-3,400,y,20 if typ!='mill' else 24,metal)
 top=' '.join(f'l5 -6 6 6' for _ in range((end-44)//11))
 px=38+11*((end-44)//11)
 bot=' '.join(f'l-6 6-5 -6' for _ in range((end-44)//11))
 p+=path(f'M15 61l23-18 {top}l{end-px} 3v30l{px-end} 3{bot}Z',metal if typ=='form' else gold)
 for x in range(48,end-9,11): p+=line(f'M{x} 41l-6 37',deep,1.30)
 if typ=='tap':
  p+=spiral(28,281,61,18,3)+line('M330 47h69m-69 27h69',deep,2)
 elif typ=='mill':
  p+=path('M31 53q69 10 181 1l36 10q-90 11-210-2Z',deep,ink,2)
  p+=line('M52 56q88 11 156 2',hi,1.25)
 else:
  p+=path('M30 56h129v11H29Z',mid,ink,1.4)+line('M303 46l8 5h90m-98 24h94',deep,1.8)
 add(k,424,122,p)
thread('gewindebohrer','tap');thread('gewindeformer','form');thread('gewindefraeser','mill')
def turn(k,typ):
 y=71
 if typ=='boring':
  p=cyl(116,401,y,23)+cyl(40,117,y,18,body)
  p+=path('M16 79l12-24h25l16 12-14 17H30l-14 8Z',deep)+path('M15 78l13-16 18 2-3 15-15 9Z',gold)+screw(30,75,3)
 elif typ=='blade':
  p=path('M17 49h13l15-14h358v43h-10l-18 17H17Z',metal)
  p+=path('M17 79h84l8 6h270l-5 8H17Z',body,'none')
  p+=path('M16 45h56l-4 14H16Z',gold)+path('M75 48h11l6-3h26v8H93l-7 4H75Z',hi,ink,1.35)
  p+=path('M306 75h17l8-5h32v10h-32l-7 3h-18Z',hi,ink,1.35)
 elif typ=='groove':
  p=path('M18 90l22-15 30-42h319l24 33-27 31H18Z',metal)
  p+=path('M19 90h54l18-20h319l-24 26H19Z',body)
  p+=path('M54 76l17-38h26l14 37Z',mid)+screw(81,59,9)+path('M16 82h34l-4 12H16Z',gold)
 elif typ=='holder':
  p=path('M18 65l26-24h353l15 11v43H40l-22-9Z',metal)+path('M18 84l22 10h372V78H61l-12-9Z',body)
  p+=path('M18 65l26-12 15 21-18 16-23-4Z',dark)+path('M17 70l14-10 15 12-13 13-16-3Z',gold)+screw(31,73,3)
 else:
  p=path('M15 67l19-13h61l17-11h297v54H88L31 87Z',body)+path('M66 74l31 14h311v9H88L31 87Z',deep)
  p+=path('M15 67l14-14h31l13 8-11 13-35 7Z',gold)+line('M115 48h289',mid,2)
 p+=line('M139 50h222',hi,1.65) if typ=='holder' else ''
 add(k,424,128,p)
turn('drehmeissel','basic');turn('platten-drehhalter','holder');turn('bohrstange','boring');turn('stechdrehhalter','groove');turn('abstechschwert','blade')
p=path('M102 19q5-4 10 0l82 77q5 5 0 11l-80 80q-6 7-13 0L18 109q-6-5 0-11Z',gold)
p+=path('M18 109l83 78q7 7 13 0l80-80v18l-80 72q-6 8-13 0l-83-72Z','#9b804e')
p+=path('M107 38l66 64-66 63-68-63Z','#ead8ad',ink,2.1)+el(107,104,34,32,gold,ink,1.8)+el(107,107,21,20,dark)+line('M96 113q13 13 25 0',hi,1.8)
add('wendeschneidplatte',216,214,p)
p=cyl(91,401,68,25,metal)+cyl(25,92,68,9,body)+ring(26,68,11,'#aa5856')+cyl(372,401,68,13,deep)+cyl(252,365,68,44,metal,15)+cyl(225,252,68,44,body,8)+cyl(319,368,68,44,mid,17)
p+=rr(265,45,43,46,5,dark)+rr(270,51,33,12,2,light)+rr(270,70,14,12,2,body)+rr(289,70,14,12,2,mid)+line('M328 35q17 32 0 67',hi,2)
add('spindeltaster',430,136,p)
p=cyl(300,393,71,29,mid)+cyl(206,307,71,53,metal,16)+cyl(43,212,71,15,mid)+path('M15 72l18-20h43l13 18-21 14H39l-15 9Z',body)
p+=path('M15 77l21-10 10 13-22 13H15Z',gold)+screw(32,79,3)+el(266,45,31,23,gold)+el(266,45,11,8,dark)
for x,y in [(247,40),(253,54),(274,33),(287,44),(278,55)]:p+=dot(x,y,1.6)
p+=screw(286,102,7)+screw(360,88,7)+line('M223 31q-9 13-7 31m94 0h80',hi,2)
add('fein-ausdrehkopf',424,142,p)
# Angle head. The drive taper is at the rear; its tool points left.
p=path('M272 78l109 22c11 3 12 33 0 37l-109 23Z',metal)+path('M290 128l95-4-7 10-88 20Z',rim,'none')
p+=cyl(247,286,119,51,mid)+cyl(236,250,119,45,deep)+path('M121 39h93l30 29v103l-37 29h-86l-24-36V63Z',body)
p+=path('M123 42h56l22 31v90l-18 34h-62l-24-34V63Z',mid)+path('M196 78l45-9v98l-44 17Z',deep)+rr(111,82,61,73,10,deep)+cyl(76,124,132,22,metal)+cyl(21,79,132,7,gold)+face(77,132,9,21)
p+=screw(152,64,7)+screw(151,173,7)+screw(216,91,5)+screw(216,153,5)+line('M127 49h43l19 28',hi,2)
add('sonderaufnahme',424,219,p)
# Shared machine-side taper and flange, purpose-specific nose and fasteners.
def mount():
 p=path('M224 48l174 32c14 3 14 53 0 57l-174 33Z',light)
 p+=path('M236 132l171-11q-3 12-10 13l-164 31Z',rim,'none')+line('M239 86l163 14',hi,5)+line('M398 83q9 25 0 52',rim,1.35)
 p+=cyl(200,218,108,76,mid,21)+cyl(187,207,108,70,deep,21)+cyl(179,193,108,77,metal,25)
 p+=path('M216 94h-30q-13 0-13 14t13 14h30q1-14 0-28Z',dark,ink,1.85)
 return p
p=mount()+path('M29 86l149-18c29 0 29 80 0 80L29 130Z',light)
p+=path('M33 115l158 8q-5 21-14 22L33 128Z',rim,'none')+line('M35 90l146-16',hi,2)+face(29,108,10,22)
p+=screw(169,137,4)
add('schrumpffutter',424,216,p)
p=mount()+cyl(86,180,108,54,mid,20)+cyl(25,88,108,33,metal,12)+face(25,108,11,33)
for x in [44,54,64,74]:p+=line(f'M{x} 77q7 32 0 62',rim,1.6)
p+=screw(156,139,8)+line('M103 65q28-6 58 0',hi,2)
add('hydrodehnspannfutter',424,216,p)
p=mount()+cyl(77,177,108,41,deep,17)+cyl(23,78,108,24,metal)+cyl(21,32,108,33,body)+face(21,108,8,33)
p+=path('M58 84h31v13H58Z M58 123h30v10H58Z',body)+line('M34 99h37m-37 16h37',hi,2)+screw(153,137,5)
add('fraesdorn-fuer-messerkopf',424,216,p)
p=mount()+path('M27 89l41-15h104c26 0 26 68 0 68H68l-41-15Z',body)
p+=path('M28 115l48 7h111q-2 17-11 18H69l-41-13Z',deep,'none')+face(28,108,8,19)+screw(117,105,14)+screw(151,106,7)+line('M67 80h97',mid,1.8)
add('weldon-aufnahme',424,216,p)
p=path('M65 19h42l157 24c20 6 20 85 0 91L107 158H65Z',mid)
p+=path('M72 58l41-15 159 14 4 9-158-9-42 17Z',deep)+path('M77 106l42-4 157-8v10l-156 15-45 3Z',deep)+path('M76 134l42-5 153-17-2 10-155 22-38-2Z',body)
p+=face(66,88,42,69)
for a in [0,.82,1.66,2.50,3.35,4.19,5.02,5.81]:
 x=66+24*math.cos(a);y=88+43*math.sin(a);xx=66+40*math.cos(a);yy=88+66*math.sin(a)
 p+=line(f'M{x:.1f} {y:.1f}L{xx:.1f} {yy:.1f}',deep,3.6)
p+=line('M117 30l143 22M120 85h151',hi,2.1)
add('spannzange',295,176,p)
p=cyl(246,315,95,60,body,20)+cyl(210,257,95,60,mid,16)+cyl(113,211,95,56,deep,19)+cyl(53,115,95,49,body,15)+face(51,95,36,49)
for y in [57,70,84,98,112,127]:
 p+=line(f'M137 {y}l61 20m64-20l50 18',rim,1.6)
p+=path('M40 95l10-17 13 13-8 15H43Z',metal)+line('M47 98l8-7',hi,2)+screw(130,61,6)+screw(287,51,5)+line('M225 45q30 42 0 100',hi,2.2)
add('bohrfutter',352,190,p)
p=cyl(307,385,75,49,body,12)+cyl(35,320,75,50,metal,13)+face(34,75,17,50)+line('M53 51h259M51 75h238M52 99h260',rim,1.7)
p+=line('M52 77h198',deep,2.1)+screw(254,77,5)+screw(284,41,4)+screw(286,111,4)
add('reduzierhuelse',411,150,p)
p=path('M21 39h255l123 13c14 1 14 26 0 27L276 92H21Z',metal)
p+=path('M22 73h250l136-7-10 11-126 13H22Z',rim,'none')+face(22,65,10,26)+line('M31 49h247l118 10',hi,2.4)+line('M277 40q10 25 0 51',ink,1.75)
add('verlaengerung',424,132,p)
def bolt(k,typ):
 if typ=='stud':
  p=cyl(251,383,80,40,body,17)+cyl(224,267,80,48,mid,11)+cyl(181,224,80,36,metal)+cyl(31,181,80,32,deep)
  p+=face(30,80,16,32)+line('M268 66h115',hi,2)
 else:
  p=path('M202 33h78l37-14h49l25 23v76l-25 23h-49l-37-15h-78Z',body)
  p+=path('M282 34l36-15 27 25v74l-27 23-38-15Z',mid)+path('M345 44l21-25 25 23v76l-25 23-21-23Z',deep)
  p+=cyl(33,255,80,31,deep,9)+el(32,80,10,31,mid)+el(32,80,5,24,body,ink,1.25)+line('M287 44l31-13 19 16',hi,1.8)
 for x in range(46,171 if typ=='stud' else 246,14):
  p+=path(f'M{x} 50l6-1q18 33 0 61l-6-1q15-29 0-59Z',mid,ink,1.6)
 add(k,416,160,p)
bolt('zubehoer','stud');bolt('sonstiges','hex')
p=path('M51 34h13v91l-13 21H40V96H26v50H15V43h13v28h12V43Z',metal)+rr(26,73,383,29,5,body)+rr(66,64,84,47,7,deep)+rr(80,73,48,22,3,light)
p+=line('M89 89l8-9 8 9 8-9',body,2)+ring(135,89,4,mid)+line('M157 92h244',hi,1.65)
for x in range(158,397,10):p+=line(f'M{x} 77v{9 if x%20==18 else 5}',hi,1.4)
add('messschieber',424,174,p)
p=path('M59 41H21v77q0 36 34 36h92q24 0 24-23V43h-35v77H55q-8 0-8-10V75h12Z',deep)
p+=path('M23 119q5 17 26 19h97l14-9-9 18H53q-24 0-30-28Z',body,'none')
p+=cyl(172,389,62,18,mid,10)+cyl(237,347,62,24,metal,9)+cyl(278,317,62,24,body)+rr(120,39,80,46,9,deep)+rr(54,52,61,20,3,metal)+rr(114,45,65,22,4,light)
p+=line('M126 59h34M328 51v22m9-22v22',ink,1.5)
add('buegelmessschraube',424,168,p)
p=rr(81,12,18,31,4,body)+rr(80,168,20,48,4,metal)+rr(86,209,8,21,4,deep)+ring(90,107,70,deep)+ring(90,107,60,light)+ring(90,107,53,hi)+ring(104,82,11,metal)
for j in range(40):
 a=j*2*math.pi/40;v=43 if j%5==0 else 47
 p+=line(f'M{90+v*math.sin(a):.1f} {107-v*math.cos(a):.1f}L{90+50*math.sin(a):.1f} {107-50*math.cos(a):.1f}',ink,1.6 if j%5==0 else .9)
p+=line('M73 122l49-41m-18 1l4 4',ink,2.6)+dot(90,107,4)
add('messuhr',180,238,p)
p=cyl(71,347,63,18,deep)+cyl(331,391,63,22,mid)+cyl(311,331,63,22,'#aa5856')+cyl(22,66,63,24,metal)+cyl(60,79,63,17,body)+face(22,63,9,24)
p+=rr(97,54,186,15,4,metal)+line('M112 61h156',body,1.6)+line('M355 43v40m13-40v40m12-40v40',rim,1.6)
add('lehre-pruefmittel',424,126,p)
p=path('M55 29c-19-3-33 9-38 25l26 2 4 15-9 13-25-3c7 17 25 27 46 20l22-16 266 2q12 19 37 15c22-5 31-23 27-40-4-19-19-29-39-26q-18 4-25 21L83 57Z',metal)
p+=path('M71 75h263l12 9-265-2-24 17-14 2Z',rim,'none')+line('M90 64h235',hi,2.4)
p+=el(381,69,18,18,deep)+path('M381 57l11 6v12l-11 7-11-7V63Z',hi,ink,1.7)+line('M25 51q9-18 29-16m311 16q15-14 28-2',hi,2)
add('handwerkzeug',424,132,p)
# Keep the owner-approved ER artwork intact.
def embedded():
 src=(here/'er-futter.svg').read_text()
 inside=src[src.index('<g '):src.rindex('</svg>')].strip()
 add('spannzangenfutter-er-futter',424,202,inside)
embedded()
assert len(arts)==50, len(arts)
out=Path(sys.argv[1]) if len(sys.argv)>1 else here
for key,(w,h,art,ex,ey) in arts.items():
 svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{ex} {ey} {w} {h}"><g stroke-linecap="round" stroke-linejoin="round">{art}</g></svg>'
 ET.fromstring(svg)
 if '--svg' in sys.argv:
  (out/'svg').mkdir(exist_ok=True)
  (out/'svg'/f'{key}.svg').write_text(svg)
source='/* Rohling: originale Werkzeug-Illustrationen, Stil B. Quelle: tools/werkzeugbilder/zeichnen.py. Keine Maßskizzen. */\n(function(root){\'use strict\';\nconst data={\n'+',\n'.join(json.dumps(k,ensure_ascii=False)+':'+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in sorted(arts.items()))+'\n};\nif(typeof module!==\'undefined\'&&module.exports)module.exports=data;else root.CncToolContours=data;\n})(typeof window!==\'undefined\'?window:globalThis);\n'
(out/'werkzeugkonturen.js').write_text(source)
