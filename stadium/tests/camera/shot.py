from playwright.sync_api import sync_playwright
ARGS=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1366,'height':800})
    msgs=[]
    pg.on("console",lambda m: msgs.append((m.type,m.text[:300])) if m.type in("error","warning") else None)
    pg.on("pageerror",lambda e: msgs.append(("pageerror",str(e)[:400])))
    pg.goto("http://localhost:3111/stadium",wait_until="load"); pg.wait_for_timeout(25000)
    pg.screenshot(path="/tmp/shot_overview.png")
    print("canvas count:",pg.locator("canvas").count())
    for t,m in msgs[:15]: print(t,"|",m)
    b.close()
