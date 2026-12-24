from pathlib import Path
import sys,json
sys.path.insert(0,'.tmp/browser')
from playwright.sync_api import sync_playwright
check="""(list)=>{
 const items=[...list.children], n=items.length,m=Math.floor(n/2),rect=list.getBoundingClientRect(),cx=rect.x+rect.width/2
 const mobile=getComputedStyle(list).display!=='grid'
 const data=items.map(li=>{let b=li.querySelector('b'),r=b.getBoundingClientRect(), t=li.getBoundingClientRect();return [b.textContent,Math.round(r.x+r.width/2-cx),Math.round(r.y+r.height/2-rect.y),Math.round(t.y-rect.y)]})
 const ok=data.every(([,x,y],i)=> mobile ? !i||data[i-1][2]<y : i<m?x<0&&(!i||data[i-1][2]<y):i>=n-m?x>0&&(i===n-m||data[i-1][2]>y):data.every(d=>d[2]<=y))
 return {ok,mobile,data}
}"""
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 page=b.new_page(viewport={'width':1440,'height':960},reduced_motion='reduce')
 page.set_default_timeout(5000)
 page.on("pageerror",lambda e:print('pageerror',str(e)[:180]))
 page.route('https://**',lambda r:r.abort())
 page.goto(Path('live/index.html').resolve().as_uri()+'#live=bZbRdPnEto9')
 page.wait_for_selector('.tunes li')
 page.wait_for_timeout(420)
 print('initial',page.locator('.tunes').evaluate(check))
 page.locator('.star-score').screenshot(path='.tmp/ccw-live.png')
 print('ids',page.evaluate("""()=>livesData.filter(l=>l.setlist?.filter(x=>x.num).length===15).map(l=>[l.hash_id,l.name,l.setlist.find(x=>x.num).title])"""))
 if 'all' in sys.argv:
  for w in [1440,390]:
   page.set_viewport_size({'width':w,'height':960})
   page.wait_for_timeout(320)
   out=page.evaluate("""()=>{const check="""+check+"""
   let count=0,parts=0,errors=[],sizes=new Set()
   for(let l of livesData.filter(l=>l.setlist?.some(t=>t.num))){
    count++;LiveDrawer.open(l)
    let nums=[]
    for(let i=0;i<Math.max(1,document.querySelectorAll('.folio-parts [data-division]').length);i++){
     if(i)document.querySelector('.folio-parts [data-division="'+i+'"]').click()
     const result=check(document.querySelector('.tunes'))
     if(!result.ok||result.mobile!==(innerWidth<=760))errors.push([l.name,i,result])
     nums.push(...result.data.map(x=>x[0]));sizes.add(result.data.length);parts++
    }
    if(nums.join()!==l.setlist.filter(t=>t.num).map(t=>t.num.replace(/^M/,'')).join())errors.push([l.name,nums])
   }
   return [count,parts,[...sizes],errors.length,errors.slice(0,2)]}""")
   print(w,out)
 page.set_viewport_size({'width':1440,'height':960})
 page.goto(Path('index.html').resolve().as_uri())
 page.wait_for_selector('.osaka6')
 for show in ['ev20261204','zero','ev20251214','sixsecond']:
  btn=page.locator('[data-do="sixpart:1"]' if show=='sixsecond' else '[data-do="picklive:'+show+'"]')
  if btn.count():btn.first.evaluate('e=>e.click()')
  ol=page.locator('.osaka6 .recital-songs, .osaka6 .sequence').first
  for w in [1440,960,780,390]:
   page.set_viewport_size({'width':w,'height':960})
   page.wait_for_timeout(130)
   result=ol.evaluate(check)
   print(show,w,result if w==1440 or not result['ok'] else 'OK')
   if w in (1440,390) or show in ['ev20251214','sixsecond']:
    page.locator('.osaka6 .set-page,.osaka6 .recital').first.screenshot(path=f'.tmp/ccw-{show}-{w}.png',animations='disabled')
  page.set_viewport_size({'width':1440,'height':960})
 b.close()
