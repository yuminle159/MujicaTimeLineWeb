from pathlib import Path
import sys,json
sys.path.insert(0,'.tmp/browser')
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge',args=['--allow-file-access-from-files'])
 for ref in [True,False]:
  key='design' if ref else 'site'
  page=b.new_page(viewport={'width':1440,'height':960})
  page.set_default_timeout(6500)
  page.route('https://**',lambda r:r.abort())
  page.goto(Path('.tmp/ui-source/Wijipedia/index.html' if ref else 'live/index.html').resolve().as_uri()+('#first' if ref else '#live=bZbRdPnEto9'),wait_until='domcontentloaded')
  f=page.frame_locator('#chapter') if ref else page
  btn=f.locator('[data-live-theatre]').first
  btn.wait_for()
  page.wait_for_timeout(650)
  btn.evaluate('e=>e.click()')
  page.wait_for_timeout(670)
  f.locator('[data-act="2"]').click()
  page.mouse.move(0,0)
  dialog=f.locator('.mc-theatre .shared-live-mc-modal-container')
  dialog.evaluate('e=>e.ownerDocument.fonts.ready')
  page.wait_for_timeout(800)
  report=dialog.evaluate("""m=>{
   function read(el){if(!el)return null;const s=getComputedStyle(el);return Object.fromEntries(['color','text-shadow','-webkit-text-stroke','opacity','filter','font-size','font-weight','font-family','letter-spacing','line-height','paint-order','background-color','background-image','--speaker-glow'].map(k=>[k,s.getPropertyValue(k)]))}
   return {modal:read(m),body:read(m.querySelector('.shared-live-mc-modal-body')),cast:[1,2,3,4,5].map(i=>read(m.querySelector('.mc-cast .mc-c'+i))),jp:[1,2,3,4,5].map(i=>read(m.querySelector('.mc-col-jp .mc-c'+i))),cn:[1,2,3,4,5].map(i=>read(m.querySelector('.mc-col-cn .mc-c'+i))),heads:Array.from(m.querySelectorAll('.mc-col span')).slice(0,20).map(e=>[e.className,e.textContent])}
  }""")
  print(key,dialog.bounding_box(),report['jp'][0],report['cn'][1],flush=True)
  Path('.tmp/mc-'+key+'.json').write_text(json.dumps(report,ensure_ascii=False),encoding='utf8')
  if ref:first=report
  else:
   for k in report:
    if first[k]!=report[k]:print('difference',k)
   print('shadows',[x['text-shadow']if x else None for x in report['jp']])
  page.screenshot(path='.tmp/mc-'+key+'.png')
  page.close()
 b.close()
