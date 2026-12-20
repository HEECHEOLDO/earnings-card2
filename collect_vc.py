#!/usr/bin/env python3
"""VC 포트폴리오 → data/vc.json + logo/vc/<투자사>/<번호>.png   (인포그래픽 'VC가 먼저 알아본 회사들')

자료는 투자사 공식 홈페이지 포트폴리오 화면만 쓴다 (로그인·유료 사이트는 안 씀).
 - 매쉬업벤처스: 회사 카드마다 이름 + 로고 그림 (홈페이지에 올린 로고를 그대로 받는다)
 - 프라이머: 포트폴리오 노트 제목 + 노트 대표 그림(프라이머가 올린 회사 로고). 없으면 회사 홈페이지 아이콘
 - 알토스벤처스: 회사 이름(현재·회수). 로고는 회사 줄을 눌러 펼치면 나오는 알토스가 올린 로고 그림
   (화면을 실제로 열어야 보여서 브라우저(playwright)로 하나씩 펼쳐 읽는다). 못 받으면 사이트에 있는 같은 회사 로고(이름 대조표)
로고를 못 받은 회사는 이름만 (틀린 그림을 붙이지 않는다).
"""
import io, json, os, re, sys, time, html, urllib.request, urllib.parse
from datetime import datetime, timezone

UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"}
OUT = "data/vc.json"


def get(url, binary=False, timeout=30):
    for i in range(2):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout).read()
            return r if binary else r.decode("utf-8", "ignore")
        except Exception:                          # noqa: BLE001
            time.sleep(2)
    return None


def save_logo(raw, path, min_px=48):
    """그림을 PNG 로 (투명 배경 유지) — 너무 작으면 버린다"""
    try:
        from PIL import Image
        im = Image.open(io.BytesIO(raw))
        im.load()
        if getattr(im, "n_frames", 1) > 1:
            im.seek(0)
        im = im.convert("RGBA")
        if max(im.size) < min_px:
            return False
        if max(im.size) > 600:
            k = 600 / max(im.size)
            im = im.resize((max(1, int(im.width * k)), max(1, int(im.height * k))))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        im.save(path, "PNG", optimize=True)
        return True
    except Exception:                              # noqa: BLE001
        return False


def mashup():
    base = "https://www.mashupventures.co/portfolio"
    t = get(base)
    out = []
    if not t:
        return None
    for m in re.finditer(r'<a class="catalog-card company-card"[^>]*>(.*?)</a>', t, re.S):
        b = m.group(1)
        nm = re.search(r"<h3>(.*?)</h3>", b, re.S)
        src = re.search(r'<img[^>]+src="([^"]+)"', b)
        if not nm:
            continue
        name = html.unescape(re.sub(r"<[^>]+>", "", nm.group(1))).strip()
        out.append({"n": name, "img": urllib.parse.urljoin(base, src.group(1)) if src else None})
    return out


def primer():
    t = get("https://www.primer.kr")
    if not t:
        return None
    t = t.replace('\\"', '"')
    out, seen = [], set()
    for m in re.finditer(r'"type":"note","channel":null,"post":null,"note":\{"id":"[^"]+".{0,200}?"title":"(.*?)","visibility".{0,1500}?"customField":(\{[^{}]*\})(.{0,400}?"representativeImage":\{"blockId":"[^"]*","path":"([^"]+)")?', t, re.S):
        title = html.unescape(m.group(1)).strip()
        site = re.findall(r'"(https?://[^"]+)"', m.group(2))
        nm = re.sub(r"\s*\(.*?\)\s*$", "", title).strip()
        if not nm or nm in seen or re.search(r'["\\{}]|^primer', nm, re.I) or len(nm) > 30:   # 회사 이름이 아닌 노트(소개 글 등)는 뺀다
            continue
        seen.add(nm)
        img = m.group(4).replace("\\u0026", "&") if m.group(4) else None     # 프라이머가 노트에 올린 회사 로고 그림
        out.append({"n": nm, "exit": bool(re.search(r"매각|상장|인수|IPO|exit", title, re.I)), "site": site[0] if site else None, "img": img})
    return out


