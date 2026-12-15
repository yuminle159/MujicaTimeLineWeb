import requests,re,concurrent.futures,json
from pathlib import Path
b=Path('.tmp/advent')
def get(u):return requests.get(u,proxies={'https':'http://127.0.0.1:10808'},timeout=20).content
for n in [8247]:
 u=f'https://prtimes.jp/main/html/rd/00000{n}.000014827.html'.replace('rd/','rd/p/')
 s=get(u).decode('utf8')
 (b/'pr1.html').write_text(s,'utf8');print(n,re.findall('<title>(.*?)</title>',s)[:1])
 if not ('Rosen Nacht' in s or n==8248):continue
 print(re.findall('.{0,12}(?:撮影|Photo|カメラマン).{0,65}',s)[:3])
 urls=list(dict.fromkeys(i.split('?')[0] for i in re.findall('<img[^>]*?src="([^"]+)',s) if f'/{n}/' in i))
 print(urls[:1])
 (b/f'{n}.json').write_text(json.dumps([u,urls]))
 def dl(t):
  j,url=t
  (b/f'{n}-{j}.jpg').write_bytes(get(url))
 with concurrent.futures.ThreadPoolExecutor(6) as pool:list(pool.map(dl,enumerate(urls,1)))
 if n!=8248:break

