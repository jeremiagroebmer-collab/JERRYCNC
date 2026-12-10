"""Feature lines placed against the original photographed tool, in its own bounding box."""
dark='#354d49'
edge='#637f79'
pale='#edf5f2'
grey='#aabeb8'
metal='#cedad7'
gold='#b8945e'
def p(d,f='none',s=dark,w=.85):
 return f'<path d="{d}" fill="{f}" stroke="{s}" stroke-width="{w}"/>'
def e(x,y,rx,ry,f=dark,s=dark,w=.7):
 return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{f}" stroke="{s}" stroke-width="{w}"/>'
def screw(x,y,rx=2,ry=3):
 return e(x,y,rx,ry,dark)+p(f'M{x-rx*.45:g} {y+ry*.15:g}l{rx*.9:g} {-ry*.3:g}','none',pale,.62)
D={}
def mill(n,middle,taper):
 marks=''.join(p(f'M{x} 31q6 4 14 35m-12-27q5 7 11 19','none',pale,.90) for x in middle)
 return marks+p(taper,'none',dark,.65)+p(f'M{n} 31H98m-{98-n} 42H98','none',pale,.82)
D['schaftfraeser']=mill(66,[1,7,13,19,25],'M66 2Q68 48 67 98M36 28L64 7m-28 66 28 20')
D['kugelfraeser']=mill(66,[3,10,17,24],'M67 2Q69 48 67 97M34 26L64 6m-30 70 30 18')
D['radiusfraeser']=mill(63,[1,8,15,22],'M63 3Q64 53 63 97M34 28L60 8m-26 64 26 19')
D['lollipopfraeser']=p('M3 32C10 17 18 32 26 58M1 53Q14 39 25 72M5 70q12-6 18 8M38 20v58m2-40h59m-59 31h59','none',pale,1.08)+p('M4 28C11 24 19 34 25 56Q13 38 3 45Z',dark,'none')+p('M27 27q2 25 0 46','none',dark,.85)
D['schruppfraeser']=p('M3 18q3-3 14 64m-8-74q4 5 16 70m-7-70q9 14 17 53M53 4q2 44 0 92M78 11q5 18 5 43t-5 36','none',dark,.92)+p('M53 14q2 22 1 77','none','#5a9a62',1.45)
D['gewindefraeser']=p('M5 36Q35 37 59 64q-12 9-30 0L5 52Z',gold,edge,.60)+p('M62 7q4 36 2 85m3-58h26m-26 36h26','none',pale,.88)
D['eckmesserkopf-90']=p('M11 37q7-11 9 5l-1 24q-6 12-9 0Z',dark)+p('M72 12q14 14 14 54m4-52q10 25 8 54','none',edge,1)
for x,y in [(15,10),(40,13),(43,38),(59,48),(73,58),(29,85),(52,90)]:
 D['eckmesserkopf-90']+=p(f'M{x-6} {y-2}l13 3 3 6-14-2Z',gold,dark,.72)+screw(x+1,y+2,1.4,1.5)
D['planmesserkopf']=p('M7 52l14-4 9 13-15 2Z',dark)+p('M29 36q21-8 39 9M65 19q8 21 5 60M75 15q10 17 10 69','none',edge,1.35)
for x,y in [(22,14),(37,50),(20,81)]:D['planmesserkopf']+=screw(x,y,2.4,2.5)
D['hochvorschubfraeser']=p('M18 29q5-6 6 14l-2 22q-5 10-7-3Z',dark)+p('M71 11q9 36 1 77','none',edge,1.15)
for x,y in [(28,16),(33,33),(28,72),(20,92)]: D['hochvorschubfraeser']+=p(f'M{x-4} {y-3}h10l1 7h-11Z',dark,edge,.6)+screw(x,y,1.3,1.6)
D['rundplattenfraeser']=p('M69 15q11 28 5 68M13 44q17-13 47 5','none',edge,1.15)
for x,y in [(31,16),(23,82),(41,86)]:
 D['rundplattenfraeser']+=e(x,y,6,6,grey)+screw(x,y,1.75,2)
