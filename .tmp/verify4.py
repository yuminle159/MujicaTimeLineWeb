from PIL import Image,ImageChops
from pathlib import Path
from zipfile import ZipFile
d=Path('outputs/Weibo-Wiji-III')
full=Image.open(d/'poster.png').convert('RGB')
with ZipFile(d.with_suffix('.zip'),'w') as z:
 for j in range(9):
  f=d/f'{j+1:02}.png'
  a=Image.open(f).convert('RGB')
  x=j%3*1080
  y=j//3*1080
  assert a.size==(1080,1080)
  assert ImageChops.difference(a,full.crop((x,y,x+1080,y+1080))).getbbox() is None
  z.write(f,f.name)
print('9 tiles match')
