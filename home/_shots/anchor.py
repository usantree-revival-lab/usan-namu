from playwright.sync_api import sync_playwright
URL="https://usantree-revival-lab.github.io/usan-namu/home/"
with sync_playwright() as p:
    b=p.chromium.launch()
    ctx=b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2)
    pg=ctx.new_page(); pg.goto(URL, wait_until="networkidle"); pg.wait_for_timeout(800)
    # open at #repair via hash
    pg.goto(URL+"#repair", wait_until="networkidle"); pg.wait_for_timeout(600)
    pg.screenshot(path="work/_usan/home/_shots/v3-m390-anchor-repair.png")
    print("scrollY", pg.evaluate("window.scrollY"))
    b.close()
