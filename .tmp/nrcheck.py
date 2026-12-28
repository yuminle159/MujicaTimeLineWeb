exec(open('.tmp/check.py',encoding='utf-8-sig').read().split('t.set_content')[0])
t.set_content('<body style="background:#222;margin:0"><img width=650 style="float:left" src="/.tmp/nr1.png"><img width=700 src="/.tmp/nr2.png"><img width=700 src="/.tmp/nr3.png">')
t.screenshot(path='.tmp/nrs.jpg',clip=dict(x=0,y=0,width=1360,height=650))
