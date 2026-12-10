"""Hand-placed flat surfaces for each collected tool photo.
Each drawing is individually keyed; no pixel interiors or specular texture are shipped.
The photo silhouette supplies proportions; all interior surfaces below are editable paths.
"""
import json,re,sys,math
from pathlib import Path
src=Path(sys.argv[1])
out=Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
original=src.read_text()
known=json.loads('{'+original.split('const data={',1)[1].split('\n};',1)[0]+'}')
INK='#293638'
DARK='#354a47'
D='#506763'
M='#728984'
G='#a5b8b4'
S='#c3d2ce'
L='#e0e9e6'
H='#f1f6f4'
R='#879d98'
AU='#c9a771'
SPEC={}
def p(d,f=L,s='none',w=.76):
 return f'<path d="{d}" fill="{f}" stroke="{s}" stroke-width="{w}"/>'
def l(d,s=INK,w=.84):
 return p(d,'none',s,w)
def e(x,y,a,b,f,s=INK,w=.88):
 return f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="{f}" stroke="{s}" stroke-width="{w}"/>'
def screw(x,y,a=2,b=2.8):
 return e(x,y,a,b,DARK)+l(f'M{x-a*.45:g} {y+b*.15:g}l{a*.9:g} {-b*.3:g}',G,.72)
def add(k,f,*items): SPEC[k]=(f,''.join(items))
def mill(kind,band,flutes,face,rail):
 overlays=''
 for a,b,c,d in flutes:
  overlays+=p(f'M{a} {b}C{a+5} {b} {c-6} {d-19} {c} {d}Q{c-5} {d+1} {c-11} {d-11}Q{a+4} {b+12} {a} {b+13}Z',DARK)
  overlays+=l(f'M{a+.8} {b+3}Q{(a+c)/2} {b+7} {c-2} {d-5}',G,.66)
 add(kind,M,p(band,D),p(face,S),p(rail,H),overlays)
mill('schaftfraeser','M0 47H32L63 19H68V80H61L33 65H0Z',[(0,27,13,71),(7,25,20,71),(15,26,27,72),(23,27,35,73)],'M66 0H100V100H66Z','M67 14H100V26H67Z M68 76H100V84H68Z')
mill('kugelfraeser','M0 49 32 44 61 19H66V82L33 68 0 73Z',[(0,31,11,72),(5,26,17,75),(12,26,24,76),(20,28,35,77)],'M66 0H100V100H66Z','M67 12H100V25H67Z M67 73H100V85H67Z')
mill('radiusfraeser','M0 46H30L59 19H63V82L32 62H0Z',[(.5,23,11,69),(5,22,17,71),(12,24,24,71),(19,23,33,73)],'M63 0H100V100H63Z','M64 13H100V27H64Z M64 75H100V89H64Z')
add('lollipopfraeser',M,p('M37 0H100V100H37Z',S),p('M37 27H100V39H37Z',H),p('M25 51H100V61H25Z',D),p('M37 70H100V80H37Z',R),p('M2 32C10 10 21 29 26 58Q18 40 1 43Z',DARK),p('M1 56Q13 35 27 68L24 75Q15 61 2 69Z',DARK),p('M4 75Q18 67 22 82 18 97 8 92Z',D),l('M37 14v72'))
rough=''
for x in (0,7,14,21,28):
 rough+=p(f'M{x} 10q8 8 14 74l-3 3q-5-49-12-58Z',DARK)+l(f'M{x+1} 12q6 9 10 62',S,.76)
for x in range(1,34,4):
 rough+=l(f'M{x} 17l1 7m-1 48 1 7',G,.7)
add('schruppfraeser',M,p('M56 0H100V100H55Z',S),p('M56 15H100V31H56Z',H),p('M35 64H100V82H34Z',R),p('M55 8h1.7v83H55Z','#79a98b'),p('M78 15q8 0 8 37t-8 36Z',D,INK,.65),rough)
xtra=''
for x in range(4,58,4):
 xtra+=l(f'M{x} 8l-1 20m1 42-1 22','#826a47',.82)
