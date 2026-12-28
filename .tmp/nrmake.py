from pathlib import Path
s=Path('.tmp/wb5.py').read_text('utf-8-sig').replace('Wiji-IV','Wiji-V')
s=s[:s.index('head(0,2370')]+s[s.index('label(1130,3047'):]
s=s.replace("crop(2290,2325,820","crop(116,2325,820").replace('label(2160,2886','label(0,2886').replace('label(2160,3020','label(0,3020')
s=s.replace('t.set_viewport_size',"""
label(2420,2210,488,'Nonrico',122,'Reg')
star(2930,2283,25)
label(2960,2251,191,'弄李',55,space=12,c=gold)
def nr(i,x,y,w,h,l,u,a,total):
 k=w/a
 box(x,y,w,h,f'<img src="/.tmp/nr{i}.png" style="width:{total*k}px;margin-left:{-l*k}px;margin-top:{-u*k}px">','overflow:hidden;border:2px solid #ac906966;box-shadow:0 14px 32px #0009;filter:brightness(1.08)')
nr(1,2250,2398,900,432,42,385,1236,1331)
nr(2,2250,2855,511,193,0,0,1674,1674)
nr(3,2782,2855,368,193,0,0,1124,1124)
box(2460,3122,195,2,'','background:linear-gradient(90deg,transparent,#dabb8c)')
box(2745,3122,195,2,'','background:linear-gradient(90deg,#dabb8c,transparent)')
star(2700,3123,46)
t.set_viewport_size""")
Path('.tmp/wb6.py').write_text(s,'utf8')
exec(s)
exec(Path('.tmp/verify4.py').read_text('utf-8-sig').replace('Wiji-III','Wiji-V'))
for i in [1,2,3,4,5,6,8]:
 f=f'{i:02}.png'
 assert not ImageChops.difference(Image.open(d/f).convert('RGB'),Image.open(d.parent/'Weibo-Wiji-IV'/f).convert('RGB')).getbbox()
print('7 unchanged')
