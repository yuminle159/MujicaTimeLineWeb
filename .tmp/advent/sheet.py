from PIL import Image,ImageDraw
from pathlib import Path
import os,sys
os.chdir(Path(__file__).parent)
files=sorted([p for p in Path('.').glob('*-*.jpg') if int(sys.argv[1])<=int(p.stem.split('-')[0])<=int(sys.argv[2])],key=lambda p:int(p.stem.split('-')[0]))
print(len(files))
im=Image.new('RGB',(1000,120*((len(files)+7)//8)));dr=ImageDraw.Draw(im)
for k,p in enumerate(files):
 a=Image.open(p);a.thumbnail((124,103));x=k%8*125;y=k//8*120;im.paste(a,(x,y));dr.text((x,y+103),p.stem)
im.save('sheet.jpg',quality=90)
