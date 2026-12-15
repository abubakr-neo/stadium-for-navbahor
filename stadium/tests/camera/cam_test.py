import sys, math, json, time, re, urllib.request
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv)>1 else "http://localhost:3111"
URL = BASE + "/stadium?camdebug=1&camfast=1&q=low"
ARGS=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]
EYE=1.22
data=json.load(urllib.request.urlopen(BASE+"/api/stadium"))
trib={t['id']:t for t in data['tribunes']}
sectors={s['id']:s for s in data['sectors']}
rows={r['id']:r for r in data['rows']}
seats_by_row={}
for s in data['seats']: seats_by_row.setdefault(s['rowId'],[]).append(s)
for v in seats_by_row.values(): v.sort(key=lambda s:s['seatNumber'])

def expected_eye(s):
    r=s['rotY']; return (s['posX']-math.sin(r)*0.02, s['posY']+EYE, s['posZ']-math.cos(r)*0.02)
def cam(pg): return pg.evaluate("window.__navCam")
def settle(pg, timeout=110):
    t=time.time(); stable=0
    while time.time()-t<timeout:
        c=cam(pg)
        if c and not c['tweening']:
            stable+=1
            if stable>=3: return c
        else: stable=0
        pg.wait_for_timeout(120)
    raise TimeoutError("camera never settled: %s"%cam(pg))
def d3(a,b): return math.dist(a,b)

results=[]; fails=[]
def check(name, ok, detail=""):
    results.append((name,ok,detail)); 
    if not ok: fails.append((name,detail))
    print(("PASS " if ok else "FAIL ")+name+(("  -> "+detail) if detail else ""), flush=True)

with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1280,'height':760})
    errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto(URL); pg.wait_for_function("window.__navCam", timeout=90000); settle(pg)
    # per-frame trace recorder
    pg.evaluate("""()=>{window.__trace=[];const f=()=>{const c=window.__navCam;if(c)window.__trace.push([performance.now(),c.x,c.y,c.z,c.level]);requestAnimationFrame(f)};f()}""")
    matrix=[]
    import os
    for code in os.environ.get("TRIBS","WEST,EAST,NORTH,SOUTH").split(","):
        t=[x for x in data['tribunes'] if x['code']==code][0]
        secs=sorted([s for s in data['sectors'] if s['tribuneId']==t['id']], key=lambda s:s['sortOrder'])
        sec=secs[len(secs)//2]
        rws=sorted([r for r in data['rows'] if r['sectorId']==sec['id']], key=lambda r:r['rowNumber'])
        for r in {rws[0]['id']:rws[0], rws[len(rws)//2]['id']:rws[len(rws)//2], rws[-1]['id']:rws[-1]}.values():
            av=[s for s in seats_by_row[r['id']] if s['matchStatus']=='AVAILABLE']
            if av and (not os.environ.get('MIDROW') or r['id']==rws[len(rws)//2]['id']): matrix.append((t,sec,r,([av[0],av[len(av)//2],av[-1]] if os.environ.get('ALLSEATS') else [av[len(av)//2]])))
    print("seat matrix:",len(matrix),"rows,",sum(len(m[3]) for m in matrix),"seats")
    for (t,sec,r,sts) in matrix:
        pg.get_by_role("button", name=re.compile("^"+t['code'])).first.click(); settle(pg)
        pg.locator("button", has_text=sec['code']).first.click(); settle(pg)
        pg.locator("button.rounded-md", has_text=re.compile(r"^R%d$"%r['rowNumber'])).first.click(); settle(pg)
        for s in sts:
            tag=f"{sec['code']} R{r['rowNumber']} S{s['seatNumber']}"
            pg.locator(".grid-cols-6 button", has_text=re.compile(r"^%d$"%s['seatNumber'])).first.click()
            c=settle(pg)
            e=expected_eye(s)
            err=d3((c['x'],c['y'],c['z']),e)
            check(f"[{tag}] camera at exact eye position", c['level']=='SEAT_VIEW' and err<0.05, f"err={err:.4f}m level={c['level']}")
            # looking direction should face the pitch (centre is origin): forward vector dot to-centre > 0
            fwd=(-math.sin(c['yaw'])*math.cos(c['pitch']), math.sin(c['pitch']), -math.cos(c['yaw'])*math.cos(c['pitch']))
            to=(-c['x'],0,-c['z']); n=math.hypot(*to); dot=(fwd[0]*to[0]+fwd[2]*to[2])/n/max(1e-9,math.hypot(fwd[0],fwd[2]))
            check(f"[{tag}] initially faces pitch", dot>0.8, f"cos={dot:.2f}")
            # look around: drag all directions, keys, wheel
            box=pg.locator("canvas").first.bounding_box(); cx=box['x']+box['width']*0.4; cy=box['y']+box['height']*0.5
            drift=0
            for dx,dy in [(300,0),(-600,0),(0,200),(0,-300),(500,150)]:
                pg.mouse.move(cx,cy); pg.mouse.down(); pg.mouse.move(cx+dx,cy+dy,steps=8); pg.mouse.up(); pg.wait_for_timeout(250)
                cc=cam(pg); drift=max(drift,d3((cc['x'],cc['y'],cc['z']),e))
            for k in ["ArrowLeft","ArrowLeft","ArrowRight","ArrowUp","ArrowDown","d","a","w","s"]:
                pg.keyboard.press(k); pg.wait_for_timeout(60)
            pg.mouse.move(cx,cy); pg.mouse.wheel(0,-400); pg.wait_for_timeout(200); pg.mouse.wheel(0,900); pg.wait_for_timeout(300)
            cc=cam(pg); drift=max(drift,d3((cc['x'],cc['y'],cc['z']),e))
            check(f"[{tag}] position stays locked while looking around", drift<0.05, f"max drift={drift*100:.2f}cm")
            check(f"[{tag}] head pitch within limits", -1.1<=cc['pitch']<=0.86, f"pitch={math.degrees(cc['pitch']):.1f}deg")
        # leave seat view via Back, verify returns to ROW
        pg.get_by_role("button", name=re.compile("Back")).first.click(); c=settle(pg)
        check(f"[{sec['code']} R{r['rowNumber']}] Back leaves seat mode", c['level']=='ROW', f"level={c['level']}")
        pg.get_by_role("button", name=re.compile("Aerial Overview")).first.click(); settle(pg)
    # teleport detection: per-frame jump over whole session
    tr=pg.evaluate("window.__trace"); mx=0; at=None
    for a,bb in zip(tr,tr[1:]):
        j=d3(a[1:4],bb[1:4]); 
        if j>mx: mx=j; at=(a[4],bb[4])
    check("no single-frame teleport > 60m during whole session", mx<60, f"largest frame jump={mx:.1f}m ({at})")
    check("no page errors", not errs, str(errs[:2]))
    b.close()
print(f"\n{sum(1 for r in results if r[1])}/{len(results)} passed")
if fails:
    print("FAILURES:"); [print(" -",n,d) for n,d in fails[:25]]
sys.exit(1 if fails else 0)
