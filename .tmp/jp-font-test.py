from pathlib import Path
import sys
from fontTools.ttLib import TTFont
sys.path.insert(0,'.tmp/browser')
from playwright.sync_api import sync_playwright
for kind in ('Ser','Zh'):
 codes=set().union(*(TTFont(f).getBestCmap().keys() for f in Path('theme').glob(kind+'.woff2')))
 print(kind,len(codes),sum(0x4e00<=x<=0x9fff for x in codes))
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 page=b.new_page(viewport={'width':1440,'height':960},reduced_motion='reduce')
 page.set_default_timeout(4000)
 page.route('https://**',lambda r:r.abort())
 cdp=page.context.new_cdp_session(page)
 cdp.send('DOM.enable');cdp.send('CSS.enable')
 def check(sel,limit=1):
  page.evaluate("document.fonts.ready")
  root=cdp.send("DOM.getDocument")['root']['nodeId']
  nodes=cdp.send("DOM.querySelectorAll",dict(nodeId=root,selector=sel))['nodeIds']
  for i,node in enumerate(nodes[:limit]):
   fonts=cdp.send("CSS.getPlatformFontsForNode",dict(nodeId=node))['fonts']
   if not fonts:continue
   print(sel,page.locator(sel).nth(i).text_content().strip()[:32],[(f['postScriptName'],f['isCustomFont'],f['glyphCount']) for f in fonts])
 import re
 page.on('pageerror',lambda e:print('ERROR',str(e)[:130]))
 def go(path,hash=''):
  page.goto(Path(path).resolve().as_uri()+hash,wait_until='domcontentloaded')
  page.wait_for_timeout(500)
  page.evaluate("document.fonts.ready")
 def song(title):
  h=re.search(r'name_jp: "'+title+r'",\s*hash_id: "(.*?)"',Path('songs/data.js').read_text(encoding='utf-8')).group(1)
  go('songs/index.html','#song='+h)
  page.wait_for_selector('.shared-song-title')
  check('.shared-song-title')
  check('.shared-song-title-cn')
  check('.shared-song-lyrics-row span:first-child',2)
  check('.shared-song-lyrics-row span:last-child',2)
  check('.shared-song-meta [lang=ja]',3)
 go('live/index.html','#live=bZbRdPnEto9')
 check('.tune-name',4)
 page.locator('[data-live-theatre]').first.evaluate('e=>e.click()')
 page.wait_for_timeout(330)
 page.locator('[data-act="2"]').click()
 page.wait_for_timeout(330)
 check('#mc-act-title')
 check('.mc-col-jp span',3)
 check('.mc-col-cn span',3)
 page.locator('.mc-theatre .shared-live-mc-modal-container').screenshot(path='.tmp/japanese-mc.png')
 song('残酷な天使のテーゼ')
 song('黒のバースデイ')
 go('songs/index.html')
 check('.cover-song-name',4)
 print('atlas',page.locator('.lyrics-atlas-trigger').count())
 page.locator('.lyrics-atlas-trigger').first.evaluate('e=>e.click()')
 page.wait_for_timeout(1300)
 check('.lyrics-atlas-dom-cloud [data-word]',3)
 page.locator('.lyrics-atlas-tabs [data-language=cn]').first.evaluate('e=>e.click()')
 page.wait_for_timeout(850)
 check('.lyrics-atlas-dom-cloud [data-word]',2)
 go('index.html')
 check('.recital-songs a>span',1)
 page.locator('[data-do="picklive:ev20251214"]').first.evaluate('e=>e.click()')
 page.wait_for_timeout(320)
 check('.piece-name',3)
 check('.six-lead',1)
 go('discography/index.html')
 check('.row-main h2',6)
 b.close()
