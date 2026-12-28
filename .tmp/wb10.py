exec(open('.tmp/check.py',encoding='utf-8-sig').read().split('t.set_content')[0])
import random,math,os
from pathlib import Path
out=Path('outputs/Weibo-Wiji-IX')
out.mkdir(exist_ok=True)
url='https://avemujica.wiki/'
logo='<svg '+open('js/site.js',encoding='utf8').read().split('class="frontbrand"')[1].split('<svg ')[1].split('</svg>')[0]+'</svg>'
random.seed(42)
s="""<link rel=stylesheet href=/theme/fonts.css><style>
body{height:3240px;width:3240px;margin:0;background:radial-gradient(circle,#59432e 0%,#201c1c 32%,#13131a 52%,#090a0e);color:#f6eddc;font:40px Ser,SimSun;overflow:hidden}
div{position:absolute;text-align:center;box-sizing:border-box}
img,svg{width:100%;display:block}
b{font-weight:400;color:#dabb8c}i{font:normal 52px Slant;color:#dfbf91}
</style>"""
def box(x,y,w,h,html='',css=''):
 global s
 s+=f'<div style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;{css}">{html}</div>'
def label(x,y,w,txt,size,face='Ser,SimSun',space=0,c='#fff0d7'):
 box(x,y,w,size*1.3,txt,f'font:{size}px/1.18 {face};letter-spacing:{space}px;color:{c};white-space:nowrap')
def photo(x,y,w,h,f,css=''):
 box(x,y,w,h,'<img style="height:100%;object-fit:cover" src="/assets/site/'+f+'.webp">',css)
def crop(x,y,w,f,l,u,a,h):
 k=w/a
 src=f's{f}.png' if type(f)==int else 'home.jpg'
 box(x,y,w,k*h,f'<img style="width:{ {12:1190,15:1440,17:1024,18:970,19:2390,20:1600,21:1440}.get(f,1360)*k}px;margin-left:{-l*k}px;margin-top:{-u*k}px" src="/.tmp/{src}">','overflow:hidden;border:2px solid #ac906966;box-shadow:0 18px 45px #0009;filter:brightness(1.22)')
box(0,0,1080,890,'<img src="/.tmp/cover8.webp" style="width:1080px;margin:28px 0 0 0;mask-image:linear-gradient(transparent,black 2.8%);filter:blur(3.4px) brightness(.94)">','overflow:hidden;mask-image:linear-gradient(90deg,black 61%,transparent),linear-gradient(black 39%,#0003 62%,transparent 86%);mask-composite:intersect')
for _ in range(1450):
 r=random.choice([2,3,4,6])
 box(random.randrange(3240),random.randrange(3240),r,r,'',f'background:#ffdfac;border-radius:50%;opacity:{random.random()*.65}')
gold='#dfc092'
def circle(d,style):
 box(1620-d/2,1620-d/2,d,d,'','border-radius:50%;'+style)

src=Path('js/site.js').read_text('utf8')
dial=t.evaluate('()=>{function liveDial('+src.split('function liveDial(')[1].split('const concertSky')[0]+';return liveDial({p:.5})}')
box(390,390,2460,2460,dial)
def star(x,y,z):
 glow=z*2.5
 box(x-glow/2,y-glow/2,glow,glow,'','background:radial-gradient(closest-side,#fff8dd 0%,#ffce7788 9%,#ffc15830 28%,transparent 100%);mix-blend-mode:screen')
 box(x-z/2,y-z/2,z,z,'<svg viewBox="-16 -16 32 32"><path fill="#fff1cb" d="M0-16C.98-3.12 1.65-1.1 11 0C1.65 1.1 .98 3.12 0 16C-.98 3.12-1.65 1.1-11 0C-1.65-1.1-.98-3.12 0-16"/></svg>','filter:drop-shadow(0 0 6px #ffc463)')
for i in range(1,12):
 a=i*math.pi/6+(.057 if i in (4,10) else 0)
 star(1620+898*math.sin(a),1620-898*math.cos(a),125 if i%3==0 else 63)
for x,y,z in [(132,440,70),(866,191,46),(831,812,86),(208,919,41),(2270,187,72),(3070,372,54),(3100,982,77),(134,2280,55),(783,2340,87),(110,3150,68),(1002,3140,48),(3090,2220,51),(2450,3170,36),(2100,267,40)]:
 star(x,y,z)
circle(1470,'background:url(/assets/moon.webp) center/111%;box-shadow:0 0 28px #eec77c50;border:3px solid #e8c58c')
circle(1380,'background:#0e0d11;box-shadow:0 0 75px #000;border:5px double #dfbd86')
photo(1015,1195,1210,850,'sixth-07','mask-image:radial-gradient(ellipse 53% 45%,black 74%,transparent 96%)')
circle(1340,'border:2px solid #ffdb9966')
label(1080,1140,1080,'Ave Mujica',140,'Reg')
box(1090,1730,1060,305,'','background:linear-gradient(transparent,#0e0d11 94%);mask-image:linear-gradient(90deg,transparent,black 15%,black 85%,transparent)')
label(1080,1850,1080,'唯鸡百科',155,space=24)