add('gewindefraeser',AU,p('M62 7 72 0 90 2 100 48 90 91 73 97 62 81Z',D,INK),p('M66 24h28l4 14H64Z',M),p('M2 39Q32 37 61 65L56 80Q34 61 4 57Z','#977d54'),l('M4 42Q37 44 57 66',H,.7),xtra)
# Each head follows a different photo. The cutter faces and insert placements are not interchangeable.
add('eckmesserkopf-90',S,p('M74 6q14 1 25 15l2 55-15 17-11-8q17-29-1-79Z',M,INK),p('M19 11 46 3q20 13 32 39l7 16-9 10Q50 34 29 22Z',D,INK),p('M22 30q-13-3-15 20t9 23q8-11 9-27Z',M,INK),e(14,52,4.7,17,DARK),p('M32 43q22-4 39 20l5 8-7 10Q52 64 28 62Z',D,INK),p('M26 70q22-7 36 13l9 15H41Z',R,INK),l('M46 9q27 15 34 40M30 43q18 1 31 16M35 74q12 2 24 11',H,1.05),''.join(p(f'M{x-5} {y-2}l11 1 6 6-14 3Z',AU,INK)+screw(x+1,y+2,1.45,1.5) for x,y in [(15,10),(47,7),(45,33),(59,45),(73,60),(30,81),(50,88),(63,92)]))
add('planmesserkopf',S,p('M70 18q13-9 22-4 8 7 8 24l-10 4v15l10 4q-5 30-24 34-15-2-26 4l10-25Z',G,INK),p('M57 18q10 31 0 64l-12 11 15-2q14-32 10-66Z',L),p('M13 21q21 0 35 10l12 15q-16 3-29-4L7 48Z',D,INK),p('M7 39h15l4 20-8 2-11-9Z',M,INK),p('M20 70q8-2 28 10l11 10-14 8-22-9Z',D,INK),l('M31 29q18 1 29 12m-25 34q12 2 20 9',H,1.05),p('M16 7l12-3 11 10-9 12-15-6Z',G,INK),screw(24,14,2.4,2.7),p('M12 69l18-1 10 13-13 12-17-10Z',M,INK),screw(26,79,2.65,3))
add('hochvorschubfraeser',S,p('M77 10q9 7 11 22l1 6 11 1v18l-11 4q0 17-10 28L66 91q12-19 12-44T67 11Z',G,INK),p('M51 12q9 14 8 45T49 95l10-4q14-26 13-47T61 12Z',H),p('M18 29q8-10 9 9l-3 20q-6 10-12-1l1-17Z',M,INK),e(19,46,3.8,12,DARK),''.join(p(f'M{x-3} {y-4}q10-2 15 4l3 5-6 5-14-2Z',M,INK)+p(f'M{x-4} {y-3}h8l2 6-9 2Z',DARK,INK)+screw(x,y,1.35,1.55) for x,y in [(24,11),(34,31),(28,69),(18,87)]))
add('rundplattenfraeser',S,p('M70 16q17-7 26 4l4 21-12 5v10l10 5q0 23-19 32l-21 1 11-27Z',G,INK),p('M27 25q20-6 46 23l-5 11Q44 40 17 45Z',D,INK),p('M12 45 26 41l11 13-6 10-18 2Z',DARK,INK),p('M28 66q21 3 35 20l-7 8-18-8-27 4Z',M,INK),l('M31 25q21-2 33 11M63 24q14 25 9 51',H,1.1),''.join(e(x,y,9,10,G,INK)+screw(x,y,2.6,3) for x,y in [(25,13),(22,83),(40,84)]))
# Round toothed cutters follow the exact photo rim, not a generic tooth wheel.
add('scheibenfraeser',D,p('M36 8q28-6 45 18t8 51Q76 98 50 96 10 93 9 55T36 8Z',M,INK),e(46,52,23,28,G),e(46,51,15,20,DARK),e(48,50,12,17,L),p('M34 52h6v9h-5Z',DARK,INK),l('M28 23q22-11 42 13m-45 3q-8 28 8 43',S,.95))
add('sonderwerkzeug',S,p('M60 14q21 1 37 22l-5 14 8 12-9 16-12 13-16-3-6 10-27 1 12-20Z',M,INK),p('M45 25Q32 17 21 34t-4 38q12 14 26 3 15-19 15-36-3-10-13-14Z',DARK,INK),p('M31 72q-10-12-5-28 4-15 16-17l6 1Q35 36 31 52t3 19Z',D,INK),p('M57 27q15 4 23-2l10 8q-8 11-28 6ZM68 48q15 4 23-4l8 13q-19 15-31 6ZM59 71q18 4 27-9l7 9q-12 19-32 16Z',D,INK),l('M48 13q12 10 9 17M70 19l11 7m-7 48 12-6',H,1.1))
add('scheibennutfraeser',S,p('M0 0H7V100H0Z',G),p('M0 8h7v8H0ZM0 25h7v8H0ZM0 48h7v10H0ZM0 71h7v10H0ZM0 90h7v8H0Z',D),p('M7 35H20V62H7Z',M),l('M7 16v68m9-32v20m5-26h78m-78 13h78m-60 12h20l6-4h10l7 4h16',INK,.74),l('M23 39H99',H,.76))
add('t-nutenfraeser',S,p('M2 3h10v94H2Z',M),p('M1 15h12v18l-8 8-5-2ZM1 64h12v19L5 95l-4-7Z',D,INK),p('M13 44 27 30 31 50 27 70 13 58Z',M),p('M29 22H99V78H29Z',S),p('M28 36H99V47H28Z',H),p('M28 60H100V71H28Z',R),p('M63 16h12q4 13 4 34t-4 32H63Z',G,INK),p('M75 17q6 20 6 35t-6 30Z',DARK),p('M24 37h2v26h-2Z','#70a88a'))
add('doppelfasenfraeser',S,p('M0 47l5-25 3 13v30l-3 13Z',M,INK),p('M0 50h6l2 14-3 13Z',D),p('M7 47H26V57H7Z',D),p('M27 27H100V38H27Z',D),p('M27 44H100V53H27Z',H),p('M27 61H100V75H27Z',D),l('M25 34v31'))
add('wechselkopfbohrer',S,p('M1 43 7 11 15 32 19 14 19 86 13 77 6 93Z',AU,INK),p('M1 47 7 61 19 51V90l-6-9-7 12Z',D,INK),l('M5 36q5 14 13 9',H,1.3),p('M21 27C42 5 54 68 75 82q-6 13-15 12C39 78 34 48 21 43Z',DARK,INK),p('M22 51C36 44 43 75 61 92Q46 89 33 67L21 64Z',M),p('M65 36q17-28 35 6v31Q83 48 65 50Z',D,INK),l('M24 28q14-7 33 38m10-26q18-20 32 11',H,1.20),l('M22 32v38m-1-26h4m-4 16h4',INK,.6))
add('wendeplattenbohrer',G,p('M4 13C27 7 58 47 74 66q10 10 13-1V30q2-9 5-7l3 13v57h-8l-1-15Q74 91 56 70T14 35Z',M,INK),p('M2 41q15 1 32 29L15 86 3 81Z',D,INK),p('M7 48h8l2 15-3 10H6L4 58Z',AU,INK),screw(10,58,1.7,3),p('M85 9h15v83H89q6-23-4-83Z',DARK,INK),e(93,20,1.35,3.8,INK),l('M12 16q17 0 42 21m9 10q8 4 16 15',H,1.24))
add('hss-bohrer',S,p('M0 49 7 17Q21 17 39 61T63 76Q51 88 35 69T10 51L3 68Z',DARK,INK),p('M22 24q11-10 34 28t17 21q-12 9-27-12T22 39Z',M),p('M65 20h35v17H64Z',G),p('M64 60h36v14H64Z',R),l('M9 29q18 5 29 23m5-13q11 6 19 16m6-23h30',H,1.45))
add('vhm-bohrer',M,p('M2 17q15-9 42 46 12 23 25 25-16 12-36-16Q14 44 1 48Z',DARK,INK),p('M25 14q15-8 39 36t21 19l2 15q-16 4-36-27Q37 36 25 31Z',D,INK),p('M48 13q20-9 30 14l7 9 2 15-11-3-15-16Z',D,INK),p('M84 9h8l8 40-8 43h-8Z',S,INK),p('M85 52h15l-8 40h-7Z',R),l('M6 22q13 4 28 31m8-24q11 9 20 24m25-34h5',H,1.07))
add('nc-anbohrer',S,p('M1 30l7-21h8l3 39v29l-7 13L0 67Z',M,INK),p('M1 44q6-7 12 11l5 16v13L6 74 1 65Z',D,INK),p('M19 11 99 10v19H18Z',L),p('M19 63H100V77H19Z',R),l('M20 33h78M3 42 8 24l8 37',H,.95))
add('zentrierbohrer',S,p('M0 49h10l12-15 16 17h45l17-4-1 16-14 3-11 20H29L13 69 3 65Z',D,INK),p('M18 29 30 10h45l11 22-13-7H29Z',G),p('M24 37h55l13 11-11 6H29Z',L),l('M4 52q11 3 19 14m56-34q10 9 18 12',H,1.2))
add('senker',S,p('M0 48 23 4 35 28 34 70 23 94 0 53Z',M,INK),p('M1 49 17 46q10 10 17 24L23 94Z',DARK,INK),p('M25 9 33 30l-9 39-7-23Z',D,INK),p('M36 28H100V42H36Z',H),p('M35 64H100V80H35Z',R),p('M77 34h17l6 15-6 14H76Z',M,INK),l('M35 23q4 25 0 55'))
add('reibahle',M,p('M0 18h16l4 15v31l-4 16H0Z',D,INK),p('M70 18h30v63H70Z',S,INK),p('M71 27h29v13H71Z',H),p('M21 34h49v15H21Z',S),p('M3 23h12v8H2ZM2 49h15v6H2ZM3 69h12v6H3Z',S),l('M15 19v60m5-44v26m48-30v30',INK,.76))
th=''
for x in range(3,25,2):
 th+=l(f'M{x} 12q1.6 20 0 72',INK,.69)
