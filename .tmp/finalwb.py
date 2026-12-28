from pathlib import Path
p=Path('.tmp/makewb.py')
s=p.read_text('utf8').replace(',qrcode','')
s=s[:s.index('qr=qrcode')]+s[s.index('logo='):]
s=s[:s.index('qr.clear')]+"""
label(2160,2810,1080,'访问唯鸡百科',51,space=14,c=gold)
label(2160,2912,1080,'avemujica.wiki',88,'Reg')
label(2160,3030,1080,'nonrico.com',88,'Reg')
"""+s[s.index('t.set_viewport_size'):]
p.write_text(s,'utf8')
