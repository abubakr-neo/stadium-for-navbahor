import sys, math, json, time, re, urllib.request
from playwright.sync_api import sync_playwright
BASE="http://localhost:3111"; URL=BASE+"/stadium?camdebug=1&camfast=1&q=low"
ARGS=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]
data=json.load(urllib.request.urlopen(BASE+"/api/stadium"))
def eye(s): r=s['rotY']; return (s['posX']-math.sin(r)*0.02, s['posY']+1.22, s['posZ']-math.cos(r)*0.02)
def cam(pg): return pg.evaluate("window.__navCam")
def settle(pg,timeout=110):
    t=time.time(); n=0
    while time.time()-t<timeout:
        c=cam(pg)
        if c and not c['tweening']:
            n+=1
            if n>=4: return c
        else: n=0
        pg.wait_for_timeout(120)
    raise TimeoutError(str(cam(pg)))
P=lambda c:(c['x'],c['y'],c['z'])
res=[]
def check(n,ok,d=""): res.append(ok); print(("PASS " if ok else "FAIL ")+n+("  -> "+d if d else ""),flush=True)

tr={t['code']:t for t in data['tribunes']}
def pick(code):
    t=tr[code]; secs=sorted([s for s in data['sectors'] if s['tribuneId']==t['id']],key=lambda s:s['sortOrder']); sec=secs[len(secs)//2]
    rws=sorted([r for r in data['rows'] if r['sectorId']==sec['id']],key=lambda r:r['rowNumber']); r=rws[len(rws)//2]
    av=[s for s in data['seats'] if s['rowId']==r['id'] and s['matchStatus']=='AVAILABLE']
    return t,sec,r,av
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1280,'height':760})
    errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto(URL); pg.wait_for_function("window.__navCam",timeout=90000); settle(pg)
    pg.evaluate("""()=>{window.__trace=[];const f=()=>{const c=window.__navCam;if(c)window.__trace.push([performance.now(),c.x,c.y,c.z,c.level,c.tweening]);requestAnimationFrame(f)};f()}""")
    def go_row(code):
        t,sec,r,av=pick(code)
        pg.get_by_role("button",name=re.compile("^"+code)).first.click(); settle(pg)
        pg.locator("button",has_text=sec['code']).first.click(); settle(pg)
        pg.locator("button.rounded-md",has_text=re.compile(r"^R%d$"%r['rowNumber'])).first.click(); settle(pg)
        return av
    # ---- S1: click a seat IN THE 3D CANVAS (real pointer events)
    av=go_row("EAST"); s=av[len(av)//2]
    pt=pg.evaluate("([x,y,z])=>window.__navProject(x,y+0.5,z)",[s['posX'],s['posY'],s['posZ']])
    print("S1 seat screen pt:",pt)
    pg.mouse.move(pt['x'],pt['y']); pg.wait_for_timeout(200); pg.mouse.click(pt['x'],pt['y'])
    try:
        c=settle(pg); e=eye(s)
        # whichever seat was hit, camera must sit exactly at some seat eye position and be in SEAT_VIEW
        near=min(data['seats'],key=lambda q: math.dist(eye(q),P(c)))
        err=math.dist(eye(near),P(c))
        check("S1 3D canvas click enters seat mode at an exact seat eye position", c['level']=='SEAT_VIEW' and err<0.05, f"level={c['level']} err={err:.3f}m nearest={near['label']}")
    except Exception as ex: check("S1 3D canvas click", False, str(ex)[:120])
    # ---- S2: Back, then idle mouse movement must not move camera
    pg.get_by_role("button",name=re.compile("Back")).first.click(); c0=settle(pg)
    pg.mouse.move(400,300); pg.mouse.move(900,500,steps=10); pg.wait_for_timeout(600); c1=cam(pg)
    check("S2 after leaving seat mode, hovering mouse does not move camera", math.dist(P(c0),P(c1))<0.05, f"moved={math.dist(P(c0),P(c1)):.3f}m level={c1['level']}")
    # ---- S3: rapid seat->seat clicks mid-flight (panel buttons), end state must be at last seat
    seats=pg.locator(".grid-cols-6 button"); n=seats.count()
    last=None
    for i in [1,n//2,n-1,2]:
        txt=seats.nth(i).inner_text(); seats.nth(i).click(); pg.wait_for_timeout(250); last=int(txt)
    c=settle(pg); tgt=[x for x in av if x['seatNumber']==last]
    allr=[x for x in data['seats'] if x['rowId']==av[0]['rowId'] and x['seatNumber']==last][0]
    err=math.dist(eye(allr),P(c))
    check("S3 rapid seat switching mid-flight ends exactly at last clicked seat", c['level']=='SEAT_VIEW' and err<0.05, f"err={err:.3f}m last seat={last}")
    # ---- S4: Back pressed mid-flight into a seat, then re-enter
    pg.get_by_role("button",name=re.compile("Back")).first.click(); settle(pg)
    seats.nth(3).click(); pg.wait_for_timeout(300)           # start flight
    pg.get_by_role("button",name=re.compile("Back")).first.click()  # abort mid-flight
    c=settle(pg); check("S4 Back mid-flight lands in ROW level", c['level']=='ROW', f"level={c['level']}")
    # ---- S5: switch day/night while seated, camera must not move
    seats.nth(4).click(); c=settle(pg); p0=P(c)
    pg.get_by_role("button",name=re.compile("night|day",re.I)).first.click(); pg.wait_for_timeout(1200); c1=cam(pg)
    check("S5 day/night toggle while seated keeps camera locked", math.dist(p0,P(c1))<0.05, f"moved={math.dist(p0,P(c1)):.3f}m")
    # ---- S6: switch match while seated (data reload)
    sel=pg.locator("select").first
    opts=sel.locator("option").all_inner_texts()
    if len(opts)>1:
        sel.select_option(index=1); pg.wait_for_timeout(2500); c2=cam(pg)
        check("S6 switching match while seated does not move camera", math.dist(p0,P(c2))<0.05 and c2['level']=='SEAT_VIEW', f"moved={math.dist(p0,P(c2)):.3f}m level={c2['level']}")
    else: print("S6 skipped (single match)")
    # ---- teleport scan
    t=pg.evaluate("window.__trace"); mx=0;at=None
    for a,bb in zip(t,t[1:]):
        j=math.dist(a[1:4],bb[1:4])
        if j>mx: mx,at=j,(a[4],bb[4],a[5],bb[5])
    check("no single-frame jump > 40m", mx<40, f"max={mx:.1f}m {at}")
    check("no page errors",not errs,str(errs[:2]))
    b.close()
print(f"\n{sum(res)}/{len(res)} passed")
sys.exit(0 if all(res) else 1)
