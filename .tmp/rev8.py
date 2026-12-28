from pathlib import Path
s=Path('.tmp/wb7final.py').read_text('utf8').replace('Wiji-VI','Wiji-VII')
s=s[:s.index('for size in')]+"""
mark='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="#000000" d="M27.51.26 A24 24 0 1 0 47.74 20.49 Q46.99 19.5 46.52 20.67 C44.62 29.22 37.5 34.44 29.54 34.44 C20.42 34.44 13.56 27.58 13.56 18.46 C13.56 10.5 18.78 3.38 27.33 1.48 Q28.5 1.01 27.51.26Z"/><path fill="#881144" d="M17.96 18.62 A12.14 12.14 0 1 1 29.38 30.04 Q28.99 29.94 29.43 29.52 C34.2 24.75 33.02 19.74 30.71 17.29 C28.26 14.98 23.25 13.8 18.48 18.57 Q18.06 19.01 17.96 18.62Z"/></svg>'
night=mark.replace('#000000','#f1dfbf').replace('#881144','#cc3867')
(out/'icon.svg').write_text(mark,'utf8')
(out/'icon-night.svg').write_text(night,'utf8')
box(397,161,286,286,night)
"""+s[s.index('box(107,551'):]
s=s.replace('t.set_content(s)','''for n in range(1,9):
 box(n%3*1080,n//3*1080,1080,1080,f'<img src="/outputs/Weibo-Wiji-VI/{n+1:02}.png">')
t.set_content(s)''')
s+="""
for f in ['icon','icon-night']:
 t.set_content('<body style="margin:0"><div style="width:1024px">'+(out/(f+'.svg')).read_text()+'</div></body>')
 t.screenshot(path=str(out/(f+'.png')),omit_background=True,clip=dict(x=0,y=0,width=1024,height=1024))
"""
Path('.tmp/wb8.py').write_text(s,'utf8')
exec(s)
exec(Path('.tmp/verify4.py').read_text('utf-8-sig').replace('Wiji-III','Wiji-VII'))
for f in ['icon','icon-night']:
 print(Image.open(out/(f+'.png')).getpixel((0,0)))
