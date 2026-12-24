import sys
from pathlib import Path
sys.path.insert(0,'.tmp/browser')
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 page=b.new_page(viewport={'width':1180,'height':866},reduced_motion='reduce')
 page.set_default_timeout(4500)
 page.route('https://**',lambda r:r.abort())
 page.goto(Path('songs/index.html').resolve().as_uri()+'#song=hDO89gBUDsA')
 dlg=page.locator('.shared-song-modal-overlay.open .shared-song-modal')
 dlg.wait_for()
 page.evaluate('document.fonts.ready')
 page.wait_for_timeout(500)
 close=page.locator('.shared-song-modal-close')
 left=page.locator('.shared-song-modal-left')
 turn=page.locator('.shared-song-turn').first
 def stats():
  print(page.evaluate("""()=>Object.fromEntries(['.shared-song-modal','.shared-song-modal-left','.shared-song-modal-right','.shared-song-appearances','.shared-song-cd:last-child','.shared-song-turn','.shared-song-modal-close'].map(s=>{let e=document.querySelector(s),cs=getComputedStyle(e),r=e.getBoundingClientRect();return [s,[r.x,r.y,r.width,r.height,e.scrollHeight,cs.overflowY,cs.maskImage,cs.scrollbarWidth]]}))"""))
 def bottom():
  left.evaluate('el=>el.scrollTop=el.scrollHeight')
  page.wait_for_timeout(160)
 def capture(name):
  r=dlg.bounding_box()
  page.screenshot(path='.tmp/corner-'+name+'.png',clip={'x':r['x'],'y':r['y']+r['height']-295,'width':342,'height':298})
 def capclose():
  close.hover()
  page.wait_for_timeout(350)
  r=close.bounding_box()
  page.screenshot(path='.tmp/corner-close.png',clip={'x':r['x']-60,'y':max(r['y']-40,0),'width':140,'height':123})
 stats()
 capclose()
 capture('open')
 bottom()
 stats()
 capture('end')
 if 'test' in sys.argv:exec(Path('.tmp/song-corner-check.py').read_text(encoding='utf-8-sig'))
 b.close()
