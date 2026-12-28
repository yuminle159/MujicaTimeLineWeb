from pathlib import Path
p=Path('.tmp/makewb.py')
s=p.read_text('utf-8-sig').replace('body{margin','body{height:3240px;width:3240px;margin').replace('940,940,1360,1360','1015,1195,1210,850').replace('border-radius:50%;mask-image:linear-gradient(transparent 5%,black 37%,black 54%,transparent 76%)','mask-image:radial-gradient(ellipse 53% 45%,black 74%,transparent 96%)').replace('crop(2635,1580,540,2,380,635,595,227)','crop(2635,1580,540,9,683,89,596,714)').replace('crop(2635,1810,540,3,68,390,800,211)','').replace('565,173','565,124').replace('2598','2630').replace('opacity:.62','opacity:.8').replace('1080,1080,\'sixth-06','1080,1080,\'sixth-06').replace('black,transparent 84%','black,transparent 69%')
s=s.split('t.evaluate("document.body')[0]+"""
for j in range(9):
 t.screenshot(path=str(out/f'{j+1:02}.png'),clip=dict(x=j%3*1080,y=j//3*1080,width=1080,height=1080))
t.set_content('<body style="margin:0;display:grid;grid-template-columns:repeat(3,350px);gap:10px;width:1070px">'+''.join(f'<img width=350 src="/outputs/Weibo-Wiji/{j+1:02}.png">' for j in range(9)))
t.screenshot(path=str(out/'preview.jpg'),quality=95,clip=dict(x=0,y=0,width=1070,height=1070))
"""
p.write_text(s,'utf8')