def site_icon(site):
    """회사 홈페이지가 직접 내건 아이콘 — 가장 큰 것"""
    t = get(site, timeout=20)
    if not t:
        return None
    best, bs = None, 0
    for m in re.finditer(r"<link[^>]+>", t, re.I):
        tag = m.group(0)
        if not re.search(r'rel="[^"]*(icon|apple-touch-icon)[^"]*"', tag, re.I):
            continue
        h = re.search(r'href="([^"]+)"', tag)
        if not h:
            continue
        sz = re.search(r'sizes="(\d+)x\d+"', tag)
        s = int(sz.group(1)) if sz else (180 if "apple-touch" in tag.lower() else 32)
        if s > bs:
            best, bs = urllib.parse.urljoin(site, html.unescape(h.group(1))), s
    if not best:
        best = urllib.parse.urljoin(site, "/apple-touch-icon.png")
    return best


# 알토스 회사 이름 → 사이트에 이미 있는 로고 (data/unlisted 의 공식 로고, 국내 상장사 로고)
ALTOS_KO = {
    "Viva Republica": ("토스", "unlisted/01212921"), "Danggeun Market": ("당근", "unlisted/01547845"), "Dunamu": ("두나무", "unlisted/01310241"),
    "Zigbang": ("직방", "unlisted/01134766"), "Wad (dba Catch Table)": ("캐치테이블", "unlisted/01629936"), "KREAM": ("KREAM", "unlisted/01529876"),
    "ZIGZAG": ("지그재그", "unlisted/01372117"), "Channel Corporation": ("채널톡", "unlisted/01648560"), "Backpackr": ("아이디어스", "unlisted/01377158"),
    "Kmong": ("크몽", "unlisted/01369548"), "Laundrygo": ("런드리고", "unlisted/01552476"), "SpoonLabs": ("스푼", "unlisted/01375804"),
    "MyRealTrip": ("마이리얼트립", "unlisted/01451043"), "Coupang": ("쿠팡", "unlisted/01019166"), "Woowa Brothers": ("배달의민족", "unlisted/01063273"),
    "Krafton": ("크래프톤", "kr/259960"), "Green Car": ("그린카", "unlisted/00992242"), "Socar": ("쏘카", "kr/403550"), "Hyperconnect": ("하이퍼커넥트", None),
    "Toss Bank": ("토스뱅크", None), "Roblox": ("로블록스", "us/RBLX"), "29cm": ("29CM", None), "Syntekabio": ("신테카바이오", "kr/226330"),
}


def altos():
    t = get("https://altos.vc")
    if not t:
        return None
    names = [html.unescape(x).strip() for x in re.findall(r'data-framer-name="Company"[^>]*><p[^>]*>(.*?)</p>', t)]
    # 같은 목록이 화면 크기별로 여러 번 들어 있다 → 처음 나온 순서대로 한 번씩, '회수(Exited)' 묶음 표시
    # 화면 글에서 'Exited Companies' 다음 ~ 'All Regions'(다음 목록 시작) 사이 이름 = 회수(상장·매각)한 회사
    txt = html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", re.sub(r"<script.*?</script>|<style.*?</style>", " ", t, flags=re.S))))
    i = txt.find("Exited Companies"); j = txt.find("All Regions", i) if i >= 0 else -1
    seg = " " + txt[i + 16: j if j > 0 else i + 3000] + " " if i >= 0 else ""
    out = []
    for n in dict.fromkeys(names):
        k = ALTOS_KO.get(n)
        out.append({"n": k[0] if k else n, "en": n, "logo": k[1] if k and k[1] else None, "exit": (" " + n + " ") in seg})
    return out