add('gewindeformer',G,p('M27 27H55V69H27Z',M),p('M55 22H72V73H55Z',S,INK),p('M72 30h18l10 20-9 17H72Z',D,INK),p('M27 30h44v8H27Z',L),p('M0 14H23V88H0Z',M),p('M1 35H24V43H1Z M1 60H24V68H1Z',S),th,l('M25 20v58m31-56v47m15-42v38'))
add('drehmeissel','#718c87',p('M5 34h27l4 14h64v34H20L6 66Z',D,INK),p('M0 43l9-15 11 7 2 15-5 14-13-4Z',S,INK),p('M31 11H100V23H28Z',G),l('M21 56h77',G,.75))
add('platten-drehhalter',S,p('M1 51q8-11 14 8l5 7h80l-6 20H2Z',M,INK),p('M0 58l7-12 6 11-2 23H0Z',DARK,INK),screw(6.6,64,1.65,4.3),p('M15 9H100V26H14Z',L),l('M20 69h76',H,.77))
add('wendeschneidplatte',AU,p('M2 48l46 40 49-41v14L52 100 3 62Z','#a4875c',INK),p('M50 10 87 49 51 84 13 50Z','#e7c787',INK),p('M49 23Q68 35 72 49L53 72Q34 61 29 48Z','#b79660',INK),e(50,53,14,13,'#66543e',INK),e(52,57,9.5,8,H,INK),l('M26 50q11-17 23-19t22 16',H,1.18))
add('bohrstange',S,p('M30 10H100V24H30Z',L),p('M30 62H100V82H30Z',R),p('M6 20h16l6 14-4 19-17 11-6-17Z',G,INK),p('M1 46l7-12 6 11-3 31-9 4Z',DARK,INK),screw(7.5,55,1.65,4.8),l('M28 14v68m3-53h66',H,1.05))
add('stechdrehhalter',S,p('M21 68H97L87 92H0V76Z',M,INK),p('M3 67 15 12h8l4 54Z',G,INK),screw(19,38,3.2,8.5),p('M1 67h15l-3 10H1Z',AU,INK),p('M33 10h62v10H30Z',L))
add('abstechschwert',G,p('M1 69h93l-7 21H1Z',R),p('M2 20h12l-1 15H1Z',DARK,INK),p('M14 24h6l1-4h5l2 5h4v6h-6l-2 3h-5l-1-3h-4Z',H,INK,.65),p('M75 68h5l2-4h5l2 4h6v6h-6l-3 4h-5l-2-3h-4Z',H,INK,.65),l('M34 14H94',H,1.05))
add('spindeltaster',S,p('M1 52h46v10H1Z',M),p('M36 46h13v17H36Z',G,INK),e(2.1,57,1.95,6.45,'#ad5b57'),p('M57 5h9v89h-9Z',M,INK),p('M61 15h8v68h-8Z',DARK,INK),p('M69 4h19q3 10 3 44t-3 47H69Z',G,INK),p('M89 42h10v19H89Z',D,INK),l('M52 11v79m17-78v75m-7-57h4m-4 12h4m-4 12h4',H,1.35))
add('fein-ausdrehkopf',S,p('M0 61 10 38h45v25H15L4 70Z',G,INK),p('M1 58l5-6 3 8-7 11Z',AU,INK),p('M53 7h23q9 9 9 40t-9 45H54q-6-12-6-45t5-40Z',G,INK),p('M58 34h25v34H58Z',S),e(65,24,7.5,16,AU),screw(66,23,2,4.2),screw(72,75,2.4,4.1),screw(90,65,2.3,4),l('M13 44h35m35-8h14',H,1.28))
add('sonderaufnahme',G,p('M32 0h18l12 28-35 2Z',S,INK),p('M37 1l8 0 8 26-9 1Z',H),p('M27 28l36 2 6 11-40 5-10-10Z',M,INK),p('M20 45 63 42l14 7 9 26-50 13-7-9-16-2Z',D,INK),p('M36 47 64 43l5 25-33 10Z',M,INK),p('M32 77l42-4-2 16q-7 11-21 11T28 89Z',DARK,INK),p('M7 81h24v7H7Z',AU,INK),screw(45,55,3.4,3.0),screw(62,51,3.3,2.8),p('M47 80h18v6H47Z',G,INK))
# The fittings have individual noses and cutaways taken from each reference.
add('spannzange',G,p('M37 9 99 23v12L40 25Z',D,INK),p('M42 35l58 6v20l-57-2Z',S,INK),p('M42 62h58v17l-62 4Z',S,INK),p('M38 85l62-5v13l-66 7Z',M,INK),p('M26 14q-14 3-17 26t4 36l11 6q9-22 8-46Z',DARK,INK),p('M26 13 34 8l9 8-5 25-6 4-5-7ZM26 51l11-2 2 10-7 12-10-3ZM21 73l11 2 3 19-9 4-10-9Z',S,INK,.75),l('M5 43l16 1m-15 18 17 2m25-35 47 10m-48 38 47-3',H,1.05))
add('schrumpffutter',L,p('M47 6q7 13 8 44t-7 45L61 89q7-25 5-49t-6-25Z',S,INK),p('M47 10q5 15 6 40t-4 38L59 86q5-21 4-46t-4-23Z',M,INK),p('M38 3q8-1 11 8t7 38-5 42q-3 9-11 7l-6-9q10-37 4-86Z',S,INK),p('M4 35 37 26q6 5 7 28-1 18-5 22L4 69Z',S,INK),p('M6 38 37 32l1 14H6Z',H),e(6.6,52,2.1,11,M,INK),p('M63 40l34 8v7l-34-4ZM64 67l35-8-2 8-35 17Z',G),screw(41,63,1.7,3.8))
add('hydrodehnspannfutter',L,p('M64 46l34 5v8l-33 1ZM66 70l33-6-4 8-33 15Z',R),p('M50 4q8-4 12 4 8 17 8 42t-7 41q-2 8-12 8l-2-9q9-41 1-86Z',S,INK),p('M48 9h6q10 40 1 77l-8 6Z',M,INK),p('M27 21 41 13l9 10q8 20 7 42-1 16-8 25l-13-6-11-18Z',S,INK),p('M1 34 23 30l6 10v23l-5 10H1Z',G,INK),p('M2 42h25v11H2Z',H),p('M46 41h13l6 5v9h-18q-5 0-5-7t4-7Z',M,INK),l('M7 36v35m4-35v36m5-38v39m8-40v36m7-39 6-8',R,.83))
add('bohrfutter',D,p('M56 11 78 7q13-12 19 10t4 49q-8 27-23 31l-22-6q16-42 0-80Z',M,INK),p('M61 11 74 9q20 43 2 86l-12-2q13-44-3-82Z',G,INK),p('M20 17 39 9q17 16 17 47t-15 37l-19-1q17-27-2-75Z',M,INK),p('M37 16 64 11q14 43.1 0 82L42 96q17-35-5-80Z',DARK,INK),p('M63 13q17 30 6 73l4-1q12-43-4-72Z',L),e(54,24,2.4,4,DARK,INK),e(89,18,3.1,4.0,DARK,INK),p('M9 49l10-15 7 18-7 16-10-2Z',S,INK),p('M10 58l12-12 4 6-7 16-9-3Z',H,INK,.7),l('M5 40q9-11 18-1m6 22q3 10-3 21',G,.93))
add('fraesdorn-fuer-messerkopf',L,p('M56 38l43 12v8L58 53ZM56 72l44-9-3 10-41 19Z',R),p('M39 7q8-7 16 4 8 13 9 39t-7 45l-13 3-6-7Z',G,INK),p('M42 12h6q11 32 4 70l-3 10h-8Z',D,INK),p('M23 32h20q6 5 8 19 0 12-4 20H23Z',M,INK),p('M5 38h20v23H5Z',S,INK),p('M5 46h20v7H5Z',H),p('M1 30h8v39H1Z',D,INK),p('M40 43h14q2 6 1 14H40q-4 0-4-7t4-7Z',DARK,INK))
add('reduzierhuelse',S,p('M18 5h61q8 4 11 34t-4 51l-9 9H18Z',S,INK),p('M80 5H93q10 17 8 45T92 96H82q10-40-2-91Z',M,INK),p('M15 22h66v14H14Z',H),p('M14 68h69v16H14Z',R),e(10,51,7.4,48,M,INK),e(10,51,4.2,38,DARK,INK),l('M15 48h49M16 54h48',R,.7),screw(64,50,2.4,4.7),screw(63,13,1.9,3.2))
add('weldon-aufnahme',L,p('M54 46l44 7 1 8-45-3ZM55 73 99 65l-3 7-44 20Z',R),p('M34 2h10q12 5 16 37t-6 55H42q10-30 4-55T34 2Z',G,INK),p('M32 6h9q10 34 8 62t-7 24H30Z',DARK,INK),p('M23 4h11q10 18 12 46t-4 47H31q10-31 1-65Z',G,INK),p('M2 45 14 31 30 32q5 9 6 20t-2 17l-8 7H13L2 65Z',D,INK),p('M2 48l10-7h14l4 5-20 1Z',M),screw(19,52,3.4,5.2),p('M29 43h19q3 3 3 12l-2 5H29Z',DARK,INK))
add('verlaengerung',S,p('M3 19H77L98 39V48L77 35H3Z',H),p('M2 68h75l23-12-3 14-22 14H3Z',R),l('M76 25q2 24 0 52',M,.9),e(4.3,50,1.8,27,M,INK))
threads=''
for x in (11,15,19,23,27,31,35):
 threads+=p(f'M{x} 22h2q5 25 0 57h-3q4-30 0-57Z',DARK,INK,.55)+l(f'M{x+2} 26q4 17 0 44',G,.70)
