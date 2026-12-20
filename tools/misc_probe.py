"""시험 (출력만): 알토스 — 'Firecrawl' 같은 새 회사가 어느 자료 파일에 있는지 (브라우저로 열어 오가는 파일 기록)"""
import subprocess, sys, re
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "playwright"], check=True)
subprocess.run([sys.executable, "-m", "playwright", "install", "--with-deps", "chromium"], check=True, capture_output=True)
from playwright.sync_api import sync_playwright
hits = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1400, "height": 1000})
    def on(r):
        try:
            u = r.url
            if "framercms" in u or u.endswith(".mjs") or "framerusercontent.com/cms" in u:
                body = r.body()
                hits.append((u, len(body), b"Firecrawl" in body, b"Mangomint" in body, b"Achilles" in body))
        except Exception:
            pass
    pg.on("response", on)
    pg.goto("https://altos.vc", timeout=90000); pg.wait_for_timeout(6000)
    for _ in range(12):
        pg.mouse.wheel(0, 2500); pg.wait_for_timeout(700)
    try:
        pg.get_by_text("View More").first.click(timeout=5000); pg.wait_for_timeout(3000)
    except Exception as e:
        print("## VM", str(e)[:100], flush=True)
    b.close()
for h in hits:
    if "framercms" in h[0] or any(h[2:]):
        print("## H", h, flush=True)
print("## N", len(hits), flush=True)
