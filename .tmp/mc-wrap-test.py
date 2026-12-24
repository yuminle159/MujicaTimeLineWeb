for w,h in [(1140,860),(1440,960),(1024,768),(820,900),(390,844),(360,740)]:
 page.set_viewport_size({'width':w,'height':h})
 page.wait_for_timeout(120)
 data=lines()
 print('viewport',w,'columns',data[0][1],'line widths', [x[2] for x in data])
 assert all(min(x[2])>50 for x in data)
 if w>=1140:assert len(data[0][2])==1
 assert jp.evaluate('e=>e.getBoundingClientRect().y===e.nextElementSibling.getBoundingClientRect().y')
 assert body.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
 if w in (1140,390):capture('after'+str(w))
 if w in (1140,390):
  for lang in ['jp','cn','both']:
   page.locator('.mc-theatre [data-lang="'+lang+'"]').click()
   assert body.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
   assert body.evaluate('e=>e.closest(".mc-theatre").dataset.reading')==lang
  for act in range(6):
   page.locator('.mc-theatre [data-act="'+str(act)+'"]').click()
   assert body.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
  page.locator('.mc-theatre [data-act="4"]').click()
print('PASS')
