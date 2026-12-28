exec(open('.tmp/check.py',encoding='utf-8-sig').read().split('t.set_content')[0])
import random,math,os
from pathlib import Path
out=Path('outputs/Weibo-Wiji-V')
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
 box(x,y,w,k*h,f'<img style="width:{ {12:1190,15:1440,17:1024,18:970,19:2390}.get(f,1360)*k}px;margin-left:{-l*k}px;margin-top:{-u*k}px" src="/.tmp/{src}">','overflow:hidden;border:2px solid #ac906966;box-shadow:0 18px 45px #0009;filter:brightness(1.22)')
photo(0,0,1160,1010,'sixth-06','mask-image:radial-gradient(ellipse 61% 76% at 42% 0%,black,transparent 99%);opacity:.46')
for _ in range(1450):
 r=random.choice([2,3,4,6])
 box(random.randrange(3240),random.randrange(3240),r,r,'',f'background:#ffdfac;border-radius:50%;opacity:{random.random()*.65}')
gold='#dfc092'
def circle(d,style):
 box(1620-d/2,1620-d/2,d,d,'','border-radius:50%;'+style)
circle(1660,'background:url(/assets/moon.webp) center/105%;mix-blend-mode:screen;opacity:.86')
for d in [1570,1610,1740,1770,1900]:
 circle(d,'border:2px solid #ebc68e80')
for i in range(120):
 a=i*math.pi/60
 r=885
 box(1618+r*math.sin(a),1619-r*math.cos(a),4,24 if i%5==0 else 11,'',f'background:#e8be86;transform-origin:top;transform:rotate({i*3}deg)')
def star(x,y,z):
 box(x-z/2,y-z/2,z,z,'','background:#ffe2a9;clip-path:polygon(50% 0,58% 41%,100% 50%,58% 59%,50% 100%,42% 59%,0 50%,42% 41%)')
for i in range(12):
 a=i*math.pi/6
 star(1620+950*math.sin(a),1620-950*math.cos(a),94 if i%3==0 else 48)
circle(1380,'background:#0e0d11;box-shadow:0 0 75px #000;border:5px double #dfbd86')
photo(1015,1195,1210,850,'sixth-07','mask-image:radial-gradient(ellipse 53% 45%,black 74%,transparent 96%)')
circle(1340,'border:2px solid #ffdb9966')
label(1080,1140,1080,'Ave Mujica',140,'Reg')
box(1090,1730,1060,305,'','background:linear-gradient(transparent,#0e0d11 94%);mask-image:linear-gradient(90deg,transparent,black 15%,black 85%,transparent)')
label(1080,1850,1080,'唯鸡百科',155,space=24)

for x in [1430,1675]:
 box(x,2065,135,2,'','background:#ccb487')
star(1620,2066,49)
for size in [215,245,325]:
 box(540-size/2,313-size/2,size,size,'','border:2px solid #d3b68599;border-radius:50%')
box(446,219,188,188,'<img src="/favicon.ico">','background:#f1dfbb;padding:21px;border-radius:50%;box-shadow:0 0 75px #edb98440')
for x in [377,703]:star(x,313,46)
box(107,551,866,140,logo)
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

label(1330,29,300,'Live',111,'Reg')
star(1660,95,28)
label(1700,63,190,'演出',54,space=12,c=gold)
box(1150,164,940,467,'<img src="/.tmp/s19.png" style="width:944px;margin-top:-94px">','overflow:hidden;background:#0e0f11;border:2px solid #ac906966;box-shadow:0 18px 45px #0009;filter:brightness(1.14)')
head(2160,40,1080,'Interview','访谈')
crop(2360,304,700,18,44,314,882,835)
head(0,1160,656,'Discography','唱片目录')
crop(32,1450,590,17,160,247,825,817)
head(2584,1160,656,'Songs','曲目')
crop(2618,1450,590,12,42,98,1106,1138)
label(1130,3047,510,'Timeline',116,'Reg')
star(1680,3117,28)
label(1710,3080,343,'时间线',60,space=13,c=gold)
crop(1140,2620,960,10,61,342,1238,492)
crop(116,2325,820,'home',0,0,1360,805)
label(0,2886,1080,'avemujica.wiki',92,'Reg')
label(0,3020,1080,'nonrico.com',81,'Reg',3,gold)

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
for i in [0,1,2,3,4,5,7]:
 box(i%3*1080,i//3*1080,1080,1080,f'<img src="/outputs/Weibo-Wiji-IV/{i+1:02}.png">')
t.set_content(s)
t.evaluate('document.fonts.ready')
t.screenshot(path=str(out/'poster.png'))

t.set_content('<body style="margin:0"><img src="/outputs/Weibo-Wiji-V/poster.png"></body>')
t.evaluate("document.images[0].decode()")
for j in range(9):
 t.screenshot(path=str(out/f'{j+1:02}.png'),clip=dict(x=j%3*1080,y=j//3*1080,width=1080,height=1080))
t.set_content('<body style="margin:0;display:grid;grid-template-columns:repeat(3,350px);gap:10px;width:1070px">'+''.join(f'<img width=350 src="/outputs/Weibo-Wiji-V/{j+1:02}.png">' for j in range(9)))
t.screenshot(path=str(out/'preview.jpg'),quality=95,clip=dict(x=0,y=0,width=1070,height=1070))

