from pathlib import Path
s=Path('.tmp/wb9.py').read_text('utf8').replace('Wiji-VIII','Wiji-IX').replace('blur(26px) brightness(1.25)','blur(3.4px) brightness(.94)').replace('margin:-30px 0 0 -60px','margin:0 0 0 -70px').replace('box(460,194,160,160,mark)',"""box(185,0,710,330,'','background:radial-gradient(ellipse 50% 52% at 50% 39%,#cce9ffbb, #a4cae65e 46%,transparent 100%);mask-image:linear-gradient(black 50%,transparent 87%)')
box(460,49,160,160,mark)""")
s=s.replace('width:1200px;margin:0 0 0 -70px','width:1080px;margin:28px 0 0 0;mask-image:linear-gradient(transparent,black 2.8%)'); Path('.tmp/wb10.py').write_text(s,'utf8')
exec(s)
exec(Path('.tmp/verify4.py').read_text('utf-8-sig').replace('Wiji-III','Wiji-IX'))
for i in range(2,10):
 f=f'{i:02}.png'
 assert not ImageChops.difference(Image.open(d/f).convert('RGB'),Image.open(d.parent/'Weibo-Wiji-VIII'/f).convert('RGB')).getbbox()
print('8 unchanged')

