from pathlib import Path
import sys
sys.path.insert(0,'.tmp/browser')
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 page=b.new_page(viewport={'width':1440,'height':960},reduced_motion='reduce')
 page.set_default_timeout(5000)
 page.route('https://**',lambda r:r.abort())
 page.goto(Path('live/index.html').resolve().as_uri()+'#live=ouGBqqrLUX6')
 page.wait_for_selector('.tunes li')
 page.wait_for_timeout(500)
 page.locator('.concert-part').evaluate('n=>n.scrollIntoView()')
 page.wait_for_timeout(250)
 def snap(name):
  box=page.locator('.concert-part').bounding_box()
  box['height']=page.locator('.tunes .end-note').bounding_box()['y']+page.locator('.tunes .end-note').bounding_box()['height']-box['y']+14
  page.screenshot(path='.tmp/ccw-veritas-'+name+'.png',clip=box)
 snap('1')
 page.locator('[data-division="1"]').click()
 page.wait_for_timeout(270)
 page.locator('.concert-part').evaluate('n=>n.scrollIntoView()')
 page.wait_for_timeout(150)
 box=page.locator('.concert-part').bounding_box()
 box['height']=page.locator('.star-score').bounding_box()['y']+page.locator('.star-score').bounding_box()['height']-box['y']+8
 page.screenshot(path='.tmp/ccw-veritas-2.png',clip=box)
 page.locator('[data-division="0"]').click()
 page.wait_for_timeout(300)
 exec(Path('.tmp/test-live-click.py').read_text(encoding='utf-8-sig'))
 b.close()
