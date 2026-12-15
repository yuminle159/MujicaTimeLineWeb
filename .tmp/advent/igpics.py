from pathlib import Path
import os,json,requests,concurrent.futures as cf
from PIL import Image,ImageDraw
os.chdir(Path(__file__).parent)
posts={json.loads(l)[2]:json.loads(l) for l in open('ig.jsonl',encoding='utf8')}
jobs=[]
for i,(a,day,code,cap,urls) in enumerate(posts.values()):
 print(i,a,day,code,len(urls),str(cap)[:80])
 for j,url in enumerate(urls,1):
  if url:jobs.append((f'{i}-{j}',code+'-'+str(j)+'.jpg',url))
def get(t):
 k,p,url=t
 if Path(p).exists():return
 try:
  r=requests.get(url,timeout=22,proxies={'https':'http://127.0.0.1:10808'})
  if r.ok:Path(p).write_bytes(r.content);return
 except:pass
 print('failed',k)
with cf.ThreadPoolExecutor(5) as pool:list(pool.map(get,jobs))
im=Image.new('RGB',(900,180*((len(jobs)+5)//6)));d=ImageDraw.Draw(im)
for i,(k,p,_) in enumerate(jobs):
 if not Path(p).exists():continue
 a=Image.open(p);a.thumbnail((149,158));x=i%6*150;y=i//6*180;im.paste(a,(x,y));d.text((x,y+158),k)
if jobs:im.save('igview.jpg',quality=92)
