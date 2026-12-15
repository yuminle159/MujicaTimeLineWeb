from pathlib import Path
import re,zipfile,datetime,openpyxl,os
b=Path('.tmp/advent')
f=Path('_data/data.xlsx')
orig=f.read_bytes()
backup=Path('_backups')/('before-roselia-cleanup-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S')+'.xlsx')
backup.write_bytes(orig)
def read(p):
 w=openpyxl.load_workbook(p,read_only=True)
 rows=list(w['backstage'].values)
 w.close()
 return rows
old=read(backup)
names=['roseliasnrn_'+k+'.webp' for k in ['bang02','bang03','media01','media02']]
assert [Path(r[1]).name for r in old[87:91]]==names
expect=old[:87]+old[91:]
tmp=b/'clean.xlsx'
def shift(m):
 n=int(m[2]);assert n not in range(88,92)
 return m[1]+str(n-4 if n>91 else n)+'"'
with zipfile.ZipFile(backup) as z,zipfile.ZipFile(tmp,'w') as dest:
 for info in z.infolist():
  data=z.read(info)
  if info.filename=='xl/worksheets/sheet10.xml':
   s=data.decode()
   s=s[:s.index('<row r="88"')]+s[s.index('<row r="92"'):]
   s=re.sub(r'( (?:r|ref)="[A-G]?)(\d+)"',shift,s).replace(f'A1:G{len(old)}"',f'A1:G{len(expect)}"')
   data=s.encode()
  dest.writestr(info,data)
assert read(tmp)==expect
assert orig==f.read_bytes()
os.replace(tmp,f)
print(backup)
csv=Path('_reports/adventus-202412.csv')
lines=csv.read_bytes().splitlines(keepends=True)
csv.write_bytes(b''.join(l for l in lines if not any(n.encode() in l for n in names)))
exec((b/'verify.py').read_text('utf-8-sig'))
for n in names:
 p=Path('images')/n
 assert n not in s and p.read_bytes()==(b/n).read_bytes()
 p.unlink()