add('zubehoer',M,p('M40 21 57 17l9 14v38l-8 18-16-8q8-31-2-58Z',S,INK),p('M57 9 69 5l8 13 4 61-11 16-13-4q11-36 0-82Z',G,INK),p('M79 19 94 22q8 12 5 41l-6 15H77Z',S,INK),p('M77 46H99V60H77Z',M),p('M77 31h22v11H77Z',H),p('M7 28h36q7 26 0 48H5Z',D,INK),threads,e(9,53,6.7,22,G,INK),e(8,53,3.65,14,DARK,INK),l('M56 23q8 29 1 51m33-48q6 19 1 45',H,1.2))
marks=''
for x in range(41,93,3):
 marks+=l(f'M{x} 32v{5 if x%2 else 4}',S,.58)
add('messschieber',G,p('M0 25h95v23H0Z',DARK,INK),p('M13 21h23v27l-4 9-7 2-11-12Z',D,INK),p('M16 26h15v15H16Z',S,INK),p('M19 31h8v5H19Z',M),e(30,46,1.6,2.5,G,INK),p('M0 38h5l-1 47-2 8Z M10 46h5l-2 44-3 9Z',S,INK),marks,l('M42 41h50',G,.75))
add('buegelmessschraube',M,p('M0 30h8v37q1 14 16 15l15-3 1 16H20Q5 90 2 70Z',DARK,INK),p('M8 20h31v13H8Z',S,INK),p('M39 3h19v61l-7 30-12 6-9-5V28Z',D,INK),p('M34 43h17v18H34Z',S,INK),p('M58 14h30v28H58Z',G,INK),p('M86 10h9v39h-9Z',S,INK),p('M95 19h5v20h-5Z',G,INK),l('M58 24h27m-9-8v23m7-22v21',H,1.22),screw(40,70,1.2,2))
ticks=''
for i in range(40):
 a=math.tau*i/40
 x=50+38*math.sin(a);y=54+26*math.cos(a)
 r=32 if i%5==0 else 35
 ticks+=l(f'M{x:.1f} {y:.1f}L{50+r*math.sin(a):.1f} {54+r*.68*math.cos(a):.1f}',M,.59)
