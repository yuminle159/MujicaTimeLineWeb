from pathlib import Path
from PIL import Image
from statistics import mean
orig=Path('D:/yumin/web/临时/网页UI更新')
for font in ['Ser.woff','Ser-extra.woff','Zh.woff','Reg.woff']:
 print(font,(orig/'assets/fonts'/font).read_bytes()==Path('theme',font).read_bytes())
imgs=[orig/'screenshots/desktop/13-interlude.png',Path('.tmp/mc-design.png'),Path('.tmp/mc-site.png')]
images=[Image.open(path).convert('RGB') for path in imgs]
def data(im,dx,y1=370,y2=739):
 return [im.getpixel((x+dx,y)) for y in range(y1,y2) for x in range(752,1127)]
for im,dx in zip(images,[0,0,-10]):
 px=data(im,dx)
 bright=[p for p in px if max(p)>100]
 print(len(bright), 'bright>205',sum(max(p)>205 for p in px),'mean color range',round(mean(max(p)-min(p) for p in bright),2))
print('same pixels %',sum(a==b for a,b in zip(data(images[1],0),data(images[2],-10)))*100/len(px))
html="""<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>1st LIVE 幕间 III · 台词对比</title><style>body{background:#0f1014;color:#ebd5b6;margin:15px auto;width:fit-content;font:15px/1.6 'Microsoft YaHei',sans-serif}main{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}section{border:1px solid #44392e}header{padding:12px 15px;color:#dfc799;border-bottom:1px solid #44392e}div{width:422px;height:376px;overflow:hidden;position:relative}img{width:1440px;position:absolute;top:-365px}p{margin:12px 18px;color:#c2bab1}h1{font-size:19px;font-weight:400;margin:18px}</style><h1>1st LIVE　幕间 III　·　双语模式</h1><main>"""
for i,(label,src) in enumerate(zip(['设计师交付的截图','设计师工程 · 本机 Edge','当前网站 · 本机 Edge'],imgs)):
 html+=f'<section><header>{label}</header><div><img src="{src.resolve().as_uri()}" style="left:-{720 if i<2 else 710}px"></div></section>'
html+='</main><p>三张图均按原始像素显示。为对齐文字，已将右侧对照图的取景向左移动 10 像素。</p></html>'
Path('.tmp/mc-compare.html').write_text(html,encoding='utf8')
import sys
sys.path.insert(0,'.tmp/browser')
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 page=b.new_page(viewport={'width':1350,'height':550})
 page.goto(Path('.tmp/mc-compare.html').resolve().as_uri())
 assert page.evaluate('Array.from(document.images).every(im=>im.naturalWidth===1440)')
 page.screenshot(path='.tmp/mc-compare.png',full_page=True)
 b.close()
