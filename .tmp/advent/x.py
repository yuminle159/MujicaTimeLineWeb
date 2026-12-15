import asyncio,os,json,re
from pathlib import Path
from datetime import timezone,timedelta
from twikit import Client
base=Path('.tmp/advent')
async def main():
 c=Client('ja-JP',proxy='http://127.0.0.1:10808',impersonate='chrome124');c.load_cookies(str(Path(os.environ['LOCALAPPDATA'])/'xdata_twikit/x_cookies.json'))
 posts={};errors={}
 qs=['from:'+a for a in 'sasakirico Kanon_Takao Watase_Yuzuki okada_mei0519 AkaneY_banu BDP_AveMujica bang_dream_info bang_dream_gbp bushim_info'.split()]+['(Adventus OR AveMujica4th OR Roselia_SNRN) filter:images']
 for q in qs:
  try:
   r=await c.search_tweet(q+' since:2024-12-12 until:2024-12-23','Latest',count=100)
   seen=set()
   while r:
    fresh=False
    for t in r:
     if t.id in seen:continue
     fresh=True;seen.add(t.id);date=t.created_at_datetime.astimezone(timezone(timedelta(hours=9))).isoformat()
     if date[:10]<'2024-12-13' or date[:10]>'2024-12-22' or t.text.startswith('RT @') or not t.media:continue
     a=t.user.screen_name
     if q.startswith('from:') and a.lower()!=q[5:].lower():continue
     posts[t.id]=[a,date,t.full_text,[m.media_url for m in t.media if m.type=='photo']]
    if not fresh or len(seen)>800:break
    await asyncio.sleep(1);r=await r.next()
  except Exception as e:errors[q]=type(e).__name__
  (base/'x.json').write_text(json.dumps(posts,ensure_ascii=False),encoding='utf8');(base/'errors.json').write_text(json.dumps(errors),encoding='utf8');print(q,len(posts),errors,flush=True)
  if 'TooManyRequests' in errors.values():break
 await c.http.aclose()
asyncio.run(main())


