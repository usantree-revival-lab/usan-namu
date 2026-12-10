from playwright.sync_api import sync_playwright
URL = "https://usantree-revival-lab.github.io/usan-namu/home/"
import sys
tag = sys.argv[1] if len(sys.argv)>1 else "v1"
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, w, h, dpr in [("m390", 390, 844, 2), ("d1440", 1440, 900, 1)]:
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=dpr)
        pg = ctx.new_page()
        pg.goto(URL, wait_until="networkidle")
        pg.wait_for_timeout(1500)
        pg.screenshot(path=f"work/_usan/home/_shots/{tag}-{name}-full.png", full_page=True)
        pg.screenshot(path=f"work/_usan/home/_shots/{tag}-{name}-top.png")
        hh = pg.evaluate("document.documentElement.scrollHeight")
        print(name, "height", hh)
        # section viewport shots
        for sec in ["map","repair","share","upcycle","places","contact"]:
            el = pg.query_selector(f"#{sec}")
            el.scroll_into_view_if_needed(); pg.wait_for_timeout(300)
            pg.screenshot(path=f"work/_usan/home/_shots/{tag}-{name}-{sec}.png")
        ctx.close()
    b.close()