label(1150,2032,440,'avemujica.wiki',58,'Reg',1,gold)
star(1620,2066,43)
label(1650,2032,440,'nonrico.com',58,'Reg',1,gold)

mark='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="#000000" d="M27.51.26 A24 24 0 1 0 47.74 20.49 Q46.99 19.5 46.52 20.67 C44.62 29.22 37.5 34.44 29.54 34.44 C20.42 34.44 13.56 27.58 13.56 18.46 C13.56 10.5 18.78 3.38 27.33 1.48 Q28.5 1.01 27.51.26Z"/><path fill="#881144" d="M17.96 18.62 A12.14 12.14 0 1 1 29.38 30.04 Q28.99 29.94 29.43 29.52 C34.2 24.75 33.02 19.74 30.71 17.29 C28.26 14.98 23.25 13.8 18.48 18.57 Q18.06 19.01 17.96 18.62Z"/></svg>'
night=mark.replace('#000000','#f1dfbf').replace('#881144','#cc3867')
(out/'icon.svg').write_text(mark,'utf8')
(out/'icon-night.svg').write_text(night,'utf8')
box(185,0,710,330,'','background:radial-gradient(ellipse 50% 52% at 50% 39%,#cce9ffbb, #a4cae65e 46%,transparent 100%);mask-image:linear-gradient(black 50%,transparent 87%)')
box(460,49,160,160,mark)
box(107,528,866,140,logo)
label(0,744,1080,'唯鸡百科',88,space=28,c=gold)
def head(x,y,w,en,cn):
 size=99 if en=='Discography' else 128
 label(x,y,w,en,size,'Reg')
 mid=x+w/2
 line=167 if len(cn)>2 else 110
 label(x+7,y+167,w,cn,54,space=14,c=gold)
 for sign in [-1,1]:
  x1=mid+sign*line
  box(x1-(80 if sign<0 else 0),y+200,80,2,'','background:#d8b583aa')
  star(x1+sign*83,y+201,19)


label(1260,17,420,'Index',108,'Reg')
star(1695,85,38)
label(1740,51,190,'导航',54,space=12,c=gold)
crop(1225,151,790,20,95,0,1505,866)
head(2160,116,1080,'Band','乐队')
crop(2260,410,900,21,64,160,1312,726)
s=s.rsplit('brightness(1.22)',1)[0]+'brightness(1.02)'+s.rsplit('brightness(1.22)',1)[1]
head(0,1160,656,'Discography','唱片目录')
crop(32,1450,590,17,160,247,825,817)
head(2584,1160,656,'Songs','曲目')
crop(2618,1450,590,12,42,98,1106,1138)
label(1130,3047,510,'Timeline',116,'Reg')
star(1680,3117,28)
label(1710,3080,343,'时间线',60,space=13,c=gold)
crop(1140,2620,960,10,61,342,1238,492)

head(0,2348,1080,'Live','演出')
box(70,2628,940,467,'<img src="/.tmp/s19.png" style="width:944px;margin-top:-94px">','overflow:hidden;background:#0e0f11;border:2px solid #ac906966;box-shadow:0 18px 45px #0009;filter:brightness(1.14)')
label(2420,2210,488,'Nonrico',122,'Reg')
star(2930,2283,25)
label(2960,2251,191,'弄李',55,space=12,c=gold)
def nr(i,x,y,w,h,l,u,a,total):
 k=w/a
 box(x,y,w,h,f'<img src="/.tmp/nr{i}.png" style="width:{total*k}px;margin-left:{-l*k}px;margin-top:{-u*k}px">','overflow:hidden;border:2px solid #ac906966;box-shadow:0 14px 32px #0009;filter:brightness(1.08)')
nr(1,2250,2398,900,500,42,385,1236,1331)
nr(2,2250,2930,511,193,0,0,1674,1674)
nr(3,2782,2930,368,193,0,0,1124,1124)
box(2460,3180,195,2,'','background:linear-gradient(90deg,transparent,#dabb8c)')
box(2745,3180,195,2,'','background:linear-gradient(90deg,#dabb8c,transparent)')
star(2700,3181,46)
t.set_viewport_size(dict(width=3240,height=3240))
for n in range(1,9):
 box(n%3*1080,n//3*1080,1080,1080,f'<img src="/outputs/Weibo-Wiji-VI/{n+1:02}.png">')
t.set_content(s)
t.evaluate('document.fonts.ready')
t.screenshot(path=str(out/'poster.png'))

t.set_content('<body style="margin:0"><img src="/outputs/Weibo-Wiji-IX/poster.png"></body>')
t.evaluate("document.images[0].decode()")
for j in range(9):
 t.screenshot(path=str(out/f'{j+1:02}.png'),clip=dict(x=j%3*1080,y=j//3*1080,width=1080,height=1080))
t.set_content('<body style="margin:0;display:grid;grid-template-columns:repeat(3,350px);gap:10px;width:1070px">'+''.join(f'<img width=350 src="/outputs/Weibo-Wiji-IX/{j+1:02}.png">' for j in range(9)))
t.screenshot(path=str(out/'preview.jpg'),quality=95,clip=dict(x=0,y=0,width=1070,height=1070))


