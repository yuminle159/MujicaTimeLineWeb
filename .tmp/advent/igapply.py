import json,sys,csv,shutil,collections
from pathlib import Path
from xml.sax.saxutils import escape
from PIL import Image
sys.path.insert(0,'.')
from image_conversion import convert_image_files_to_webp
b=Path('.tmp/advent')
exec((b/'remove.py').read_text('utf-8-sig').split('names=')[0].replace('roselia-cleanup','adventus-ig'))
posts={json.loads(l)[2]:json.loads(l) for l in (b/'ig.jsonl').read_text('utf8').splitlines()}
adds=collections.defaultdict(list);files={};report=[]
for code,caption in (json.loads((b/'captions.json').read_text('utf-8-sig'))|json.loads((b/'capmore.json').read_text('utf-8-sig'))).items():
 a,day,_,_,urls=posts[code]
 short,credit=dict(zip('sasakirico_official takao_kanon watase_yuzuki mei_okada0519 akaneyonezawa.banu bang_dream_official_'.split(),zip('rico kanon wts okd akn bang'.split(),'Doloris Oblivionis Mortis Timoris Amoris bang_dream_info'.split())))[a]
 prefix='adventus' if day>='2024-12-15' else 'roseliasnrn'
 g=prefix+'_'+credit
 at=max(i for i,r in enumerate(old,1) if r[-1]==g)
 src=f'https://www.instagram.com/p/{code}/'
 assert all(r[4]!=src for r in old)
 for j,url in enumerate(urls,1):
  if not url or (code=='DDrAUEKBxP4' and j!=10) or (code=='DDwrxpuhXIX' and j==7):continue
  k=1
  while True:
   name=f'{prefix}_{short}{k:02}'
   if not Path('images',name+'.webp').exists() and name not in files:break
   k+=1
  p=b/(name+'.jpg')
  shutil.copyfile(b/f'{code}-{j}.jpg',p)
  convert_image_files_to_webp([p])
  out=p.with_suffix('.webp')
  with Image.open(out) as im:im.load();assert im.width<=1920
  if code=='DDmvDpozXEr' and j==1:
   out=Path('images/adventus_akn05.webp')
  elif code=='DDwrxpuhXIX' and j in (4,5):out=Path('images')/('adventus_bang04.webp' if j==4 else 'adventus_media02.webp')
  else: files[name]=out
  adds[at].append((old[at-1][0],'../images/'+out.name,credit,caption,src,'yes',g))
  report.append(['D2' if prefix=='adventus' else 'D1',day,out.name,src,j,'Instagram 原帖轮播图 '+str(j)])
assert files
expect=[]
for i,row in enumerate(old,1):
 expect.append(row);expect.extend(adds.get(i,[]))
def shift(m):
 n=int(m[2]);return m[1]+str(n+sum(len(v) for k,v in adds.items() if k<n))+'"'
exec('def xml'+(b/'apply.py').read_text('utf-8-sig').split('def xml')[1].split('tmp=b')[0])
tmp=b/'igupdated.xlsx'
with zipfile.ZipFile(backup) as z,zipfile.ZipFile(tmp,'w') as dest:
 for info in z.infolist():
  data=z.read(info)
  if info.filename=='xl/worksheets/sheet10.xml':
   s=data.decode()
   s=re.sub(r'( (?:r|ref)="[A-G]?)(\d+)"',shift,s).replace(f'A1:G{len(old)}"',f'A1:G{len(expect)}"')
   for at,rows in sorted(adds.items()):
    start=at+1+sum(len(v) for k,v in adds.items() if k<at)
    pos=s.index(f'<row r="{start+len(rows)}"')
    s=s[:pos]+''.join(xml(start+i,r) for i,r in enumerate(rows))+s[pos:]
   data=s.encode()
  dest.writestr(info,data)
assert read(tmp)==expect
assert orig==f.read_bytes()
for name,out in files.items():
 with (Path('images')/out.name).open('xb') as fp:fp.write(out.read_bytes())
assert orig==f.read_bytes()
os.replace(tmp,f)
print(backup)
with open('_reports/adventus-202412.csv','a',newline='',encoding='utf8') as fp:csv.writer(fp).writerows(report)
exec((b/'verify.py').read_text('utf-8-sig'))


