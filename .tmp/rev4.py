from pathlib import Path
s=Path('.tmp/wb3.py').read_text('utf-8-sig').replace('Wiji-II','Wiji-III')
s=s.replace('1360*k','{12:1190,15:1440,17:1024,18:970}.get(f,1360)*k').replace('width:{{12','width:{ {12')
s=s[:s.index('head(1080,71')]+"""
label(1330,29,300,'Live',111,'Reg')
star(1660,95,28)
label(1700,63,190,'演出',54,space=12,c=gold)
crop(1150,185,940,15,188,450,1064,504)
head(2160,40,1080,'Interview','访谈')
crop(2360,304,700,18,44,314,882,835)
head(0,1160,656,'Discography','唱片目录')
crop(32,1450,590,17,160,247,825,817)
head(2584,1160,656,'Songs','曲目')
crop(2618,1450,590,12,42,98,1106,1138)
"""+s[s.index('head(0,2370'):]
Path('.tmp/wb4.py').write_text(s,'utf8')
Path('.tmp/verify4.py').write_text(Path('.tmp/verifywb.py').read_text('utf-8-sig').replace('Wiji-II','Wiji-III'),'utf8')
exec(s)
