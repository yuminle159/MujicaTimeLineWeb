import sys,subprocess,io,os,re,time,json,logging
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont,woff2
from fontTools.varLib.instancer import instantiateVariableFont
from collections import Counter
logging.disable(logging.WARNING)
class Brotli:
 MODE_FONT=2
 MODE_TEXT=1
 @staticmethod
 def compress(data,mode):
  return subprocess.run([str(Path('.tmp/browser/playwright/driver/node.exe').resolve()),'-e',"const z=require('zlib');process.stdout.write(z.brotliCompressSync(require('fs').readFileSync(0),{params:{[z.constants.BROTLI_PARAM_MODE]:"+str(mode)+"}}))"],input=data,stdout=subprocess.PIPE,check=True).stdout
woff2.haveBrotli=True
woff2.brotli=Brotli
out=Path('.tmp/fontbench')
out.mkdir(exist_ok=True)
def han(ch):return '\u3400'<=ch<='\u9fff' or '\uf900'<=ch<='\ufaff' or '\U00020000'<=ch<='\U000323af'
old={chr(c) for f in Path('theme').glob('Ser*.woff') for c in TTFont(f).getBestCmap()}
sources=[Path('index.html'),*Path('js').glob('*.js'),*Path('.').glob('*.js'),*Path('interview/articles').glob('*.js')]
for d in 'songs discography timeline live gallery programs interview upcoming'.split():
 sources.extend(Path(d).glob('*.js'))
 sources.append(Path(d)/'index.html')
text=''.join(p.read_text('utf-8-sig') for p in sources)
chars=old|{c for c in text if han(c) or '\u3000'<=c<='\u30ff' or '\uff01'<=c<='\uffef' or '\u2010'<=c<='\u203f'}
freq=[c for c,_ in Counter(c for c in text if han(c)).most_common()]
print('all',len(chars),len(freq))
def save(f,cs,name):
 start=time.monotonic()
 t=TTFont(f,recalcTimestamp=False)
 opt=subset.Options()
 opt.hinting=False
 sub=subset.Subsetter(options=opt)
 sub.populate(unicodes={ord(c) for c in cs})
 sub.subset(t)
 if 'fvar' in t:instantiateVariableFont(t,{'wght':400},inplace=True)
 assert 'fvar' not in t
 t.flavor='woff2'
 dest=out/(name+'.woff2')
 t.save(dest)
 print(name,len(t.getBestCmap()),sum(han(chr(c)) for c in t.getBestCmap()),dest.stat().st_size,round(time.monotonic()-start,1),flush=True)
def run(kind):
 f=Path(os.environ['windir'])/'Fonts'/('Noto'+kind+'SC-VF.ttf')
 if 'main' in sys.argv:
  save(f,chars,kind+'All')
  more=[c for c in bytes([x for x in []]).decode()]
  more=[c for c in b''.join(bytes([i,j]) for i in range(176,216) for j in range(161,255)).decode('gb2312','ignore') if c not in chars and han(c)]
  save(f,more[:100],kind+'Add100')
  save(f,more[:10],kind+'Add10')
 if 'split' in sys.argv:
  home=set((out/'home.txt').read_text('utf-8'))
  top={c for c in chars if not han(c)} | (home & chars)
  for c in freq:
   if len([k for k in top if han(k)])>=650:break
   top.add(c)
  if kind=='Serif':(out/'top.txt').write_text(''.join(sorted(top)),encoding='utf-8')
  save(f,top,kind+'Home')
  save(f,chars-top,kind+'More')
if __name__=='__main__':
 from concurrent.futures import ProcessPoolExecutor
 with ProcessPoolExecutor(2) as pool:list(pool.map(run,['Serif','Sans']))

