page.evaluate("()=>{window.testSongs=[];window.SongModal.open=i=>window.testSongs.push(i)}")
for w in [390,1440]:
 page.set_viewport_size({'width':w,'height':940})
 page.emulate_media(reduced_motion='no-preference')
 page.wait_for_timeout(720)
 for side in ['score-left','score-right']:
  btn=page.locator('.tunes .'+side+' button').first
  star=btn.locator('.star-pin')
  idx=int(btn.get_attribute('data-live-song-index'))
  for hit in [star,btn.locator('.tune-name')]:
   r=hit.bounding_box()
   x,y=r['x']+r['width']/2,r['y']+r['height']/2
   page.mouse.move(x,y)
   page.wait_for_timeout(320)
   style=star.evaluate("el=>{let s=getComputedStyle(el);return [s.transform,s.color,s.transitionDuration]}")
   print(w,side,style,flush=True)
   assert '1.35' in style[0] and style[1]=='rgb(255, 244, 196)' and '0.24s' in style[2]
   page.mouse.click(x,y)
   assert page.evaluate("testSongs.splice(0)")==[idx]
  page.mouse.move(2,2)
  page.keyboard.press('Tab')
  page.keyboard.press('Shift+Tab')
  page.wait_for_timeout(330)
  assert btn.evaluate("b=>b.matches(':focus-visible') && getComputedStyle(b.querySelector('svg')).transform.includes('1.35')")
  page.keyboard.press('Enter')
  assert page.evaluate("testSongs.splice(0)")==[idx]
  btn.evaluate('b=>b.blur()')
print('PASS')
