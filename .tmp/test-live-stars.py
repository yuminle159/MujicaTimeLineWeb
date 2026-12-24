from pathlib import Path
import sys,json
sys.path.insert(0,'.tmp/browser')
from playwright.sync_api import sync_playwright
before='before' in sys.argv
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 page=b.new_page(viewport={'width':1440,'height':940},reduced_motion='reduce')
 page.set_default_timeout(4000)
 page.route('https://**',lambda r:r.abort())
 page.goto(Path('live/index.html').resolve().as_uri()+'#live=pwKWf8XfWUh')
 page.wait_for_selector('.tunes li')
 page.wait_for_timeout(600)
 print(page.evaluate("()=>[document.querySelector('.tunes').innerText.slice(0,180),document.querySelectorAll('.tunes [data-live-song-index]').length]"))
 for w in [1440,870,390]:
  page.set_viewport_size({'width':w,'height':940})
  page.wait_for_timeout(260)
  dims=page.evaluate("""()=>[...document.querySelectorAll('.tunes li')].map(li=>['b','.tune-name','.star-pin'].map(s=>{let el=li.querySelector(s);if(!el||!el.offsetWidth&&el.getBoundingClientRect().width==0)return null;let r=el.getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(Math.round)}))""")
  f=Path(f'.tmp/star-size-{w}.json')
  if before:f.write_text(json.dumps(dims));continue
  print(w,'changes',[(i,t,u) for i,(t,u) in enumerate(zip(json.loads(f.read_text()),dims)) if t!=u][:3])
  print(page.evaluate("""()=>Array.from(document.querySelectorAll('.tunes button .star-pin')).filter(el=>el.getBoundingClientRect().width).map(el=>{let r=el.getBoundingClientRect(),target=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return target?.closest('button')===el.closest('button')?'ok':target?.className})"""))
 if before:b.close();sys.exit()
 exec(Path('.tmp/test-live-click.py').read_text(encoding='utf-8-sig'))
 b.close()
