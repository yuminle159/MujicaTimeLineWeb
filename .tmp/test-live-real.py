from pathlib import Path
import sys
sys.path.insert(0,'.tmp/browser')
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 for w in [1440,390]:
  page=b.new_page(viewport={'width':w,'height':850},has_touch=w==390,reduced_motion='reduce')
  page.set_default_timeout(5000)
  page.route('https://**',lambda r:r.abort())
  page.goto(Path('live/index.html').resolve().as_uri()+'#live=pwKWf8XfWUh')
  star=page.locator('.tunes button .star-pin').last
  star.wait_for()
  title=star.locator('..').locator('.tune-name').inner_text()
  if w==390:star.tap()
  else:star.click()
  modal=page.locator('.shared-song-modal-overlay.open')
  modal.wait_for()
  print(w,title,modal.inner_text()[:55])
  assert title in modal.inner_text()
  page.close()
 b.close()
