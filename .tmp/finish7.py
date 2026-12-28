from pathlib import Path
s=Path('.tmp/wb7.py').read_text('utf8').replace('1190,162,860,20,95,0,1505,866','1225,151,790,20,95,0,1505,866').replace("head(2160,116","head(2160,116").replace("head(0,1160","s=s.rsplit('brightness(1.22)',1)[0]+'brightness(1.02)'+s.rsplit('brightness(1.22)',1)[1]\nhead(0,1160").replace('center/106%','center/111%').replace('a=i*math.pi/6','a=i*math.pi/6+(.057 if i in (4,10) else 0)').replace('1000,3060','1002,3140').replace('110,3110','110,3150').replace('725,2340','783,2340').replace('3110,947','3100,982')
Path('.tmp/wb7final.py').write_text(s,'utf8')
exec(s)
exec(Path('.tmp/verify4.py').read_text('utf-8-sig').replace('Wiji-III','Wiji-VI'))
