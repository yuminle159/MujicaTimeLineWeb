from pathlib import Path
import sys
sys.path.insert(0,'.tmp/browser')
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 page=b.new_page(viewport={'width':1440,'height':960},reduced_motion='reduce')
 page.set_default_timeout(5500)
 page.route('https://**',lambda r:r.abort())
 page.on('pageerror',lambda err:print('ERROR',err))
 body=page.locator('.mc-theatre .shared-live-mc-modal-body')
 def start(key,act):
  page.goto(Path('live/index.html').resolve().as_uri()+'#live='+key)
  page.locator('[data-live-theatre]').first.click()
  page.locator('[data-act="'+str(act-1)+'"]').click()
  page.mouse.move(0,0)
  page.evaluate('document.fonts.ready')
  page.wait_for_timeout(320)
 def shot(name):
  r=body.bounding_box()
  page.screenshot(path='.tmp/mc-tint-'+name+'.png',clip={'x':r['x'],'y':r['y'],'width':r['width'],'height':min(r['height'],420)})
 def verify():
  print(body.evaluate("""e=>Array.from(new Set([...e.querySelectorAll('span[class^="mc-c"]')].map(s=>getComputedStyle(s).color)))"""))
  assert body.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
 start('bZbRdPnEto9',3)
 if 'final' not in sys.argv:
  shot('before')
  page.add_style_tag(content=Path('.tmp/mc-tint.css').read_text(encoding='utf-8-sig'))
 else:exec(Path('.tmp/mc-tint-test.py').read_text(encoding='utf-8-sig'))
 verify()
 shot('after')
 page.locator('[data-act="1"]').click()
 page.wait_for_timeout(280)
 shot('chorus')
 verify()
 b.close()
