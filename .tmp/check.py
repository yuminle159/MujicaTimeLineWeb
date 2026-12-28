exec(open('.tmp/take.py',encoding='utf-8-sig').read().split('pages=')[0])
t.goto('http://127.0.0.1:8029/robots.txt')
t.set_content('<body style="background:#101115;margin:0">'+''.join(f'<img width=440 src="/{x}">' for x in ['.tmp/home.jpg']+[f'.tmp/s{i}.png' for i in range(9)]+['assets/moon.webp','assets/site/7th1_bang01-band.webp']))
t.screenshot(path='.tmp/grid.jpg',full_page=True)
