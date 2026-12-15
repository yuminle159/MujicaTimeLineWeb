import requests,json,concurrent.futures as cf,sys,os
from pathlib import Path
os.chdir(Path(__file__).parent)
d=json.load(open('x.json',encoding='utf8'))
def get(t):
 i,j,u=t
 p=Path(f'{i}-{j}.jpg')
 if p.exists():return
 for size in ['orig','large']:
  try:
   r=requests.get(u+':'+size,proxies={'https':'http://127.0.0.1:10808'},timeout=18)
   if r.ok and r.content.startswith((b'\xff\xd8',b'\x89PNG')):
    p.write_bytes(r.content);return
  except:pass
 print('failed',p,flush=True)
with cf.ThreadPoolExecutor(9) as pool:list(pool.map(get,[(i,j,u) for i,(*_,urls) in enumerate(d.values()) if i in (list(map(int,sys.argv[1:])) or list(range(188))) for j,u in enumerate(urls,1)]))