def altos_logos(names):
    """{영문 이름: 로고 그림 주소} — 알토스 홈페이지에서 회사 줄을 하나씩 펼쳐 'Logo' 칸의 그림을 읽는다"""
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("playwright 없음 — 알토스 로고는 대조표만")
        return {}
    JS = """(n) => {
      const ps = [...document.querySelectorAll('[data-framer-name="Company"] p')].filter(p => p.textContent.trim() === n && p.offsetParent);
      const p = ps[0]; if (!p) return null;
      let box = p; while (box && !/^Accordion/.test(box.getAttribute('data-framer-name') || '')) box = box.parentElement;
      const im = box && box.querySelector('[data-framer-name="Logo"] img');
      return im ? im.src : '';
    }"""
    out = {}
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        pg = b.new_page(viewport={"width": 1400, "height": 1000}, user_agent=UA["User-Agent"])
        pg.goto("https://altos.vc", timeout=90000, wait_until="networkidle")
        pg.wait_for_timeout(3000)
        for n in names:
            try:
                h = pg.evaluate_handle("""(n) => [...document.querySelectorAll('[data-framer-name="Company"] p')].find(p => p.textContent.trim() === n && p.offsetParent) || null""", n)
                el = h.as_element()
                if not el:
                    continue
                el.scroll_into_view_if_needed(); el.click()
                src = None
                for _ in range(20):
                    pg.wait_for_timeout(200)
                    src = pg.evaluate(JS, n)
                    if src:
                        break
                if src:
                    out[n] = src.split("?")[0]
                el.click(); pg.wait_for_timeout(250)     # 다시 접는다
            except Exception as e:                       # noqa: BLE001
                print("  알토스 펼치기 실패", n, str(e)[:80])
        b.close()
    print("알토스 로고 그림 %d / %d" % (len(out), len(names)))
    return out


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    old = json.load(open(OUT)) if os.path.exists(OUT) else {"vcs": []}
    oldv = {v["id"]: v for v in old.get("vcs", [])}
    vcs = []
    m = mashup()
    if m:
        cos = []
        for i, c in enumerate(m):
            p = "logo/vc/mashup/%03d.png" % i
            ok = bool(c["img"]) and save_logo(get(c["img"], binary=True) or b"", p)
            cos.append({"n": c["n"], "logo": p[5:-4] if ok else None, "wide": True})
        vcs.append({"id": "mashup", "n": "매쉬업벤처스", "src": "mashupventures.co", "cos": cos})
        print("매쉬업 %d곳 · 로고 %d" % (len(cos), sum(1 for c in cos if c["logo"])))
    elif "mashup" in oldv:
        vcs.append(oldv["mashup"])
    p = primer()
    if p:
        cos = []
        for i, c in enumerate(p):
            path = "logo/vc/primer/%03d.png" % i
            ok = bool(c.get("img")) and save_logo(get(c["img"], binary=True) or b"", path, min_px=96)
            if not ok and c["site"]:
                ic = site_icon(c["site"])
                ok = bool(ic) and save_logo(get(ic, binary=True) or b"", path, min_px=96)
            cos.append({"n": c["n"], "logo": path[5:-4] if ok else None, "exit": c["exit"]})
            time.sleep(0.2)
        vcs.append({"id": "primer", "n": "프라이머", "src": "primer.kr", "cos": cos})
        print("프라이머 %d곳 · 로고 %d" % (len(cos), sum(1 for c in cos if c["logo"])))
    elif "primer" in oldv:
        vcs.append(oldv["primer"])
    a = altos()
    if a:
        srcs = altos_logos([c["en"] for c in a])
        for i, c in enumerate(a):
            u = srcs.get(c["en"])
            path = "logo/vc/altos/%03d.png" % i
            if u and save_logo(get(u, binary=True) or b"", path):
                c["logo"] = path[5:-4]
                c["wide"] = True
        vcs.append({"id": "altos", "n": "알토스벤처스", "src": "altos.vc", "cos": a})
        print("알토스 %d곳 · 로고 %d · 회수 %d" % (len(a), sum(1 for c in a if c["logo"]), sum(1 for c in a if c["exit"])))
    elif "altos" in oldv:
        vcs.append(oldv["altos"])
    bad = [v["id"] for v in vcs if len(v["cos"]) < 5]
    if bad or len(vcs) < 3:
        print("검증 실패 — 저장 안 함:", bad, len(vcs))
        return 1
    order = {"altos": 0, "primer": 1, "mashup": 2}
    vcs.sort(key=lambda v: order.get(v["id"], 9))
    json.dump({"v": 2, "asof": now, "vcs": vcs}, open(OUT, "w"), ensure_ascii=False, separators=(",", ":"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
