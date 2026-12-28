pages=['timeline/','live/','gallery/','interview/','songs/#song=iMBAe0PzTYV','discography/','programs/','upcoming/','live/#live=55U3JgpFudO']
def snap(i,url):
 t.goto('http://127.0.0.1:8029/'+url,wait_until='domcontentloaded')
 t.wait_for_timeout(650)
 t.evaluate('document.fonts.ready')
 t.screenshot(path=f'.tmp/s{i}.png',timeout=8000)
for i,url in enumerate(pages):snap(i,url)
