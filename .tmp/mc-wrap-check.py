from pathlib import Path
import sys
sys.path.insert(0,'.tmp/browser')
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 page=b.new_page(viewport={'width':1140,'height':860},reduced_motion='reduce')
 page.set_default_timeout(4500)
 page.route('https://**',lambda r:r.abort())
 page.goto(Path('live/index.html').resolve().as_uri()+'#live=55U3JgpFudO')
 page.locator('[data-live-theatre]').first.click()
 page.locator('.mc-theatre [data-act="4"]').click()
 page.evaluate('document.fonts.ready')
 page.wait_for_timeout(350)
 jp=page.locator('.mc-col-jp').filter(has_text='今が一番古くて').first
 body=page.locator('.mc-theatre .shared-live-mc-modal-body')
 def lines():
  return jp.evaluate("""e=>[e,e.nextElementSibling,e.nextElementSibling.nextElementSibling.nextElementSibling.nextElementSibling].map(c=>{
    let s=c.querySelector('span'), range=new Range();range.selectNodeContents(s);
    let rects=Array.from(range.getClientRects()).map(r=>Math.round(r.width));
    let prev=c.style.whiteSpace;c.style.whiteSpace='nowrap';let width=range.getBoundingClientRect().width;c.style.whiteSpace=prev;
    return [c.textContent,c.clientWidth,rects,width,c.offsetHeight]})""")
 def capture(name):
  jp.evaluate("e=>e.closest('.shared-live-mc-modal-body').scrollBy(0,e.getBoundingClientRect().top-e.closest('.shared-live-mc-modal-body').getBoundingClientRect().top-66)")
  page.wait_for_timeout(130)
  r=body.bounding_box()
  page.screenshot(path='.tmp/mc-wrap-'+name+'.png',clip={**r,'height':min(285,r['height'])})
 print('initial',lines(),body.evaluate("e=>[e.clientWidth,e.offsetWidth,getComputedStyle(e).padding,e.firstElementChild.outerHTML.slice(0,180)]"))
 if 'test' not in sys.argv:
  capture('before')
  style=page.add_style_tag(content='.mc-theatre .mc-col{text-wrap:balance}')
  for padding in [5,3,2.5,2,1.5]:
   body.evaluate("(e,v)=>e.style.paddingInline=v+'%'",padding)
   print(padding,lines())
   if padding in [5,2]:capture(str(padding))
 else:exec(Path('.tmp/mc-wrap-test.py').read_text(encoding='utf-8-sig'))
 b.close()
