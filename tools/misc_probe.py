"""시험 (출력만): 알토스 회사 줄을 열었을 때 나오는 내용(회사 사이트 주소·로고)"""
import subprocess, sys
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "playwright"], check=True)
subprocess.run([sys.executable, "-m", "playwright", "install", "--with-deps", "chromium"], check=True, capture_output=True)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1400, "height": 1000})
    reqs = []
    pg.on("request", lambda r: reqs.append(r.url) if r.resource_type in ("fetch", "xhr") or "framercms" in r.url else None)
    pg.goto("https://altos.vc", timeout=60000, wait_until="networkidle"); pg.wait_for_timeout(3000)
    el = pg.get_by_text("Achilles Systems", exact=True).first
    el.scroll_into_view_if_needed(); el.click(); pg.wait_for_timeout(2500)
    box = pg.evaluate("""()=>{const e=[...document.querySelectorAll('p')].find(p=>p.textContent.trim()==='Achilles Systems');let c=e;for(let i=0;i<8&&c;i++)c=c.parentElement;return c?c.outerHTML.slice(0,4000):''}""")
    print("## BOX", box, flush=True)
    print("## LINKS", pg.evaluate("()=>[...document.querySelectorAll('a[href]')].map(a=>a.href).filter(h=>!h.includes('altos.vc')).slice(0,60)"), flush=True)
    print("## REQS", reqs[:30], flush=True)
    b.close()
