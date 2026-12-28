exec(open('.tmp/check.py',encoding='utf-8-sig').read().split('t.set_content')[0])
t.set_content('<img width=200 src="/favicon.ico">')
t.screenshot(path='.tmp/icon.jpg',clip=dict(x=0,y=0,width=220,height=220))
for x in ['live','programs','gallery','interview','discography','timeline']:
 t.goto('http://127.0.0.1:8029/'+x+'/',wait_until='domcontentloaded')
 print(t.locator('body').inner_text()[:70].encode('unicode_escape'))
