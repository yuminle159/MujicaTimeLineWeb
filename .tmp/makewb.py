exec(open('.tmp/check.py',encoding='utf-8-sig').read().split('t.set_content')[0])
import random,math,os
from pathlib import Path
out=Path('outputs/Weibo-Wiji')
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
 box(x,y,w,k*h,f'<img style="width:{1360*k}px;margin-left:{-l*k}px;margin-top:{-u*k}px" src="/.tmp/{src}">','overflow:hidden;border:2px solid #ac906966;box-shadow:0 18px 45px #0009;filter:brightness(1.22)')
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
label(1080,2040,1080,'avemujica.wiki',59,'Reg',6,gold)
photo(0,0,1080,1080,'sixth-06','mask-image:linear-gradient(black,transparent 69%);opacity:.8')
box(0,0,1080,1080,'','background:linear-gradient(90deg,transparent 70%,#101015)')
box(130,450,820,140,logo)
label(0,637,1080,'唯鸡百科',122,space=24)
label(0,826,1080,'Ave Mujica 非官方中文资料站',47,'Reg,Ser,SimSun',4,gold)
def head(x,y,w,en,cn,desc):
 label(x,y,w,en,107,'Reg')
 label(x,y+140,w,cn,59,space=11,c=gold)
 label(x,y+235,w,desc,35,space=3)
head(1080,68,1080,'Live','演出档案','回看当晚歌单与幕后照')
crop(1160,414,920,8,75,140,1210,287)
head(2160,78,1080,'Interview','访谈','读她们聊排练、创作和舞台')
crop(2250,437,900,3,68,377,1224,563)
head(0,1210,656,'Records','唱片目录','从一张唱片找到一首歌')
crop(68,1580,536,5,175,398,807,484)
head(2584,1210,656,'Gallery','画廊','按成员翻找合照')
crop(2635,1580,540,9,683,89,596,424)

head(0,2340,1080,'Programs','节目档案','找找五个人一起上的节目')
crop(85,2700,910,6,73,553,1216,413)
head(1080,2850,1080,'Timeline','时间线','从第一首歌开始回顾')
crop(1250,2630,740,0,113,410,565,124)
crop(2300,2260,800,'home',0,0,1360,805)


label(2160,2810,1080,'访问唯鸡百科',51,space=14,c=gold)
label(2160,2912,1080,'avemujica.wiki',88,'Reg')
label(2160,3030,1080,'nonrico.com',88,'Reg')
t.set_viewport_size(dict(width=3240,height=3240))
t.set_content(s)
t.evaluate('document.fonts.ready')
t.screenshot(path=str(out/'poster.png'))

for j in range(9):
 t.screenshot(path=str(out/f'{j+1:02}.png'),clip=dict(x=j%3*1080,y=j//3*1080,width=1080,height=1080))
t.set_content('<body style="margin:0;display:grid;grid-template-columns:repeat(3,350px);gap:10px;width:1070px">'+''.join(f'<img width=350 src="/outputs/Weibo-Wiji/{j+1:02}.png">' for j in range(9)))
t.screenshot(path=str(out/'preview.jpg'),quality=95,clip=dict(x=0,y=0,width=1070,height=1070))
