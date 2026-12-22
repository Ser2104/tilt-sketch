"""Draws the app icon, Android launcher and splash images, and the Google Play feature graphic.

Run from the repo root with the site served locally:
  python3 -m http.server 8766 &  python3 scripts/store_art.py
"""
import asyncio, glob, os, re
from PIL import Image
from playwright.async_api import async_playwright

ROOT = os.environ.get("SITE_ROOT", "http://localhost:8766")
RES = "android/app/src/main/res"
VIOLET, PINK, SUN, DEEP = "#5A35F0", "#FF3D8B", "#FFD21F", "#2A1458"
DRIP = re.search(r"--drip:(url\(.*?\));", open("css/theme.css").read()).group(1)

STROKE = "M84 338C116 262 176 282 186 350S262 440 290 330"
MARK = f"""<path d="{STROKE}" fill="none" stroke="{DEEP}" stroke-width="76" stroke-linecap="round" transform="translate(0 9)"/>
<path d="{STROKE}" fill="none" stroke="{SUN}" stroke-width="58" stroke-linecap="round"/>
<g transform="translate(66 6) rotate(20 262 224)"><rect x="188" y="111" width="148" height="244" rx="34" fill="{DEEP}"/><rect x="188" y="99" width="148" height="244" rx="34" fill="#fff" stroke="{DEEP}" stroke-width="14"/>
<rect x="211" y="124" width="102" height="170" rx="14" fill="#3CCBF4"/><circle cx="262" cy="318" r="11" fill="{PINK}"/></g>"""
DRIPS = f"""<path fill="{PINK}" d="M0 0H512V92a30 30 0 0 1-60 0v-6a20 20 0 0 0-40 0v58a28 28 0 0 1-56 0V88a18 18 0 0 0-36 0v2a24 24 0 0 1-48 0v-4a20 20 0 0 0-40 0v30a27 27 0 0 1-54 0V90a18 18 0 0 0-36 0v66a28 28 0 0 1-56 0V90a18 18 0 0 0-36 0v4a25 25 0 0 1-50 0Z"/>"""


def svg(body, bg=None, scale=1):
    rect = f'<rect width="512" height="512" fill="{bg}"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">{rect}{body if scale == 1 else f"<g transform=\'translate({256 * (1 - scale)} {256 * (1 - scale)}) scale({scale})\'>{body}</g>"}</svg>'


FEATURE = f"""<style>@font-face{{font-family:Bungee;src:url({ROOT}/fonts/bungee-latin-400-normal.woff2)}}
@font-face{{font-family:Figtree;font-weight:800;src:url({ROOT}/fonts/figtree-latin-800-normal.woff2)}}
body{{background:{VIOLET};position:relative;font-family:Figtree}}
.top{{position:absolute;inset:0 0 auto;height:66px;background:{PINK}}}
.drip{{position:absolute;top:65px;left:0;right:0;height:92px;background:{PINK};mask:{DRIP} 0 0/598px 92px repeat-x}}
h1{{position:absolute;left:0;right:0;top:142px;margin:0;text-align:center;font:400 138px/.92 Bungee;color:{SUN};transform:rotate(-5deg);text-shadow:{",".join(f"0 {i}px 0 {DEEP}" for i in range(1, 13))}}}
p{{position:absolute;left:0;right:0;bottom:22px;margin:0;text-align:center;color:#fff;font-size:34px;font-weight:800}}
svg.d{{position:absolute;fill:none;stroke-width:13;stroke-linecap:round;stroke-linejoin:round}}</style>
<div class="top"></div><div class="drip"></div>
<svg class="d" style="left:62px;top:250px" width="150" height="150" viewBox="0 0 150 150" stroke="#3CCBF4"><path d="M12 80C36 34 86 34 112 80 86 122 36 122 12 80ZM112 80l28-26v52ZM42 70h.1"/></svg>
<svg class="d" style="right:58px;top:236px" width="150" height="160" viewBox="0 0 150 160" stroke="#3DDC84"><path d="M14 112h122l-24 34H38ZM74 104V14l48 72H74"/></svg>
<h1>Tilt<br>Sketch</h1><p>Move your phone to draw</p>"""


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()

        async def shot(html, w, h, path, alpha=False):
            await pg.set_viewport_size({"width": w, "height": h})
            await pg.goto(ROOT + "/manifest.webmanifest")
            await pg.set_content(f"<style>html,body{{margin:0;width:{w}px;height:{h}px;overflow:hidden}}</style>{html}")
            await pg.evaluate("document.fonts.ready"); await pg.wait_for_timeout(120)
            await pg.screenshot(path=path, omit_background=alpha)

        full = svg(DRIPS + MARK, VIOLET)
        master = "/tmp/tilt-icon.png"
        await shot(full, 1024, 1024, master)
        icon = Image.open(master).convert("RGBA")
        for path, n in [("docs/play-store/icon-512.png", 512), ("icons/icon-512.png", 512), ("icons/icon-192.png", 192), ("icons/apple-touch-icon.png", 180)]:
            icon.resize((n, n), Image.LANCZOS).save(path)
        await shot(svg(DRIPS + f"<g transform='translate(48 62) scale(.8)'>{MARK}</g>", VIOLET), 512, 512, "icons/maskable-512.png")

        await shot(svg(f"<g transform='translate(74 82) scale(.7)'>{MARK}</g>"), 1024, 1024, "/tmp/fg.png", alpha=True)
        await shot(svg(f"<g transform='translate(0 56)'>{DRIPS}</g><rect width='512' height='57' fill='{PINK}'/>", VIOLET), 1024, 1024, "/tmp/bg.png")
        fg, bg = Image.open("/tmp/fg.png").convert("RGBA"), Image.open("/tmp/bg.png").convert("RGBA")
        mask = Image.new("L", (1024, 1024), 0)
        from PIL import ImageDraw
        ImageDraw.Draw(mask).ellipse((0, 0, 1023, 1023), fill=255)
        round_icon = icon.copy(); round_icon.putalpha(mask)
        for d in glob.glob(f"{RES}/mipmap-*dpi"):
            n = Image.open(f"{d}/ic_launcher.png").width; f = Image.open(f"{d}/ic_launcher_foreground.png").width
            icon.resize((n, n), Image.LANCZOS).save(f"{d}/ic_launcher.png")
            round_icon.resize((n, n), Image.LANCZOS).save(f"{d}/ic_launcher_round.png")
            fg.resize((f, f), Image.LANCZOS).save(f"{d}/ic_launcher_foreground.png")
            bg.resize((f, f), Image.LANCZOS).save(f"{d}/ic_launcher_background.png")
        for path in glob.glob(f"{RES}/drawable*/splash.png"):
            w, h = Image.open(path).size; n = int(min(w, h) * .62)
            im = Image.new("RGB", (w, h), VIOLET); m = fg.resize((n, n), Image.LANCZOS)
            im.paste(m, ((w - n) // 2, (h - n) // 2), m); im.save(path)

        await shot(FEATURE, 1024, 500, "docs/play-store/feature-graphic.png")
        Image.open("docs/play-store/feature-graphic.png").convert("RGB").save("docs/play-store/feature-graphic.png")
        await b.close()

asyncio.run(main())
