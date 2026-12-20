"""시험 (출력만): dividend.com 배당왕 2쪽 — 브라우저로 넘기며 요청 기록"""
import subprocess, sys
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "playwright"], check=True)
subprocess.run([sys.executable, "-m", "playwright", "install", "--with-deps", "chromium"], check=True, capture_output=True)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36")
    reqs = []
    pg.on("request", lambda r: reqs.append(r.method + " " + r.url) if "dividend.com" in r.url and r.resource_type in ("xhr", "fetch") else None)
    pg.goto("https://www.dividend.com/dividend-kings/", timeout=60000); pg.wait_for_timeout(4000)
    n0 = len(reqs)
    try:
        pg.locator("[data-table-pagination-target='rightArrow'], button[data-action*='nextPage']").first.click(timeout=10000)
    except Exception as e:
        print("## CLICKERR", str(e)[:300], flush=True)
    pg.wait_for_timeout(5000)
    print("## REQS", reqs[n0:][:20], flush=True)
    tk = pg.eval_on_selector_all("[data-uuid]", "els=>els.map(e=>e.getAttribute('data-uuid').split('*')[0]+':'+((e.innerText.match(/(\\d+) yrs/)||[])[1]||''))")
    print("## ROWS", len(tk), tk, flush=True)
    print("## MODAL", pg.evaluate("()=>[...document.querySelectorAll('[class*=modal]')].filter(e=>e.offsetParent).map(e=>e.innerText.slice(0,200))")[:3], flush=True)
    b.close()
