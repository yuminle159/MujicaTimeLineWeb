import json,sys,shutil,hashlib,concurrent.futures as cf
from pathlib import Path
sys.path.insert(0,'.')
from image_conversion import convert_image_files_to_webp
b=Path('.tmp/advent')
d=list(json.loads((b/'x.json').read_text('utf8')).items())
out=[];counts={};seen={}
for i in map(int,'17 16 15 33 32 51 50 49 71 70 69 93 92 91 162 166 161 14 12 7 1 0 11 10 9 8 31 30 29 28 27 26 25 48 47 45 44 43 42 41 68 67 66 52 65 64 63 62 61 60 59 90 89 88 86 85 80 74 73 82 81 145 141 134 124 107 105 100'.split()):
 id,(a,date,c,urls)=d[i]
 prefix='roseliasnrn' if date[:10]<'2024-12-15' else 'adventus'
 short,credit=next(k.split() for t,k in zip([19,36,52,73,96,188],['rico Doloris','kanon Oblivionis','wts Mortis','okd Timoris','akn Amoris','bang bang_dream_info']) if i<t)
 g=prefix+'_'+credit+('_预告' if i in [17,51,71,70,93,162,31,68,90] else '_花篮' if i in [11,10,9,8,27,26,25,44,43,42,41,65,64,63,62,61,60,59,82,81] else '')
 for j,url in enumerate(urls,1):
  p=b/f'{i}-{j}.jpg'
  h=hashlib.sha256(p.read_bytes()).hexdigest()
  k=prefix+'_'+short
  if h not in seen:
   counts[k]=counts.get(k,0)+1
   seen[h]=k+str(counts[k]).zfill(2)
   shutil.copyfile(p,b/(seen[h]+'.jpg'))
  out.append([i,j,date,seen[h],credit,g,f'https://x.com/{a}/status/{id}',url])
(b/'list.json').write_text(json.dumps(out,ensure_ascii=False),'utf8')
def conv(s):
 if not (b/(s+'.webp')).exists():convert_image_files_to_webp([b/(s+'.jpg')])
with cf.ThreadPoolExecutor(5) as pool:list(pool.map(conv,seen.values()))
