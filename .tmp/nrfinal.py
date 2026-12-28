from pathlib import Path
s=Path('.tmp/nrmake.py').read_text('utf-8-sig').replace('900,432','900,500').replace('2855','2930').replace('3122','3180').replace('3123','3181')
s=s.replace("Path('.tmp/wb6.py')",'''s=s.replace("t.set_content(s)", """for i in [0,1,2,3,4,5,7]:
 box(i%3*1080,i//3*1080,1080,1080,f'<img src="/outputs/Weibo-Wiji-IV/{i+1:02}.png">')
t.set_content(s)""")
Path('.tmp/wb6.py')''')
exec(s)

