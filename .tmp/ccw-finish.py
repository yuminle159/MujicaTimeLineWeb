from pathlib import Path
import re
for folder in ['.','live','songs','discography','programs','interview','upcoming','timeline','gallery']:
 p=Path(folder)/'index.html'
 data,n=re.subn(rb'((?:js/site\.js|theme/shell\.css|js/live-drawer\.js)\?v=)\d+',lambda m:m[1]+b'20261224164250',p.read_bytes())
 assert n>=2
 if data!=p.read_bytes():p.write_bytes(data)
 print(folder,n)

