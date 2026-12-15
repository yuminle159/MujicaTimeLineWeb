import json,sys,zipfile,re,shutil,os,datetime,openpyxl,collections,csv
from pathlib import Path
from xml.sax.saxutils import escape
from PIL import Image
sys.path.insert(0,'.')
import generate_all as gen
from image_conversion import convert_image_files_to_webp
b=Path('.tmp/advent')
f=Path('_data/data.xlsx')
orig=f.read_bytes()
backup=Path('_backups')/('before-adventus-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S')+'.xlsx')
backup.write_bytes(orig)
print(backup,flush=True)
def read(p):return openpyxl.load_workbook(p,read_only=True,data_only=True)
w=read(backup)
names=[r[0] for r in w['lives'].values if 'Adventus' in str(r[0]) or 'Stille Nacht' in str(r[0])]
assert len(names)==2 and 'Roselia' in names[0]
old=list(w['backstage'].values)
assert all(r[0]==names[0] for r in old[72:75]) and sum(r[0] in names for r in old)==3
d=json.loads((b/'list.json').read_text('utf8'))
zh={int(i):c.replace('|','\n') for file in ['zh.txt','zh2.txt'] for i,c in [line.split(' ',1) for line in (b/file).read_text('utf-8-sig').splitlines() if line]}
for n,prefix,seq,day in [(8247,'roseliasnrn',[1,14],'14'),(8248,'adventus',[1,11,12,14],'15')]:
 url,imgs=json.loads((b/f'{n}.json').read_text())
 for k,j in enumerate(seq,1):
  name=prefix+f'_media{k:02}'
  p=b/(name+'.jpg')
  shutil.copyfile(b/f'{n}-{j}.jpg',p)
  if not p.with_suffix('.webp').exists():convert_image_files_to_webp([p])
  d.append([n,j,'2024-12-'+day,name,'Bushiroad Music',prefix+'_bushim',url,imgs[j-1]])
 zh[n]=names[n-8247]+' 演出现场\n摄影：ハタサトシ、関口佳代'
d.sort(key=lambda x:x[2][:10]>='2024-12-15')
rows=[(names[int(day[:10]>='2024-12-15')],'../images/'+s+'.webp',credit,zh[i],url,'yes',g) for i,j,day,s,credit,g,url,src in d]
split=sum(r[0]==names[0] for r in rows)
expect=old[:72]+rows[:split]+old[72:75]+rows[split:]+old[75:]
assert len(set(r[1] for r in rows))==len(rows)
with open('_reports/adventus-202412.csv','w',encoding='utf-8-sig',newline='') as fp:
 writer=csv.writer(fp);writer.writerow(['场次','日本时间','文件','来源','原帖图序或报道图片列表序号','下载地址'])
 for i,j,day,s,c,g,url,src in d:writer.writerow(['D1' if day[:10]<'2024-12-15' else 'D2',day,s+'.webp',url,j,src])
def shift(m):
 n=int(m[2]);return m[1]+str(n+(0 if n<73 else split if n<=75 else len(rows)))+'"'
def xml(n,vals):
 return f'<row r="{n}" spans="1:7">'+''.join(f'<c r="{k}{n}"'+({'C':' s="59"','D':' s="17"'}.get(k,''))+f' t="inlineStr"><is><t xml:space="preserve">{escape(v)}</t></is></c>' for k,v in zip('ABCDEFG',vals))+'</row>'
tmp=b/'updated.xlsx'
with zipfile.ZipFile(backup) as z,zipfile.ZipFile(tmp,'w') as dest:
 for info in z.infolist():
  data=z.read(info)
  if info.filename==w['backstage']._worksheet_path:
   s=data.decode()
   assert '<f>' not in s
   s=re.sub(r'( (?:r|ref)="[A-G]?)(\d+)"',shift,s).replace(f'A1:G{len(old)}"',f'A1:G{len(expect)}"')
   for start,group in [(73,rows[:split]),(76+split,rows[split:])]:
    pos=s.index(f'<row r="{start+len(group)}"')
    s=s[:pos]+''.join(xml(start+i,r) for i,r in enumerate(group))+s[pos:]
   data=s.encode()
  dest.writestr(info,data)
assert list(read(tmp)['backstage'].values)==expect
for r in rows:
 p=Path('images')/Path(r[1]).name
 src=b/p.name
 with Image.open(src) as im:im.load();assert im.width<=1920 and im.format=='WEBP'
 assert not p.exists() or p.read_bytes()==src.read_bytes()
assert orig==f.read_bytes()
for r in rows:
 p=Path('images')/Path(r[1]).name
 if not p.exists():
  with p.open('xb') as fp:fp.write((b/p.name).read_bytes())
assert orig==f.read_bytes()
os.replace(tmp,f)
print(split,len(rows)-split)
print(gen.generate_live(read(f)))

