from pathlib import Path
s=Path('.tmp/wb6.py').read_text('utf8').replace('Weibo-Wiji-V','Weibo-Wiji-VI').replace('19:2390','19:2390,20:1600,21:1440')
s=s[:s.index('circle(1660')]+"""
src=Path('js/site.js').read_text('utf8')
dial=t.evaluate('()=>{function liveDial('+src.split('function liveDial(')[1].split('const concertSky')[0]+';return liveDial({p:.5})}')
box(390,390,2460,2460,dial)
def star(x,y,z):
 glow=z*2.5
 box(x-glow/2,y-glow/2,glow,glow,'','background:radial-gradient(closest-side,#fff8dd 0%,#ffce7788 9%,#ffc15830 28%,transparent 100%);mix-blend-mode:screen')
 box(x-z/2,y-z/2,z,z,'<svg viewBox="-16 -16 32 32"><path fill="#fff1cb" d="M0-16C.98-3.12 1.65-1.1 11 0C1.65 1.1 .98 3.12 0 16C-.98 3.12-1.65 1.1-11 0C-1.65-1.1-.98-3.12 0-16"/></svg>','filter:drop-shadow(0 0 6px #ffc463)')
for i in range(1,12):
 a=i*math.pi/6
 star(1620+898*math.sin(a),1620-898*math.cos(a),125 if i%3==0 else 63)
for x,y,z in [(132,440,70),(866,191,46),(831,812,86),(208,919,41),(2270,187,72),(3070,372,54),(3110,947,77),(134,2280,55),(725,2340,87),(110,3110,68),(1000,3060,48),(3090,2220,51),(2450,3170,36),(2100,267,40)]:
 star(x,y,z)
circle(1470,'background:url(/assets/moon.webp) center/106%;box-shadow:0 0 28px #eec77c50;border:3px solid #e8c58c')
"""+s[s.index('circle(1380'):]
s=s[:s.index('for x in [1430')]+"""
label(1150,2032,440,'avemujica.wiki',58,'Reg',1,gold)
star(1620,2066,43)
label(1650,2032,440,'nonrico.com',58,'Reg',1,gold)
"""+s[s.index('for size in'): ]
s=s[:s.index('label(1330')]+"""
label(1260,17,420,'Index',108,'Reg')
star(1695,85,38)
label(1740,51,190,'导航',54,space=12,c=gold)
crop(1190,162,860,20,95,0,1505,866)
head(2160,116,1080,'Band','乐队')
crop(2260,410,900,21,64,160,1312,726)
"""+s[s.index('head(0,1160'):]
s=s[:s.index('crop(116,2325')]+"""
head(0,2348,1080,'Live','演出')
box(70,2628,940,467,'<img src="/.tmp/s19.png" style="width:944px;margin-top:-94px">','overflow:hidden;background:#0e0f11;border:2px solid #ac906966;box-shadow:0 18px 45px #0009;filter:brightness(1.14)')
"""+s[s.index('label(2420'):]
s=s[:s.index('for i in [0,1')]+s[s.index('t.set_content(s)'):]
Path('.tmp/wb7.py').write_text(s,'utf8')
exec(s)
exec(Path('.tmp/verify4.py').read_text('utf-8-sig').replace('Wiji-III','Wiji-VI'))
