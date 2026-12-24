from pathlib import Path
import re
p=Path('js/site.js')
s=p.read_bytes().decode()
stars=re.findall('<svg [^>]*class="noteStar".*?</svg>',s)
assert len(stars)==3 and len(set(stars))==1
star=stars[0]
s=s.replace("(end?'':'"+star+"')+label","scoreStar+label").replace(star+'<b aria-hidden="true">','$'+'{scoreStar}<b aria-hidden="true">')
s=s.replace('// 保留曲序，沿月盘从左上向下，奇数场次的中间一首居底，再沿右侧向上。',"const scoreStar='"+star+"'\n// 保留曲序，沿月盘从左上向下，曲数为奇数时中间一首居底，再沿右侧向上。")
p.write_bytes(s.encode())
p=Path('theme/shell.css')
s=p.read_bytes().decode()
s=s.replace('.sequence .tailpiece{grid-column','@media(min-width:681px){\n.sequence .tailpiece .noteStar{display:none}\n.sequence .tailpiece{grid-column')
s=s.replace('.sequence .tailpiece span{font-size:1.22em;letter-spacing:.018em}', '.sequence .tailpiece span{font-size:1.22em;letter-spacing:.018em}\n}')
s=s.replace(' .sequence .west,.sequence .east{padding:0;justify-content:flex-start}', ' .sequence .west,.sequence .east,.sequence .tailpiece{padding:0;justify-content:flex-start}')
s=re.sub(r'^ *(?:\.sixth )?\.sequence \.(?:tailpiece|track-17) [^\r\n]*\r?\n|^ *\.sixth \.sequence \.tailpiece\{[^\r\n]*\r?\n',lambda m:'' if any(a in m[0] for a in ('six-bow','track-17','flex-direction:column;align-items:center','recital-piece b{margin','recital-piece .movement{','recital-piece span{font-size:1.32','recital-piece{padding:10px')) else m[0],s,flags=re.M)
s=s.replace(' .sequence .tailpiece{padding-top:17px}','').replace('.sixth .six-first .track-10,.sixth .six-first .track-5','.sixth .six-first .track-6,.sixth .six-first .track-5').replace('.sixth .sequence .track-10,.sixth .sequence .track-5','.sixth .sequence .track-6,.sixth .sequence .track-5')
s=s.replace('.sixth .sequence .recital-piece .movement{line-height:1.18}', '''.sixth .sequence .recital-piece .movement{line-height:1.18}
.sixth .sequence .track-17 .movement{position:relative}
.sixth .sequence .six-bow{position:absolute;left:0;top:calc(100% + .35em);pointer-events:none}
@media(max-width:680px){.sixth .sequence .track-17{padding-bottom:24px}}''')
p.write_bytes(s.encode())

