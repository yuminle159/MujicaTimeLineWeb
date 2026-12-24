from pathlib import Path
import sys,re,json,mimetypes
from urllib.parse import urlparse,unquote
sys.path.insert(0,'.tmp/browser')
from playwright.sync_api import sync_playwright
out=Path('.tmp/fontbench')
home=set()
mode=sys.argv[1]
css=Path('theme/fonts.css').read_text('utf-8')
if mode!='orig':
 css='\n'.join(line for line in css.splitlines() if not re.search(r'font-family:(Ser|Zh);',line))
 for family,kind in [('Ser','Serif'),('Zh','Sans')]:
  if mode=='all': blocks=[('All','')]
  else:
   top=(out/'top.txt').read_text('utf8')
   blocks=[('More',''),('Home','unicode-range:'+','.join('U+%04X'%ord(c) for c in top)+';')]
  for name,extra in blocks:
   css+='@font-face{font-family:'+family+';src:url('+kind+name+'.woff2) format("woff2");font-display:swap;'+extra+'}\n'
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 page=b.new_page(viewport={'width':1440,'height':960},reduced_motion='reduce')
 page.set_default_timeout(5000)
 page.on("pageerror",lambda e:print('error',str(e)[:100]))
 used={}
 def serve(r):
  u=urlparse(r.request.url)
  if u.hostname!='site.test':return r.abort()
  f=Path(unquote(u.path.lstrip('/')))
  if f.as_posix()=='theme/fonts.css':return r.fulfill(content_type='text/css',body=css)
  if f.suffix=='.woff2':f=out/f.name
  if f.suffix in ('.woff','.woff2'):used[f.name]=f.stat().st_size
  if not f.is_file():return r.abort()
  return r.fulfill(path=str(f))
 page.route('**/*',serve)
 for url in (['index.html'] if mode=='orig' else ['index.html','live/index.html#live=bZbRdPnEto9','songs/index.html']):
  used.clear()
  page.goto('http://site.test/'+url,wait_until='domcontentloaded')
  page.wait_for_selector('.osaka6' if url=='index.html' else '.tunes' if url.startswith('live') else '.song-kind')
  page.wait_for_timeout(520)
  page.evaluate('document.fonts.ready')
  print(mode,url,used,sum(used.values()),page.evaluate("Array.from(document.fonts).filter(x=>x.status==='error').length"))
  if url=='index.html' and mode=='orig':
   for w in [1440,390]:
    page.set_viewport_size({'width':w,'height':920})
    page.wait_for_timeout(320)
    home.update(page.evaluate("document.body.innerText"))
   (out/'home.txt').write_text(''.join(sorted(home)),encoding='utf8')
   print('home unique han',len([c for c in home if '\u3400'<=c<='\u9fff']))
 b.close()
