from pathlib import Path
s=Path('.tmp/wb8.py').read_text('utf8').replace('Wiji-VII','Wiji-VIII')
s=s[:s.index('photo(0,0')]+"""box(0,0,1080,890,'<img src="/.tmp/cover8.webp" style="width:1200px;margin:-30px 0 0 -60px;filter:blur(26px) brightness(1.25)">','overflow:hidden;mask-image:linear-gradient(90deg,black 61%,transparent),linear-gradient(black 39%,#0003 62%,transparent 86%);mask-composite:intersect')
"""+s[s.index('for _ in range(1450)'):]
s=s.replace('397,161,286,286,night','460,194,160,160,mark').replace('107,551','107,528')
s=s.split("for f in ['icon','icon-night']")[0]
Path('.tmp/wb9.py').write_text(s,'utf8')
exec(s)
exec(Path('.tmp/verify4.py').read_text('utf-8-sig').replace('Wiji-III','Wiji-VIII'))
for i in range(2,10):
 f=f'{i:02}.png'
 assert not ImageChops.difference(Image.open(d/f).convert('RGB'),Image.open(d.parent/'Weibo-Wiji-VII'/f).convert('RGB')).getbbox()
print('8 unchanged')
