"""Leaving a game at any moment, two fingers on the sheet, and the finger versions of the tutorial and practice."""
import asyncio, os
from playwright.async_api import async_playwright
BASE = os.environ.get("BASE", "http://localhost:8766")
bad = []
def ok(name, cond, extra=""):
    print(("ok   " if cond else "FAIL ") + name, extra)
    if not cond: bad.append(name)
SCREEN = "document.querySelector('.screen:not([hidden])').id"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def fresh():
            c = await b.new_context(viewport={"width": 390, "height": 800}, has_touch=True)
            g = await c.new_page(); g.errs = []
            g.on("pageerror", lambda e: g.errs.append(str(e)))
            await g.goto(BASE + "/index.html")
            await g.wait_for_function("AI.state==='ok'&&Object.keys(EXAMPLES).length", timeout=60000)
            await g.evaluate("TS_CONFIG.supabaseUrl='';S.gyro='ok';S.input='finger';store.set('ts-tut',true);store.set('ts-terms',1);0")
            return g
        async def level(g):
            await g.click("#cLevels"); await g.click("#lvPlay"); await g.wait_for_selector("#s-hand:not([hidden])")
            await g.wait_for_timeout(500); await g.click("#hGo"); await g.wait_for_selector("#s-draw:not([hidden])")

        g = await fresh(); await level(g); await g.wait_for_timeout(300); await g.go_back(); await g.wait_for_timeout(3000)
        ok("back during 3-2-1 stops the game", await g.evaluate("D.state") == "idle", await g.evaluate("D.state"))

        g = await fresh(); await level(g); await g.wait_for_timeout(1400); await g.go_back(); await g.wait_for_timeout(100)
        await g.evaluate("window.t1=performance.now();startDraw({who:'x',word:'sun',strokes:[],dur:9,onEnd(){}});0")
        await g.wait_for_function("D.state==='run'"); t = await g.evaluate("performance.now()-t1")
        ok("the next game gets its full countdown", t > 1900, f"{t:.0f} ms")

        g = await fresh(); await level(g); await g.wait_for_function("D.state==='run'"); await g.click("#finish"); await g.wait_for_timeout(200)
        await g.go_back(); await g.wait_for_timeout(2500)
        ok("back right after Done stays where the player went", await g.evaluate(SCREEN) == "s-levels", await g.evaluate(SCREEN))

        g = await fresh(); await g.evaluate("(()=>{const j=judgeOne;judgeOne=async(...a)=>{await new Promise(r=>setTimeout(r,1500));return j(...a)}})()")
        await level(g); await g.wait_for_function("D.state==='run'"); await g.click("#finish"); await g.wait_for_selector("#s-wait:not([hidden])")
        await g.go_back(); await g.wait_for_timeout(3000)
        ok("back while the AI looks stays where the player went", await g.evaluate(SCREEN) == "s-levels", await g.evaluate(SCREEN))

        g = await fresh(); await level(g); await g.wait_for_function("D.state==='run'")
        r = await g.evaluate("""()=>{const r=cv.getBoundingClientRect();cv.setPointerCapture=()=>{};const f=(t,id,x,y)=>cv.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:r.left+r.width*x,clientY:r.top+r.height*y,bubbles:true,cancelable:true}));
          f('pointerdown',1,.3,.4);f('pointermove',1,.32,.4);f('pointerdown',2,.8,.7);for(let i=0;i<6;i++){f('pointermove',1,.34+i*.02,.4);f('pointermove',2,.8,.7-i*.01)}f('pointerup',2,.8,.6);f('pointermove',1,.5,.4);f('pointerup',1,.5,.4);
          return D.strokes.map(s=>Math.max(0,...s.pts.slice(1).map((p,i)=>Math.hypot(p[0]-s.pts[i][0],p[1]-s.pts[i][1]))))}""")
        ok("a second finger does not scribble across the drawing", len(r) == 1 and max(r) < .2, r)

        g = await fresh(); await level(g); await g.wait_for_function("D.state==='run'")
        n = await g.evaluate("""async()=>{cv.setPointerCapture=()=>{};const f=(t,id,x)=>{const r=cv.getBoundingClientRect();cv.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:r.left+r.width*x,clientY:r.top+r.height*.5,bubbles:true,cancelable:true}))};
          f('pointerdown',1,.4);f('pointermove',1,.5);abortDraw();startDraw({who:'x',word:'sun',strokes:[],dur:9,onEnd(){}});while(D.state!=='run')await new Promise(r=>setTimeout(r,50));
          f('pointerdown',2,.4);f('pointermove',2,.5);f('pointerup',2,.5);return D.strokes.length}""")
        ok("time running out with a finger down does not lock the next drawing", n == 1, n)

        g = await fresh()
        m = await g.evaluate("""async()=>{let m;startDraw({who:'x',word:'line',strokes:[],dur:9,template:{pts:[[.2,.5],[.8,.5]],tol:.05},mark:[.2,.5],zoom:1.5,onEnd(){m=Motor.metrics(D.samples)}});
          while(D.state!=='run')await new Promise(r=>setTimeout(r,50));const r=cv.getBoundingClientRect();cv.setPointerCapture=()=>{};const f=(t,x)=>cv.dispatchEvent(new PointerEvent(t,{pointerId:1,clientX:r.left+r.width*x,clientY:r.top+r.height*.5,bubbles:true,cancelable:true}));
          f('pointerdown',.2);for(let i=0;i<40;i++){f('pointermove',.2+i*.015);await new Promise(r=>setTimeout(r,25))}f('pointerup',.8);endTurn();while(!m)await new Promise(r=>setTimeout(r,50));return m}""")
        ok("practice measures finger movement", m["romX"] > 3 and m["speed"] > 0, {k: m[k] for k in ("romX", "speed", "active")})

        g = await fresh(); await g.evaluate("openSettings()"); await g.click("#cTutorial"); await g.wait_for_function("D.state==='run'", timeout=9000)
        t = await g.inner_text("#coach"); ok("tutorial talks about the finger, not the phone", "phone" not in t, t.replace("\n", " | "))

        ok("privacy links are readable", await g.evaluate("""()=>{openSettings();const L=c=>{const v=c.match(/[\\d.]+/g).slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
          const a=L(getComputedStyle(document.querySelector('#privacyLink')).color),b=L(getComputedStyle(document.querySelector('#app')||document.body).backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)}""") > 4.5)
        await b.close()
    if bad: raise SystemExit("failed: " + ", ".join(bad))
asyncio.run(main())
