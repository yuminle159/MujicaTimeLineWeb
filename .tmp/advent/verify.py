import sys,json,openpyxl,itertools
from pathlib import Path
sys.path.insert(0,'.')
import generate_all as g
w=openpyxl.load_workbook('_data/data.xlsx',data_only=True)
print(g.generate_live(w))
s=Path('live/data.js').read_text('utf8')
for k in ('Stille Nacht','Adventus'):
 rows=[r for r in w['backstage'].values if k in r[0]]
 a=json.JSONDecoder().raw_decode(s.split('name: "'+rows[0][0]+'"')[1].split('backstage: ')[1])[0]
 print(k,len(rows),len(a),len(set(r[4] for r in rows)))
 assert [list(r[1:]) for r in rows]==[list(item.values()) for item in a]
 groups=[key for key,group in itertools.groupby(rows,key=lambda r:r[-1])]
 assert len(groups)==len(set(groups))
 assert all((Path('live')/r[1]).exists() for r in rows)
 print(groups)