D['scheibenfraeser']=p('M36 33q-15 20-6 39q13 28 36 3','none',dark,1.35)+p('M39 45v10h6v-11','none',dark,1.4)
D['scheibennutfraeser']=p('M6 4v91m8-72v53m8-51v49M23 33h76m-76 25h76','none',edge,1)
D['t-nutenfraeser']=p('M9 10q5 32 0 78M3 48l8-6 5 6M22 30v39m44-20v9','none',dark,.9)+p('M25 29l1 43','none','#69a982',1.7)
D['doppelfasenfraeser']=p('M6 5l1 40-3 37m21-62v60m3-49h69m-69 36h69','none',edge,1)
D['sonderwerkzeug']=p('M37 24q-21 7-22 26t14 25l9-10 10-2q14-16 2-33Z',dark,edge,1.2)+p('M30 78q10 4 19-4','none',pale,1.4)
D['wechselkopfbohrer']=p('M4 6l12 15 3-4v17L9 43 2 31Z',gold,dark,.7)+p('M4 55q6 15 15 6v27L6 95 1 67Z',dark,'none')+p('M27 17C47 6 58 85 77 91M38 17c17 10 24 54 37 65M69 20q11-12 29 32M79 27q10 4 19 21','none',pale,1.45)
D['wendeplattenbohrer']=p('M6 41l9 1 2 20-7 12-6-12Z',gold)+screw(10,55,1.7,3)+p('M17 25Q49 36 68 64T90 62M85 11q7 34 4 79','none',edge,1.35)
D['hss-bohrer']=p('M3 50C17 12 23 23 36 76M19 11C34 13 43 63 57 77M55 32q10-2 19 20m1-24h23','none',pale,1.28)
D['vhm-bohrer']=p('M6 23C23 14 32 65 43 78M27 16c16 9 25 53 38 64M51 18c16 9 25 40 36 51M85 6v85','none',pale,1.55)
D['nc-anbohrer']=p('M3 51L9 16l7 42-4 17m7-66v79m2-59h75m-75 40h75','none',edge,.82)
D['zentrierbohrer']=p('M5 46q14 7 25 29M8 40l13-14m5-10h48m4 8 13 16m-12 29 11-11','none',pale,1.2)
D['senker']=p('M2 50q15-9 26 26M7 44q9-10 20-18M34 29q5 18 4 43m3-30h43m-43 28h42','none',pale,1.25)
D['reibahle']=p('M2 30h18m-18 25h18m-18 20h18M26 27h42m5 5h24M69 13V84','none',edge,1.04)
D['gewindeformer']=p('M25 30H56m-30 41h31M67 29v48m15-42v38','none',edge,1)+''.join(p(f'M{x} 16q2 28 1 67','none',dark,.85) for x in range(4,23,3))
D['drehmeissel']=p('M3 32l10-6 9 15-6 15-10-9Z','#adc4b7',edge,.8)+p('M20 53h78','none',pale,1)
D['platten-drehhalter']=p('M4 54l5-3 2 19-4 14-4-7Z',dark)+screw(7.5,65,1.2,2.8)+p('M13 65h84','none',edge,1)
D['wendeschneidplatte']=p('M30 68c3-20 34-23 42-5M49 8 90 48 51 84 9 49Z','none','#947747',1.1)
D['bohrstange']=p('M3 53l5-4 4 13-2 21H4Z',dark)+screw(7,63,1.1,2.6)+p('M27 31v36m2-37h66','none',edge,.94)
D['stechdrehhalter']=screw(14,48,3,7)+p('M20 66h77M2 76h12','none',edge,1.07)
D['abstechschwert']=p('M2 27h11v10H2Z',dark)+p('M14 33h8m58 43h10','none',pale,1.2)
D['spindeltaster']=e(2.4,68,1.65,5.2,'#b75150',dark,.56)+p('M44 21v72m15-67v61m4-57v52m22-65v72','none',edge,.98)
D['fein-ausdrehkopf']=e(63,23,6,10,gold,dark,1.1)+screw(63,23,1.4,2.5)+screw(66,81,1.9,3.8)+screw(85,65,1.6,3.2)+p('M7 50h41','none',pale,1.45)
D['sonderaufnahme']=p('M22 23 14 3m16 0 8 24M34 56l48 7m-47 8 41 6','none',pale,1.18)+screw(68,39,2.4,2.3)+p('M5 83h15','none',gold,2.5)
D['spannzange']=p('M17 22q-13 10-12 29t12 21l8-8q-8-17 1-41Z',dark,edge,.9)+p('M35 42 94 52M38 63l56 6M36 81l54 4','none',pale,1.35)+p('M38 20l54 6','none',dark,1.1)
D['schrumpffutter']=p('M4 53q3-18 7-15l1 30-7 1Z',dark,edge,.8)+p('M37 26q6 4 6 23t-5 20M51 19q8 23 3 58M61 37l33 12m-32 19 35-5','none',edge,1)
D['hydrodehnspannfutter']=p('M17 25v47m-6-40v36m20-44q5 22 1 50M52 13q6 18 5 73m3-70q7 18 6 67m1-49 31 12','none',edge,1)+p('M55 42h10v13H55q-4 0-4-6t4-7Z',dark,'none')
D['bohrfutter']=p('M13 25Q32 17 33 49T22 89M31 19Q49 12 48 49T39 88M54 12q17 30 10 66M72 7q17 27 9 74','none',edge,1.7)+p('M9 53l9-12 5 13-7 16-7-4Z',pale,dark,1)+e(54,24,2.2,3.7,dark)+e(84,13,2.2,3,dark)
D['fraesdorn-fuer-messerkopf']=p('M7 31v38m10-33v27m21-44q8 21 4 58m10-70q9 26 4 78m6-39 33 8','none',edge,1.05)+screw(38,59,1.5,3.5)
D['reduzierhuelse']=p('M9 7q5 32 1 86M76 10q8 29 1 80M12 47h48m-48 18h45','none',edge,1)+screw(61,49,1.7,3)
D['weldon-aufnahme']=p('M6 47q4-3 13-6m25-35q9 25 5 82m9-73q11 23 7 70m2-42 31 10','none',pale,1.1)+screw(18,50,3,4)
D['verlaengerung']=p('M5 22H76l21 17M5 73h71l20-10','none',edge,.9)
D['zubehoer']=p('M4 44q6-13 12 0v15q-6 12-12 0Z',dark)+p('M59 18q9 33 0 65m22-65q8 33 0 57','none',pale,1.3)
D['messschieber']=p('M13 26h20v14H13Z',metal,dark,.75)+p('M15 31h8m2 0h5M37 29h56','none',edge,1.2)+''.join(p(f'M{x} 32v5','none',dark,.70) for x in range(41,93,4))
D['buegelmessschraube']=p('M37 44h16v16H37Z',metal,dark,.71)+p('M36 36h17M63 30v28m3-27v25','none',pale,.95)+screw(44,72,1.1,2)
D['messuhr']=p('M24 49c2-13 15-20 26-20 16 0 29 11 29 24s-14 25-32 25c-17 0-28-14-23-29Z',pale,dark,1.2)+p('M49 53l20-7m-20 7-10 5','none',dark,1.4)+e(49,53,2,1.5)
D['lehre-pruefmittel']=p('M80 28v45','none','#ae554c',2.4)+p('M29 44h46m-46 17h45M12 20q5 29 1 59m73-54v50','none',pale,1.4)
D['handwerkzeug']=p('M21 45h63m-62 11h64','none',edge,.96)
D['sonstiges']=p('M64 29 71 8h11l7 15v52l-8 18H69l-6-15Z',edge,'none')+p('M83 11q12 11 12 37t-9 39','none',dark,1.20)
# Cleaned, photographed faces for the most visible items.
D['spannzange']=p('M31 55l66 10v17l-62 7Z',metal,'none')+p('M29 34l65 12 3 6-67-11Z',dark,'none')+p('M34 70l64 2-1 6-63 2Z',pale,'none')+p('M34 62l64 3m-64 21 62-4','none',dark,1.06)+p('M17 25q-15 13-12 24t12 21l8-6q-8-17 1-41Z',dark,edge,.9)+p('M26 27Q16 49 24 68','none',grey,2)
D['spindeltaster']=p('M44 21v72m15-67v61m4-57v52m22-65v72','none',edge,.98)
D['sonstiges']=p('M3 42q19-15 56-13v37Q16 75 4 58Z','#627a74','none')+''.join(p(f'M{x} 27q-4 18 -1 40l3 2q-3-18 2-42Z',dark,'none') for x in range(8,62,6))+p('M64 29 71 8h11l7 15v52l-8 18H69l-6-15Z',edge,'none')+p('M83 11q12 11 12 37t-9 39','none',dark,1.2)
D['messuhr']=p('M24 49c2-13 15-20 26-20 16 0 29 11 29 24s-14 25-32 25c-17 0-28-14-23-29Z',pale,dark,1.2)+p('M49 53l20-7m-20 7-10 5','none',dark,1.4)+e(49,53,2,1.5)
import math
for i in range(30):
 a=math.tau*i/30
 D['messuhr']+=p(f'M{51+23*math.sin(a):.1f} {53-20*math.cos(a):.1f}l{-2.7*math.sin(a):.1f} {2.7*math.cos(a):.1f}','none',edge,.6)
