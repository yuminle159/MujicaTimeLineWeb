import requests,re
from pathlib import Path
b=Path('.tmp/advent')
u='https://prtimes.jp/main/html/rd/p/000008248.000014827.html'
r=requests.get(u,proxies={'https':'http://127.0.0.1:10808'})
s=r.content.decode('utf8')
(b/'pr.html').write_text(s,'utf8')
print(r.status_code,re.sub('<[^>]+>','',s[s.find('Adventus',s.find('<body')):])[:500])
print([i[:110] for i in re.findall('<img[^>]*?src="([^"]+)',s)][:12])