add('messuhr',G,p('M38 5h24v27H38Z',D,INK),p('M45 75h10v22H45Z',S,INK),e(50,53,47,31,DARK),e(50,54,41,28,S),e(50,54,38,26,H),ticks,e(50,43,9,6,L),l('M50 43l5-3m-6 14 21-1m-22 1-10 4',INK,1.28),e(49,54,2.1,1.55,DARK))
add('lehre-pruefmittel',S,p('M16 38h13v25H16Z',M,INK),p('M24 24h57v52H24Z',D,INK),p('M28 34h51v12H28Z',H),p('M28 57h51v10H28Z',R),p('M81 22h3v57h-3Z','#af6059',INK,.68),p('M86 19h13v64H86Z',G,INK),p('M2 19h17v64H2Z',S,INK),l('M11 20q4 31 0 62m80-62q4 25 0 62',H,1.13))
add('handwerkzeug',S,p('M15 45h70l5-12 6 4v13l-3 6-7-3H16l-5 13-6 7 8-14Z',G),e(94,53,4.5,23,DARK,INK),e(94,53,3.1,16,H,INK),l('M17 40h69M16 58h68',H,.83),l('M4 24q6-10 10-4m-9 53q6 8 9 1',R,.82))
bolt=''
for x in range(4,65,6):
 bolt+=p(f'M{x} 27h2q4 24 -1 47h-2q4-25 1-47Z',DARK,INK,.62)+l(f'M{x+2} 29q3 18 0 39',R,.75)