# Trace large material planes directly instead of retaining the photographed reflections.
D['planmesserkopf']=p('M42 13q14 4 25 4l16-9 12 13 3 12-10 5 1 16 9 2-7 32-19 6-14-4-24 6 18-21-3-18 17-11-6-13-21-10Z',metal,'none')+p('M71 17q12 28 3 68l13 0 7-25-10-5 1-17 11-4-6-16Z',grey,'none')+p('M28 34q21-8 39 9M65 19q8 21 5 60','none',edge,1.35)+p('M7 52l14-4 9 13-15 2Z',dark)
for x,y in [(22,14),(37,50),(20,81)]:D['planmesserkopf']+=screw(x,y,2.4,2.5)
D['wechselkopfbohrer']=p('M22 18Q44-8 68 21T100 9V96H22Z',metal,'none')+p('M23 23C44 11 54 74 77 94C57 99 42 65 23 43Z',dark,edge,.74)+p('M24 49c16 0 29 39 46 45-16 5-30-13-46-27Z',grey,'none')+p('M68 29q19-19 32 20v24Q90 47 68 44Z',dark,edge,.67)+p('M26 27q15 0 32 41m14-36q14-5 26 18','none',pale,1.42)+p('M4 6l12 15 3-4v17L9 43 2 31Z',gold,dark,.72)+p('M4 55q6 15 15 6v27L6 95 1 67Z',dark,'none')+p('M5 46q7 5 13 3','none',pale,1.5)
D['bohrfutter']=p('M33 8Q53 10 69 7L87 2Q99 5 100 48T82 99L49 100 26 96Q42 65 33 8Z','#607872','none')+p('M58 14q18-6 28-8 13 27 9 52t-18 33L60 90Q77 53 58 14Z',grey,edge,.72)+p('M74 5q16 22 17 45t-12 45','none',pale,1.5)+p('M32 16Q47 15 48 52T36 93','none',dark,1.18)+p('M51 12Q67 27 66 53T54 88','none',dark,1.3)+p('M8 53l10-12 5 13-7 16-7-4Z',pale,dark,1)+e(54,24,2.2,3.7,dark)+e(84,13,2.2,3,dark)
