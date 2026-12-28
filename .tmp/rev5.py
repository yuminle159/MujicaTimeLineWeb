from pathlib import Path
s=Path('.tmp/wb4.py').read_text('utf-8-sig').replace('Wiji-III','Wiji-IV').replace('18:970','18:970,19:2390').replace('crop(1150,185,940,15,188,450,1064,504)',"""box(1150,164,940,467,'<img src="/.tmp/s19.png" style="width:944px;margin-top:-94px">','overflow:hidden;background:#0e0f11;border:2px solid #ac906966;box-shadow:0 18px 45px #0009;filter:brightness(1.14)')""")
Path('.tmp/wb5.py').write_text(s,'utf8')
exec(s)
exec(Path('.tmp/verify4.py').read_text('utf-8-sig').replace('Wiji-III','Wiji-IV'))
for i in [1,3,4,5,6,7,8,9]:
 a=Image.open(d/f'{i:02}.png')
 assert not ImageChops.difference(a.convert('RGB'),Image.open(d.parent/'Weibo-Wiji-III'/a.filename.split(chr(92))[-1]).convert('RGB')).getbbox()
print('8 unchanged')
