import json, re, time, urllib.request
from playwright.sync_api import sync_playwright
BASE="http://localhost:3111"
ARGS=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]
data=json.load(urllib.request.urlopen(BASE+"/api/stadium"))
sp=[s for s in data['seats'] if s['hasSpectator']]
s0=sp[0]; sec=[x for x in data['sectors'] if x['id']==s0['sectorId']][0]; trib=[t for t in data['tribunes'] if t['id']==sec['tribuneId']][0]; row=[r for r in data['rows'] if r['id']==s0['rowId']][0]
print("target:",s0['label'],trib['code'],"spectators in payload:",len(sp))
def settle(pg,t=100):
    t0=time.time();n=0
    while time.time()-t0<t:
        c=pg.evaluate("window.__navCam")
        if c and not c['tweening']:
            n+=1
            if n>=3:return
        else:n=0
        pg.wait_for_timeout(200)
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1100,'height':620})
    errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)[:200]))
    pg.goto(BASE+"/stadium?camdebug=1&camfast=1&q=low"); pg.wait_for_function("window.__navCam",timeout=90000); settle(pg)
    pg.screenshot(path="/tmp/s_overview.png")
    pg.get_by_role("button",name=re.compile("^"+trib['code'])).first.click(); settle(pg)
    pg.locator("button",has_text=sec['code']).first.click(); settle(pg)
    pg.locator("button.rounded-md",has_text=re.compile(r"^R%d$"%row['rowNumber'])).first.click(); settle(pg)
    pg.wait_for_timeout(1500); pg.screenshot(path="/tmp/s_row.png")
    print("page errors:",errs[:2]); b.close()
