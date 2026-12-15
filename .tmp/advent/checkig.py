import json
import os
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit
import instaloader
import requests

logfile = Path(__file__).with_name("ig-post-owner.jsonl")
stage = "init"
def log(**fields):
    entry = dict(time=datetime.now().astimezone().isoformat(timespec="seconds"), stage=stage, **fields)
    line = json.dumps(entry)
    print(line, flush=True)
    with logfile.open("a", encoding="utf8") as f:
        f.write(line + "\n")

markers = ("feedback_required", "challenge_required", "checkpoint_required", "login_required", "please wait a few minutes", "redirected to login page")
send = requests.adapters.HTTPAdapter.send
def traced_send(self, request, **kwargs):
    try: response = send(self, request, **kwargs)
    except Exception as ex: log(net=type(ex).__name__);raise
    path = urlsplit(request.url).path
    route = next((s for s in ("graphql", "web_profile_info", "feed", "media") if s in path), "page")
    location = urlsplit(response.headers.get("Location", "")).path
    redirect = next((s for s in ("login", "challenge", "checkpoint") if s in location), None)
    reason = None
    if response.status_code >= 400 and "json" in response.headers.get("Content-Type",""):
        try:
            payload = response.json()
            reason = next((s for s in markers if s in str(payload.get("message", "")).lower()), None)
        except (ValueError, AttributeError):
            pass
    log(http=response.status_code, route=route, redirect=redirect, reason=reason,
        session_cookie_sent=any(p.strip().startswith("sessionid=") and bool(p.strip()[10:]) for p in request.headers.get("Cookie","").split(";")))
    return response
requests.adapters.HTTPAdapter.send = traced_send
try:
    log(version=instaloader.__version__, target="sasakirico_official")
    loader=instaloader.Instaloader(max_connection_attempts=1, request_timeout=20, quiet=True)
    loader.context.error=lambda *args,**kwargs: log(reason=[m for m in markers+('timeout','proxy','token','connection','ssl','429','403','reset','eof') if m in str(args).lower()])
    session=loader.context._session
    session.proxies.update({"https":"http://127.0.0.1:10808"})
    cookiefile=Path(os.environ["LOCALAPPDATA"])/"xdata_instagram/instagram-cookies.txt"
    cookies=dict(v.split("=",1) for v in cookiefile.read_text(encoding="utf-8-sig").splitlines() if "=" in v)
    cookies={k.strip():v.strip() for k,v in cookies.items()}
    log(fields=all(cookies.get(k) for k in ('sessionid','csrftoken','ds_user_id')),id_valid=cookies.get('ds_user_id','').isdigit())
    session.cookies.update(cookies)
    session.headers["X-CSRFToken"]=cookies.get("csrftoken","")
    stage="session_check"
    loader.context.username=loader.test_login()
    log(authenticated=bool(loader.context.username))
    if not loader.context.username:
        raise RuntimeError("session not verified")
    assert all(cookies.get(k) for k in ('sessionid','csrftoken','ds_user_id'))
    from datetime import timedelta
    for a,seed in zip('sasakirico_official takao_kanon watase_yuzuki mei_okada0519 akaneyonezawa.banu bang_dream_official_'.split(),'DVTfw-Hgei0 DJR1vb3TGI- DM2MSN_TUYF DJCBD8NTaAk DJLXwOazBqw DJUhHSIhhoR'.split()):
        stage=a
        profile=instaloader.Post.from_shortcode(loader.context,seed).owner_profile
        log(owner=profile.username)
        if profile.username!=a:continue
        for i,p in enumerate(profile.get_posts()):
            day=str((p.date_utc+timedelta(hours=9)).date())
            if i%12==0:log(page=i,day=day)
            if day<'2024-12-13' and i>3:break
            if '2024-12-13'<=day<='2024-12-22':
                urls=[n.display_url if not n.is_video else None for n in p.get_sidecar_nodes()] if p.typename=='GraphSidecar' else [None if p.is_video else p.url]
                log(code=p.shortcode,day=day,count=len(urls))
                with open('.tmp/advent/ig.jsonl','a',encoding='utf8') as f:f.write(json.dumps([a,day,p.shortcode,p.caption,urls])+'\n')
except Exception as e:log(error=type(e).__name__)

