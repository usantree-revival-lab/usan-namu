from playwright.sync_api import sync_playwright
URL="https://usantree-revival-lab.github.io/usan-namu/home/"
with sync_playwright() as p:
    b=p.chromium.launch()
    for name,w,dpr in [("m390",390,2),("d1440",1440,1)]:
        ctx=b.new_context(viewport={"width":w,"height":900}, device_scale_factor=dpr)
        pg=ctx.new_page(); pg.goto(URL, wait_until="networkidle"); pg.wait_for_timeout(900)
        for sec in ["history","contact"]:
            el=pg.query_selector(f"#{sec}")
            el.screenshot(path=f"work/_usan/home/_shots/v3-{name}-el-{sec}.png")
        ctx.close()
    b.close()
