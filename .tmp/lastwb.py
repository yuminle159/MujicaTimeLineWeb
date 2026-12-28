from pathlib import Path
p=Path('.tmp/makewb.py')
s=p.read_text('utf8').replace('596,714','596,424').replace("label(1080,1830","box(1090,1730,1060,305,'','background:linear-gradient(transparent,#0e0d11 94%);mask-image:linear-gradient(90deg,transparent,black 15%,black 85%,transparent)')\nlabel(1080,1850").replace('2280,2310,840','2300,2260,800').replace('1360,819','1360,805').replace('翻开那一晚的歌单与幕后照','回看当晚歌单与幕后照').replace('从第一首歌开始，按时间重温','从第一首歌开始回顾')
s=s[:s.index('box(2300,2890')]+"""
qr.clear()
qr.add_data('https://nonrico.com/')
qr.make_image(fill_color='#101115',back_color='#f8efda').save('.tmp/entry2.png')
label(2160,2750,1080,'长按识别二维码',39,space=6,c=gold)
for x,f,name in [(2470,'entry','avemujica.wiki'),(2930,'entry2','nonrico.com')]:
 box(x-122,2830,244,244,f'<img src="/.tmp/{f}.png">')
 label(x-220,3095,440,name,54,'Reg')
"""+s[s.index('t.set_viewport_size'):]
p.write_text(s,'utf8')
