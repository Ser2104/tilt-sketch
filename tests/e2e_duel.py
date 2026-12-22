"""Friend challenge links (send, open, win or lose, hostile links) and the endless mode."""
import asyncio
from playwright.async_api import async_playwright
from e2e_challenges import BASE, ORI, draw_sun


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        errs = []

        async def phone(url="", lang="en-US"):
            ctx = await b.new_context(viewport={"width": 390, "height": 800}, locale=lang)
            pg = await ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(BASE + "/index.html" + url); await pg.evaluate(ORI)
            await pg.evaluate("TS_CONFIG.supabaseUrl='';S.sens=22;S.gyro='ok';store.set('ts-donate',false);window.__sent=[];navigator.share=async d=>{__sent.push(d.text)};0")
            await pg.wait_for_function("AI.state==='ok'&&Object.keys(EXAMPLES).length>0", timeout=30000)
            return pg

        a = await phone()
        await a.evaluate("store.set('ts-rank-name','Maya');LEVEL_LIST[0].word='sun';LEVEL_LIST[0].time=8;openLevels()")
        await a.click("#lvPlay"); await draw_sun(a)
        await a.wait_for_selector("#s-cres:not([hidden])", timeout=30000)
        score = int((await a.inner_text("#crScore")).strip("%"))
        await a.click(".duelbtn"); await a.wait_for_function("__sent.length")
        text = await a.evaluate("__sent[0]"); link = text[text.index("#reto="):]
        print("sent:", score, "%, link length", len(link))
        assert len(link) < 1000

        f = await phone(link, "es-PE")
        await f.wait_for_selector("#s-duel:not([hidden])")
        body = await f.inner_text("#s-duel"); print("opened:", body.replace("\n", " | "))
        assert "Maya" in body and "SOL" in body and f"{score}%" in body and "reta" in body
        assert "reto" not in f.url
        await f.click("#duGo"); await draw_sun(f)
        await f.wait_for_selector("#s-cres:not([hidden])", timeout=40000)
        assert await f.locator("#crVs figure").count() == 2 and await f.locator("#crImg").is_hidden()
        print("result:", (await f.inner_text("#crVs")).replace("\n", " "), "|", await f.inner_text("#crTitle"))

        bad = await f.evaluate("""['','1','2~0~5~x~','1~999~5~x~','1~0~abc~%E0%A4%A~AAAA','1~0~900~%3Cimg%20src%3Dx%3E~<b>.AAAABBBB','1~0~50~'+'x'.repeat(9000)].map(t=>{const c=Duel.decode(t);return c&&[c.score,c.name,c.strokes.length]})""")
        print("hostile links:", bad)
        assert bad[:4] == [None] * 4 and all(0 <= c[0] <= 100 and len(c[1]) <= 14 for c in bad[4:])

        await a.evaluate("gameWords=()=>['sun'];renderChallengeCards();show('s-home')")
        await a.click("#cEndless"); await draw_sun(a)
        await a.wait_for_selector("#s-cres:not([hidden])", timeout=40000)
        print("endless:", await a.inner_text("#crTitle")); assert await a.evaluate("store.get('ts-endless',0)") == 1
        for left in (2, 1, 0):
            await a.click("#crActions .btn.primary"); await a.wait_for_selector("#s-hand:not([hidden])"); await a.wait_for_timeout(500)
            await a.click("#hGo"); await a.wait_for_function("D.state==='run'"); await a.click("#finish")
            await a.wait_for_selector("#s-cres:not([hidden])", timeout=30000)
        assert "Game over" in await a.inner_text("#crTitle"), await a.inner_text("#crTitle")
        assert await a.locator(".duelbtn").count() == 0, "no challenge from a blank drawing"
        print("errors:", errs); assert not errs
        await b.close()

asyncio.run(main())
