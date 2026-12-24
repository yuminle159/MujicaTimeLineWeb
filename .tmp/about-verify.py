from pathlib import Path
import re,sys
sys.path.insert(0,'.tmp/browser')
from playwright.sync_api import sync_playwright
paths=[Path(folder)/'index.html' for folder in ['.','songs','discography','live','timeline','gallery','programs','interview','upcoming']]
if 'apply' in sys.argv:
 p=Path('js/site.js')
 data=p.read_bytes()
 for a,b in [("'原站 · '+action","action"),("'原站'+(","("),("'原站检索'","'站内检索'"),("原站","")]:
  data=data.replace(a.encode(),b.encode())
 p.write_bytes(data)
 for p in paths:
  new,n=re.subn(rb'js/site\.js\?v=\d+',b'js/site.js?v=20261224150618',p.read_bytes())
  assert n==1
  p.write_bytes(new)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge')
 page=b.new_page(reduced_motion='reduce')
 page.route('https://**',lambda r:r.abort())
 page.set_default_timeout(4000)
 page.on('pageerror',lambda e:print('error',e))
 for i,(f,w) in enumerate([(paths[0],1220),(paths[0],390)]):
  page.set_viewport_size({'width':w,'height':850})
  page.goto(f.resolve().as_uri(),wait_until='domcontentloaded')
  page.locator('[data-do="about"]').first.click()
  box=page.locator('dialog[open] .about')
  box.wait_for()
  assert box.locator('a').get_attribute('href')=='https://avemujica.wiki/'
  assert '原站' not in box.inner_text() and '快照' not in box.inner_text()
  assert box.evaluate('e=>e.scrollWidth<=e.clientWidth')
  print(f,w,box.inner_text())
  page.locator('dialog[open]').screenshot(path=f'.tmp/about-{w}.png')
 b.close()

