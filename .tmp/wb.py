import sys
sys.path.insert(0,'.tmp/wbdeps')
from playwright.sync_api import sync_playwright
p=sync_playwright().start()
b=p.chromium.launch(channel='msedge',args=['--no-sandbox'])
t=b.new_page(viewport=dict(width=1360,height=950))
t.goto('http://127.0.0.1:8029/',wait_until='domcontentloaded')
t.wait_for_timeout(850)
print(t.locator('body').inner_text()[:400])
print(t.evaluate("Array.from(document.links,a=>a.getAttribute('href')).slice(0,25)"))
t.screenshot(path='.tmp/home.jpg')
