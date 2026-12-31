#!/usr/bin/env python3
"""VC 포트폴리오 → data/vc.json + logo/vc/<투자사>/<번호>.png   (인포그래픽 'VC가 먼저 알아본 회사들')

자료는 투자사 공식 홈페이지 포트폴리오 화면만 쓴다 (로그인·유료 사이트는 안 씀).
 - 매쉬업벤처스: 회사 카드마다 이름 + 로고 그림 (홈페이지에 올린 로고를 그대로 받는다)
 - 프라이머: 포트폴리오 노트 제목 + 노트 대표 그림(프라이머가 올린 회사 로고). 없으면 회사 홈페이지 아이콘
 - 알토스벤처스: 회사 이름(현재·회수). 로고는 회사 줄을 눌러 펼치면 나오는 알토스가 올린 로고 그림
   (페이지가 읽어 오는 회사 목록 자료 파일(Framer CMS)에 로고·'Exited' 표시가 함께 있다). 못 받으면 사이트에 있는 같은 회사 로고(이름 대조표)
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
        if raw.lstrip()[:5] in (b"<?xml", b"<svg ") or b"<svg" in raw[:400]:   # SVG 로고는 그림으로 바꿔서
            import cairosvg
            raw = cairosvg.svg2png(bytestring=raw, output_width=600)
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


ALTOS_BAD_LOGO = {"Achilles Systems"}   # 자료 파일에서 다른 회사(OnlinePajak) 로고가 붙어 나온다 (2026-12-31 전수 검증) — 이름만
ALTOS_CMS = ["https://framerusercontent.com/cms/44nd3g4MxkTPNSUGrFuU/KRJMYCKYxi0haGeENcjB/owvGahTaa-chunk-default-0.framercms"]   # 찾지 못하면 쓰는 주소 (2026-12 확인)


def altos_cms(page):
    """알토스 홈페이지 회사 목록 자료(Framer CMS 묶음 파일) → {영문 이름: {"logo": 그림 주소, "exit": 회수 여부}}
    회사 줄을 펼치면 보이는 로고·'Exited' 표시가 이 파일에 들어 있다. 파일 주소는 페이지 스크립트에서 찾는다."""
    urls, seen, q = [], set(), re.findall(r'https://framerusercontent\.com/[^"\' )]+\.mjs', page or "")
    while q and len(seen) < 80:
        u = q.pop(0)
        if u in seen:
            continue
        seen.add(u)
        s = get(u) or ""
        for x in re.findall(r'["\']([^"\']*?chunk-default-\d+\.framercms)["\']', s):
            full = urllib.parse.urljoin(u, x)
            if full not in urls:
                urls.append(full)
        q += [urllib.parse.urljoin(u, x) for x in re.findall(r'["\'](\.{0,2}/?[A-Za-z0-9_./-]+\.mjs)["\']', s) if "framerusercontent" in urllib.parse.urljoin(u, x)]
    out, seen = [], set()
    for u in urls + [x for x in ALTOS_CMS if x not in urls]:
        raw = get(u, binary=True)
        if not raw:
            continue
        t = raw.decode("utf-8", "ignore")
        for rec in re.split(r"\x00\x00\x00\x02id\x0c", t)[1:]:
            strs = re.findall(r"\x0c\x00\x00[\x00-\x02][\x00-\xff]([^\x00]{1,300})", rec)
            nm = None
            for i in range(len(strs) - 1):        # 회사 이름 바로 뒤에 그 이름으로 만든 주소 조각(slug)이 온다
                a, b = strs[i].strip(), strs[i + 1]
                if re.fullmatch(r"[a-z0-9-]+", b) and re.sub(r"[^a-z0-9]", "", a.lower())[:4] == re.sub(r"[^a-z0-9]", "", b)[:4]:
                    nm = a
                    break
            if not nm or nm in seen or nm.lower() == "test":
                continue
            seen.add(nm)
            m = re.search(r'\{"src":"(https://framerusercontent\.com/images/[^"?]+)', rec)
            w = re.search(r'"(https?://[^"\s]+)"', rec)            # 회사 홈페이지 주소 칸
            out.append({"en": html.unescape(nm), "logo": m.group(1) if m else None, "exit": "\x06Exited" in rec,
                        "site": w.group(1) if w and "framerusercontent" not in w.group(1) else None})
    print("알토스 CMS 파일 %d개 · 회사 %d (회수 %d · 로고 주소 %d)" % (len(urls) or len(ALTOS_CMS), len(out), sum(1 for c in out if c["exit"]), sum(1 for c in out if c["logo"])))
    return out


def altos_open(names, limit_s=480):
    """자료 파일에 없는 회사(새로 넣은 곳)만 — 브라우저로 회사 줄을 펼쳐 로고 그림 주소를 읽는다. {영문 이름: 주소}"""
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("playwright 없음 — 새 회사 로고는 건너뜀")
        return {}
    FIND = """(n) => [...document.querySelectorAll('[data-framer-name="Company"] p')].find(p => p.textContent.trim() === n && p.offsetParent) || null"""
    IMG = """(n) => { const p = [...document.querySelectorAll('[data-framer-name="Company"] p')].find(p => p.textContent.trim() === n && p.offsetParent);
      let b = p; while (b && !/^Accordion/.test(b.getAttribute('data-framer-name') || '')) b = b.parentElement;
      const im = b && b.querySelector('[data-framer-name="Logo"] img'); return im ? im.src : ''; }"""
    out, t0 = {}, time.time()
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        pg = b.new_page(viewport={"width": 1400, "height": 1000})
        pg.set_default_timeout(4000)
        pg.goto("https://altos.vc", timeout=60000, wait_until="domcontentloaded")
        pg.wait_for_timeout(5000)
        for _ in range(12):                              # 목록 아래 'View More' 를 눌러 숨은 회사까지 펼친다
            try:
                vm = pg.get_by_text("View More", exact=True).first
                if not vm.is_visible():
                    break
                vm.scroll_into_view_if_needed(); vm.click(force=True); pg.wait_for_timeout(1500)
            except Exception:                            # noqa: BLE001
                break
        for n in names:
            if time.time() - t0 > limit_s:
                print("  시간 다 됨 — 나머지는 다음 달에", flush=True)
                break
            try:
                el = pg.evaluate_handle(FIND, n).as_element()
                if not el:
                    continue
                el.scroll_into_view_if_needed(); el.click(force=True)   # 위에 겹친 투명 층이 있어도 누른다
                for _ in range(15):
                    pg.wait_for_timeout(200)
                    src = pg.evaluate(IMG, n)
                    if src:
                        out[n] = src.split("?")[0]
                        break
                el.click(force=True)
            except Exception as e:                       # noqa: BLE001
                print("  펼치기 실패", n, str(e)[:60], flush=True)
        b.close()
    print("알토스 새 회사 로고 %d / %d (브라우저)" % (len(out), len(names)), flush=True)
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
        cms = altos_cms(get("https://altos.vc"))
        if len(cms) >= 100:                          # 회사 목록 자료가 온전하면 그것을 기준으로 (회수한 회사 포함 전체 포트폴리오)
            shown = set(c["en"] for c in a)
            cms = [c for c in cms if c["exit"] or c["en"] in shown]   # 홈페이지 목록에 보이는 회사 + 회수한 회사만 (자료 파일에만 남은 옛 항목은 뺀다)
            have = set(c["en"] for c in cms)
            a = [{"n": ALTOS_KO[c["en"]][0] if c["en"] in ALTOS_KO else c["en"], "en": c["en"], "logo": None, "exit": c["exit"], "src": c["logo"], "site": c["site"]} for c in cms] + \
                [dict(c, src=None) for c in a if c["en"] not in have]
            rest = [c for c in a if not c["src"] and not c["logo"]]
            got = altos_open([c["en"] for c in rest]) if rest else {}
            for c in rest:
                c["src"] = got.get(c["en"])
        for i, c in enumerate(a):
            u = c.pop("src", None)
            if c["en"] in ALTOS_BAD_LOGO:
                u = None
            path = "logo/vc/altos/%03d.png" % i
            if u and save_logo(get(u, binary=True) or b"", path):
                c["logo"] = path[5:-4]
                c["wide"] = True
            elif not c["logo"] and c["en"] in ALTOS_KO and ALTOS_KO[c["en"]][1]:
                c["logo"] = ALTOS_KO[c["en"]][1]
        vcs.append({"id": "altos", "n": "알토스벤처스", "src": "altos.vc", "cos": a})
        print("알토스 %d곳 · 로고 %d · 회수 %d" % (len(a), sum(1 for c in a if c["logo"]), sum(1 for c in a if c["exit"])))
    elif "altos" in oldv:
        vcs.append(oldv["altos"])
    import hashlib
    for v in vcs:     # 투자사 홈페이지가 다른 회사 로고를 잘못 붙여 둔 곳(같은 그림이 여러 회사에)
        grp = {}
        for c in v["cos"]:
            f = "logo/%s.png" % c["logo"] if c.get("logo") else None
            if f and f.startswith("logo/vc/") and os.path.exists(f):
                grp.setdefault(hashlib.md5(open(f, "rb").read()).hexdigest(), []).append(c)
        for cs in grp.values():
            if len(cs) < 2:
                continue
            ko = [c for c in cs if c.get("en") in ALTOS_KO]
            keep = None if ko else cs[0]     # 국내 회사가 끼어 있으면 누구 것인지 확실치 않아 모두 빼고 사이트에 있는 그 회사 로고로
            print("  같은 로고 그림: %s → %s" % ([c.get("en") or c["n"] for c in cs], keep and (keep.get("en") or keep["n"])))
            for c in cs:
                if c is keep:
                    continue
                f = "logo/%s.png" % c["logo"]
                if os.path.exists(f) and c["logo"].startswith("vc/"):
                    os.remove(f)
                c.pop("wide", None)
                k = ALTOS_KO.get(c.get("en"))
                c["logo"] = k[1] if k and k[1] else None
        for i, c in enumerate(v["cos"]):   # 그래도 로고가 없으면 그 회사 홈페이지가 직접 내건 아이콘
            site = c.pop("site", None)
            if c.get("logo") or not site:
                continue
            ic = site_icon(site)
            path = "logo/vc/%s/%03d.png" % (v["id"], i)
            if ic and save_logo(get(ic, binary=True) or b"", path, min_px=96):
                c["logo"] = path[5:-4]
                print("  홈페이지 아이콘으로: %s" % (c.get("en") or c["n"]))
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
