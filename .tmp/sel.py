exec(open('.tmp/check.py',encoding='utf-8-sig').read().split('t.set_content')[0])
import glob
a=[x.replace('\\','/') for x in glob.glob('assets/site/*') if any(z in x for z in ['group','band','seated','tiers','spotlight','sixth-0'])]
t.set_content('<body style="background:#101115;margin:0;color:white">'+''.join(f'<div style="display:inline-block"><img style="object-fit:contain" width=215 height=130 src="/{x}"><br>{i}</div>' for i,x in enumerate(a)))
print(list(enumerate(a)))
t.screenshot(path='.tmp/stage.jpg',full_page=True)