add('sonstiges',M,p('M1 32h64v37H1Z',D,INK),bolt,p('M66 31 74 6 83 4 90 18v65l-8 14-9-2-8-23Z',G,INK),p('M85 8q14 10 14 34 2 29-10 52l-7 3q8-22 8-45t-5-44Z',D,INK),l('M71 32 77 13h7m-7 73 7-4',S,1.0))
# Hand-correct silhouette breaks caused by highlights in the source masks.
outline_fixes={
 'schaftfraeser':'M0 25C8 23 14 29 20 25S32 27 37 22L61 1H100V99H62L36 77Q30 72 26 75T15 75Q8 72 0 74Z',
 'kugelfraeser':'M9 22Q17 23 20 25Q27 27 36 20L61 1H100V99H62L37 78Q27 73 18 76L9 75C-2 75-3 29 9 22Z',
 'radiusfraeser':'M2 25Q8 22 14 26T28 24L59 1H100V99H59L29 78Q24 73 18 75T8 73L2 75Q0 73 0 68V31Q0 25 2 25Z',
 'hss-bohrer':'M0 48 4 14H24Q30 14 36 20T53 17H98Q100 17 100 48T98 82H57q-7 0-13 3-8 1-15-3H4Z',
 'wechselkopfbohrer':'M0 49 5 5 13 22l6-10V87l-6-10-8 17Z M22 6H49q8 0 17 15L86 6h14v88H82q-6 0-15-13L48 94H22Z',
 'spindeltaster':'M2 47Q4 47 5 53l33-1 8-7 6-1V11q0-9 4-9h9l3 5h20q2 0 2 11v24h6v-8h4v33h-4v-8h-6v26q0 12-3 12H69l-4-4H56q-4 0-4-8V60l-6-1-8 5-33-2q-1 9-3 9-3 0-3-12t3-12Z',
}
keep={'spannzangenfutter-er-futter','gewindebohrer'}
assert set(SPEC)==set(known)-keep,(len(SPEC),set(known)-set(SPEC))
result={}
for key,old in known.items():
 w,h,data,x,y=old
 if key not in keep:
  f,content=SPEC[key]
  d=re.search('<path d="([^"]+)"',data)[1]
  path_coords=list(map(float,re.findall(r'[-+]?\d+(?:\.\d+)?',d)))
  xs=path_coords[0::2]; ys=path_coords[1::2]
  mx,my=min(xs),min(ys)
  sx,sy=(max(xs)-mx)/100,(max(ys)-my)/100
  outer_fix=outline_fixes.get(key)
  style='fill-rule="evenodd" stroke-linejoin="round"'
  if outer_fix:
   # The alternate path is placed in the same trace box, not resized or re-posed.
   outer_path=f'<path d="{outer_fix}" transform="translate({mx:g} {my:g}) scale({sx:g} {sy:g})"'
   width=.62 if sy<sx/2 else .8
  else:
   outer_path=f'<path d="{d}"'
   width=2.15
  outside=outer_path+f' fill="{f}" {style} stroke="{INK}" stroke-width="{width}"/>'
  data=outside+f'<defs><clipPath id="PHOTO_CLIP">{outer_path} clip-rule="evenodd"/></clipPath></defs><g clip-path="url(#PHOTO_CLIP)"><g transform="translate({mx:g} {my:g}) scale({sx:g} {sy:g})">{content}</g></g>'+outer_path+f' fill="none" stroke="{INK}" stroke-width="{width}"/>'

 result[key]=[w,h,data,x,y]
 art=out/'svg'
 art.mkdir(exist_ok=True)
 (art/f'{key}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{x} {y} {w} {h}"><g stroke-linecap="round" stroke-linejoin="round">{data}</g></svg>'.replace('PHOTO_CLIP','photo-clip-'+key))
text='/* Rohling: klare, individuell gesetzte Vektorflächen nach Fotovorlage. Keine Maßskizzen. */\n'+original.split('\n',1)[1]
pre,rest=text.split('const data={',1)
_,post=rest.split('\n};',1)
text=pre+'const data={\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in sorted(result.items()))+'\n};'+post
(out/'werkzeugkonturen.js').write_text(text)
