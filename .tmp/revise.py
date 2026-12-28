from pathlib import Path
s=Path('.tmp/makewb.py').read_text('utf8')
s=s.replace("outputs/Weibo-Wiji","outputs/Weibo-Wiji-II")
s=s.replace("for _ in range(1450):","""photo(0,0,1160,1010,'sixth-06','mask-image:radial-gradient(ellipse 61% 76% at 42% 0%,black,transparent 99%);opacity:.46')
for _ in range(1450):""")
s=s[:s.index('label(1080,2040')]+"""
for x in [1430,1810]:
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
head(1080,71,1080,'Live','演出')
crop(1160,360,920,8,75,140,1210,287)
head(2160,92,1080,'Interview','访谈')
crop(2250,396,900,3,68,377,1224,563)
head(0,1262,656,'Discography','唱片目录')
crop(62,1580,536,5,175,398,807,484)
head(2584,1262,656,'Gallery','画廊')
crop(2642,1580,540,9,683,89,596,424)
head(0,2370,1080,'Programs','节目档案')
crop(85,2690,910,6,73,553,1216,413)
head(1080,2875,1080,'Timeline','时间线')
crop(1250,2620,740,0,113,410,565,124)
crop(2290,2325,820,'home',0,0,1360,805)
label(2160,2886,1080,'avemujica.wiki',92,'Reg')
label(2160,3020,1080,'nonrico.com',81,'Reg',3,gold)
"""+s[s.index('t.set_viewport_size'):]
Path('.tmp/wb2.py').write_text(s,'utf8')
exec(s)
