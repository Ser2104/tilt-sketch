"""Terms before a name reaches others, ⚑ reports, and blocking players in rooms."""
import asyncio
from playwright.async_api import async_playwright
from e2e_multi import URL, ORI, draw
from e2e_challenges import CONNECT


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pages, errs, reports = [], [], []
        for i in range(3):
            ctx = await b.new_context(viewport={"width": 390, "height": 800})
            await ctx.add_init_script(f"addEventListener('DOMContentLoaded',()=>{{{CONNECT}}})")
            pg = await ctx.new_page()
            pg.on("pageerror", lambda e, i=i: errs.append(f"p{i}: {e}"))
            pg.on("request", lambda r: reports.append(r.post_data_json) if "report_content" in r.url else None)
            await pg.goto(URL); await pg.evaluate(ORI)
            await pg.evaluate("localStorage.removeItem('ts-terms')")
            pages.append(pg)
        host, ana, bob = pages
        await host.evaluate("show('s-play');setPlay('multi');S.time.solo=5;S.rounds=1")
        await host.fill("#myName", "Host"); await host.click("#createRoom")
        await host.click(".sheet [data-r=no]"); await host.wait_for_timeout(500)
        assert not await host.evaluate("NET.code"), "a room opened without accepting the terms"
        await host.click("#createRoom"); await host.click(".sheet [data-r=yes]")
        await host.wait_for_selector("#s-lobby:not([hidden])", timeout=15000)
        code = await host.inner_text("#lCode")
        for g, n in ((ana, "Ana"), (bob, "Bob")):
            await g.evaluate("show('s-play');setPlay('multi')")
            await g.fill("#myName", n); await g.fill("#joinCode", code); await g.click("#joinRoom")
            await g.click(".sheet [data-r=yes]"); await g.wait_for_selector("#s-lobby:not([hidden])", timeout=15000)
        await host.wait_for_function("NET.players.length===3")
        assert await ana.locator("#lPlayers .flag").count() == 2, "no flag on yourself"
        await host.click("#lStart")
        await asyncio.gather(*(draw(pg, 0) for pg in pages))
        for pg in pages:
            await pg.wait_for_selector("#s-board:not([hidden])", timeout=40000)
        card = ana.locator("#bCards .card", has_text="Bob")
        await card.locator(".flag").click(); await ana.click(".sheet [data-r='drawing:0']"); await ana.wait_for_timeout(600)
        assert reports and reports[0]["p_player"] == "Bob" and reports[0]["p_image"].startswith("data:image/jpeg"), reports
        assert "Report sent" in await ana.inner_text(".toast"), await ana.inner_text(".toast")
        await card.locator(".flag").click(); await ana.click(".sheet [data-r='block:0']"); await ana.wait_for_timeout(400)
        board = await ana.inner_text("#s-board")
        assert "Bob" not in board and "Blocked player" in board, board
        assert await ana.locator("#bCards img").count() == 2, "the blocked drawing is still visible"
        assert "Bob" in await bob.inner_text("#s-board")
        await host.locator("#bCards .card", has_text="Bob").locator(".flag").click(); await host.click(".sheet [data-r='block:0']")
        await bob.wait_for_selector("#s-play:not([hidden])", timeout=8000)
        print("kicked:", await bob.inner_text("#netMsg"))
        assert await host.evaluate("NET.players.length") == 2
        await bob.fill("#joinCode", code); await bob.click("#joinRoom")
        await bob.wait_for_function("document.querySelector('#netMsg').textContent.includes('removed')", timeout=15000)
        await ana.evaluate("openSettings()"); assert "(1)" in await ana.inner_text("#unblock")
        await ana.click("#unblock"); assert await ana.locator("#unblock").is_hidden()
        print("errors:", errs); assert not errs
        await b.close()

asyncio.run(main())
