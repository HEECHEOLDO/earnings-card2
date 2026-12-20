"""전 세계 자산 시총 순위 (순위 탭 '전 세계 자산') — data/rank_global.json

  현재: companiesmarketcap '자산 순위' 상위 100 (주식·금·은·코인·ETF) — 매일
  연말: 회사마다 companiesmarketcap '연말 시가총액' 표 (2005~지난해) — 처음 한 번 + 해마다 1월에 다시
        금·은: 그해 마지막 종가(CNBC 연봉) × 추정 총량 — 지금 총량(사이트 시총 ÷ 오늘 가격)에서 해마다 늘어난 몫을 뺀다
        비트코인: 그해 마지막 종가 × 그해 말 발행량(반감기 일정으로 계산)
  python3 collect_global_rank.py          → 현재만 (연말 자료가 없거나 1월이면 연말도)
  python3 collect_global_rank.py --hist   → 연말도 다시
"""
import datetime as D, html, json, os, re, sys, time, urllib.parse, urllib.request

OUT = "data/rank_global.json"
BASE = "https://companiesmarketcap.com"
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 data bot; +https://heecheoldo.github.io/earnings-card2/)"}
YEARS = list(range(2005, 2026))           # 해마다 (2005년 전은 그 뒤 상장 폐지된 큰 회사 — NTT 도코모·노텔·AOL 등 — 가 빠져 순위가 틀어진다)
GOLD_GROW, SILVER_GROW = 0.016, 0.015          # 해마다 늘어나는 지상 총량 비율 (추정 — 금 생산 연 3천여 톤 ÷ 21만 톤)
NOW = D.datetime.utcnow()


def get(u, tries=3):
    for i in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read().decode("utf-8", "replace")
        except Exception as e:                    # noqa: BLE001
            if "404" in str(e):
                return ""
            print("   받기 실패", u, e, flush=True)
            time.sleep(5 + i * 8)
    return ""


def usd(s):
    m = re.search(r"\$\s*([\d.,]+)\s*([TBMK]?)", s or "")
    if not m:
        return None
    v = float(m.group(1).replace(",", ""))
    return v * {"T": 1e12, "B": 1e9, "M": 1e6, "K": 1e3, "": 1}[m.group(2)]


def txt(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def rows_of(page):
    """순위 표 → [{slug, name, code, cap, country, logo}]"""
    out = []
    for r in re.findall(r"<tr[^>]*>(.*?)</tr>", page, re.S):
        m = re.search(r'href="/(?:[^/"]+/)*?([^/"]+)/(?:marketcap|overview)/"', r) or re.search(r'class="name-td".*?href="/(?:[^"]*/)?([^/"]+)/?"', r, re.S)
        if not m and 'class="company-name"' not in r:
            continue
        name = txt((re.search(r'class="company-name"[^>]*>(.*?)</div>', r, re.S) or [None, ""])[1]) if re.search(r'class="company-name"', r) else ""
        code = txt((re.search(r'class="company-code"[^>]*>(.*?)</div>', r, re.S) or [None, ""])[1]) if re.search(r'class="company-code"', r) else ""
        tds = re.findall(r"<td[^>]*>(.*?)</td>", r, re.S)
        cap = next((usd(txt(t)) for t in tds if re.search(r"\$\s*[\d.,]+\s*[TB]\b", txt(t))), None)
        ctry = txt((re.search(r'class="responsive-hidden">(.*?)</span>', r, re.S) or [None, ""])[1]) if "responsive-hidden" in r else ""
        logo = (re.search(r'src="(/img/company-logos/[^"]+)"', r) or [None, ""])[1]
        if name and cap:
            slug = m.group(1) if m else re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")   # 코인 줄은 링크가 없다 (Bitcoin → bitcoin)
            out.append({"slug": slug, "name": name, "code": re.sub(r"^\d+\s*", "", code), "cap": cap, "country": ctry, "logo": logo})
    return out


def kind(r):
    c, n = r["code"].upper(), r["name"]
    if c.startswith("GOLD"):
        return "gold"
    if c.startswith("SILVER"):
        return "silver"
    if c in ("BTC", "ETH", "USDT", "XRP", "BNB", "SOL", "USDC", "DOGE", "TRX", "ADA") or "crypto" in r["slug"]:
        return "coin"
    if re.search(r"\bETF\b|\bTrust\b|iShares|SPDR|Vanguard .*(ETF|Index)", n):
        return "etf"
    return "stock"


MON = {}                                      # 회사 달마다 시가총액 {slug: {"YYYY-MM": 달러}} — 변천사 영상 '달마다'
HALF = {}                                     # 회사 6월 말 시가총액 {slug: {연도: 달러}} — 같은 페이지의 달마다 차트 자료에서


def history(slug):
    """회사 연말 시가총액 표 → {연도: 달러} (같은 페이지 차트 자료로 6월 말도 HALF 에)"""
    t = get("%s/%s/marketcap/" % (BASE, slug))
    out = {}
    for r in re.findall(r"<tr[^>]*>(.*?)</tr>", t, re.S):
        tds = [txt(x) for x in re.findall(r"<td[^>]*>(.*?)</td>", r, re.S)]
        if len(tds) >= 2 and re.fullmatch(r"(19|20)\d\d", tds[0]):
            v = usd(tds[1])
            if v:
                out[tds[0]] = v
    pts = [(D.datetime.utcfromtimestamp(int(d)).date(), int(m)) for d, m in re.findall(r'\{\s*"d"\s*:\s*(\d{9,10})\s*,\s*"m"\s*:\s*(\d+)\s*\}', t)]
    if pts and out:
        # 차트 값의 단위를 같은 페이지 연말 표와 견줘 맞춘다 (12월 값 ÷ 연말 표 — 가운데 값)
        ks = sorted(out[str(d.year)] / m for d, m in pts if d.month == 12 and str(d.year) in out and m)
        if ks:
            u = ks[len(ks) // 2]
            h = {}
            for d, m in pts:
                if d.month == 6 and m:
                    h[str(d.year)] = m * u
            HALF[slug] = h
            MON[slug] = {"%d-%02d" % (d.year, d.month): m * u for d, m in pts if m and d.year >= 2005}
    return out


def cnbc_year_close(sym):
    t = get("https://ts-api.cnbc.com/harmony/app/bars/%s/1Y/19950101000000/%s000000/adjusted/EST5EDT.json"
            % (urllib.parse.quote(sym), NOW.strftime("%Y%m%d")))
    try:
        bars = json.loads(t)["barData"]["priceBars"]
    except Exception:                              # noqa: BLE001
        return {}
    return {b["tradeTime"][:4]: float(b["close"]) for b in bars}


def btc_supply(year):
    """그해 12월 31일 발행량 — 블록 보상 일정 (2012-11·2016-07·2020-05·2024-04 반감) · 하루 144블록으로 셈"""
    days = (D.date(year, 12, 31) - D.date(2009, 1, 3)).days
    h, s, reward, left = 0, 0.0, 50.0, days * 144
    while left > 0:
        step = min(left, 210000 - h % 210000)
        s += step * reward; left -= step; h += step
        if h % 210000 == 0:
            reward /= 2
    return s


ALIAS = {"GOOG": "GOOGL", "BRK-B": "BRK-A"}


def bslug_of(now):
    return next((r["slug"] for r in now if r["code"].upper() == "BTC"), "bitcoin")


def logo_path(slug, m):
    """카드에 쓸 로고 — 이미 있는 고해상 로고(미국·국내·코인)를 먼저, 없으면 원본 사이트 로고를 logo/global 에 받아 둔다"""
    k, c = m.get("kind"), (m.get("code") or "").upper()
    if k in ("gold", "silver"):
        return "global/" + k
    if c == "BTC":
        return "coin/BTC"
    if c == "ETH":
        return "coin/ETH"
    t = ALIAS.get(c, c)
    if re.fullmatch(r"\d{6}\.K[SQ]", t) and os.path.exists("logo/kr/%s.png" % t[:6]):
        return "kr/" + t[:6]
    if os.path.exists("logo/us/%s.png" % t):
        return "us/" + t
    f = "logo/global/%s.png" % slug
    if not os.path.exists(f) and m.get("logo"):
        b = None
        got = []
        for u in (m["logo"].replace("/64/", "/256/"), m["logo"]):      # 큰 로고와 작은 아이콘을 둘 다 받아
            try:
                x = urllib.request.urlopen(urllib.request.Request(BASE + u, headers=UA), timeout=30).read()
                if x[:4] == b"\x89PNG" or x[:4] == b"RIFF":
                    got.append(x)
            except Exception:                      # noqa: BLE001
                pass
        def squareness(x):
            # 흰·투명 여백을 뺀 그림의 가로세로 비 — 1에 가까울수록 원에 잘 들어간다 (아람코·공상은행은 큰 쪽이 긴 글자 로고)
            try:
                import io
                from PIL import Image, ImageChops
                im = Image.open(io.BytesIO(x)).convert("RGBA")
                bg = Image.new("RGBA", im.size, (255, 255, 255, 0))
                al = im.split()[3].point(lambda v: 255 if v > 30 else 0)
                wh = ImageChops.invert(im.convert("L").point(lambda v: 255 if v > 235 else 0))
                bb = ImageChops.multiply(al, wh).getbbox() or (0, 0, im.width, im.height)
                w_, h_ = bb[2] - bb[0], bb[3] - bb[1]
                return max(w_, h_) / max(1, min(w_, h_)) + (0 if im.width >= 128 else 0.35)   # 비슷하면 큰 그림
            except Exception:                      # noqa: BLE001
                return 99
        if got:
            b = min(got, key=squareness)
        if b:
            try:
                import io
                from PIL import Image, ImageDraw
                im = Image.open(io.BytesIO(b)).convert("RGBA")
                S = 256
                mk = Image.new("L", (S, S), 0); ImageDraw.Draw(mk).ellipse([0, 0, S - 1, S - 1], fill=255)
                out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
                px = im.load(); W, H = im.size
                corners = [px[1, 1], px[W - 2, 1], px[1, H - 2], px[W - 2, H - 2]]
                if all(c[3] > 200 for c in corners):
                    # 네모난 앱 아이콘 모양(가장자리까지 색이 찬 로고) — 원을 꽉 채운다 (아람코가 흰 원 속 네모로 나오던 것)
                    k = max(S / W, S / H) * 1.02
                    big = im.resize((int(W * k) + 1, int(H * k) + 1), Image.LANCZOS)
                    out.paste(big, ((S - big.width) // 2, (S - big.height) // 2))
                    out.putalpha(mk)
                else:
                    # 투명 바탕 로고 — 흰 원 가운데
                    bb = im.getbbox() or (0, 0, W, H); im = im.crop(bb)
                    k = S * 0.64 / max(im.width, im.height); im = im.resize((max(1, int(im.width * k)), max(1, int(im.height * k))), Image.LANCZOS)
                    out.paste(Image.new("RGBA", (S, S), (255, 255, 255, 255)), (0, 0), mk)
                    out.paste(im, ((S - im.width) // 2, (S - im.height) // 2), im)
                os.makedirs("logo/global", exist_ok=True)
                out.save(f)
            except Exception as e:                 # noqa: BLE001
                print("   로고 만들기 실패", slug, e)
    return "global/" + slug if os.path.exists(f) else ""


def main():
    old = {}
    if os.path.exists(OUT):
        old = json.load(open(OUT, encoding="utf-8"))
    page = get(BASE + "/assets-by-market-cap/")
    now = rows_of(page)
    if len(now) < 50:
        print("자산 순위를 못 읽음 (%d줄) — 그대로 둠" % len(now)); sys.exit(0)
    for r in now:
        r["kind"] = kind(r)
    if "--peek" in sys.argv:
        for r in now[:25] + now[-3:]:
            print(r)
        print("ETF·코인·금속", [(r["name"], r["slug"], r["kind"]) for r in now if r["kind"] != "stock"])
        print("GE", history("general-electric"))
        return
    gold = next((r for r in now if r["kind"] == "gold"), None)
    silver = next((r for r in now if r["kind"] == "silver"), None)

    hist = old.get("hist") or {}
    meta = old.get("meta") or {}
    want_hist = "--hist" in sys.argv or not hist or (NOW.month == 1 and old.get("hist_year") != NOW.year) or (NOW.month == 7 and old.get("half_year") != NOW.year)   # 7월: 그해 6월 말 칸
    want_hist = want_hist or old.get("mon_month") != "%d-%02d" % (NOW.year, NOW.month)   # 달이 바뀌면 한 번: 지난달 칸 (회사 페이지 500여 곳 — 10분쯤)
    if want_hist:
        cands = {r["slug"]: r for r in now}
        for p in range(1, 6):                       # 회사 순위 1~500위 — 예전 큰 회사(GE·씨티·인텔·페트로차이나…)도 지금 목록 안에 있다
            pg = get(BASE + ("/page/%d/" % p if p > 1 else "/"))
            rs = rows_of(pg)
            print("  회사 순위 %d쪽: 글 %d · 줄 %d" % (p, len(pg), len(rs)), flush=True)
            for r in rs:
                r["kind"] = "stock"
                cands.setdefault(r["slug"], r)
            time.sleep(3)
        print("연말 표 읽을 곳", len(cands))
        hist = {}
        for i, (slug, r) in enumerate(cands.items()):
            if r["kind"] in ("gold", "silver", "coin"):
                continue
            h = history(slug)
            if h:
                hist[slug] = {y: h[y] for y in map(str, YEARS) if y in h}
            meta[slug] = {k: r[k] for k in ("name", "code", "country", "logo", "kind")}
            time.sleep(0.8)
            if i % 50 == 0:
                print("  ", i, slug, hist.get(slug), flush=True)
        # 금·은·비트코인 연말 (추정)
        gp, sp, bp = cnbc_year_close("@GC.1"), cnbc_year_close("@SI.1"), cnbc_year_close("BTC.CM=")
        if gold and gp.get(str(NOW.year)):
            stock_now = gold["cap"] / gp[str(NOW.year)]
            hist["gold"] = {str(y): round(gp[str(y)] * stock_now * (1 - GOLD_GROW) ** (NOW.year - y)) for y in YEARS if str(y) in gp}
        if silver and sp.get(str(NOW.year)):
            stock_now = silver["cap"] / sp[str(NOW.year)]
            hist["silver"] = {str(y): round(sp[str(y)] * stock_now * (1 - SILVER_GROW) ** (NOW.year - y)) for y in YEARS if str(y) in sp}
        bslug = next((r["slug"] for r in now if r["code"].upper() == "BTC"), "bitcoin")
        hist[bslug] = {str(y): round(bp[str(y)] * btc_supply(y)) for y in YEARS if str(y) in bp and y >= 2010}
        print("금", hist.get("gold"), "은", hist.get("silver"), "비트코인", hist.get(bslug))
    for r in now:
        meta[r["slug"]] = {k: r[k] for k in ("name", "code", "country", "logo", "kind")}
    # 원 자료(companiesmarketcap)가 틀린 구간 — 싣지 않는다 (2026-12 검증)
    #  shell: 2022년 1월 A·B주 통합 전에는 A주만 세어 실제의 약 60% (2013년 말 1,390억$ ↔ A+B 약 2,260억$)
    #  roche: 2012년 12월~2013년 6월만 갑자기 두 배 (앞뒤 달 1,670억·2,090억$ ↔ 3,155~3,875억$)
    BADWIN = {"shell": ("2005-07", "2021-12"), "roche": ("2012-12", "2013-06")}
    def okp(s_, per):                            # per: 'YYYY-MM'
        w = BADWIN.get(s_)
        return not (w and w[0] <= per <= w[1])
    cols = {}
    for y in YEARS:
        ys = str(y)
        lst = sorted(([s, h[ys]] for s, h in hist.items() if ys in h and okp(s, ys + "-12")), key=lambda x: -x[1])[:30]
        if lst:
            cols[ys] = [[s, round(v / 1e8)] for s, v in lst]           # 억달러
    cols["now"] = [[r["slug"], round(r["cap"] / 1e8)] for r in now[:30]]
    # 전 세계 기업만 (시가총액 탭 '전 세계') — 주식만 상위 50, 연말·6월 말·현재 (금·은·코인·ETF 빼고)
    # 회사만: 금·은·백금 같은 원자재(나라가 없고 '.XM' 로고)·코인·ETF 는 뺀다 (2026-12 백금이 끼어 있었다)
    isst = lambda s_: ((meta.get(s_) or {}).get("kind", "stock") == "stock" and s_ not in ("gold", "silver", "platinum", "palladium", "copper")
                       and s_ != bslug_of(now) and ".XM." not in ((meta.get(s_) or {}).get("logo") or "") and bool((meta.get(s_) or {}).get("country", "x")))
    half = HALF if HALF else (old.get("half_hist") or {})
    stocks, stocks_h = {}, {}
    for y in YEARS + [NOW.year]:
        ys = str(y)
        if y in YEARS:
            lst = sorted(([s_, h[ys]] for s_, h in hist.items() if ys in h and isst(s_) and okp(s_, ys + "-12")), key=lambda x: -x[1])[:50]
            if len(lst) >= 10:
                stocks[ys] = [[s_, round(v / 1e8)] for s_, v in lst]
        if y < NOW.year or NOW.month >= 7:
            lst = sorted(([s_, h[ys]] for s_, h in half.items() if ys in h and isst(s_) and okp(s_, ys + "-06")), key=lambda x: -x[1])[:50]
            if len(lst) >= 10:
                stocks_h[ys] = [[s_, round(v / 1e8)] for s_, v in lst]
    stocks["now"] = [[r["slug"], round(r["cap"] / 1e8)] for r in now if r["kind"] == "stock" and isst(r["slug"])][:50]
    MONF = "data/_global_monthly_hist.json"     # 회사별 달마다 값 (큰 파일 — 화면은 안 읽는다)
    if MON:
        json.dump(MON, open(MONF, "w", encoding="utf-8"), separators=(",", ":"))
    mon = MON if MON else (json.load(open(MONF, encoding="utf-8")) if os.path.exists(MONF) else {})
    stocks_m = {}
    last_m = "%d-%02d" % (NOW.year, NOW.month)
    for ym in sorted({k for h in mon.values() for k in h}):
        if ym >= last_m:                         # 이번 달은 아직 안 끝났다 — '현재' 칸이 맡는다
            continue
        lst = sorted(([s_, h[ym]] for s_, h in mon.items() if ym in h and isst(s_) and okp(s_, ym)), key=lambda x: -x[1])[:50]
        if len(lst) >= 10:
            stocks_m[ym] = [[s_, round(v / 1e8)] for s_, v in lst]
    # 검증: 12월 칸과 연말 표 상위 5곳이 같은 회사·비슷한 값(±8%)인지
    bad = []
    for ys, c in stocks.items():
        mm = stocks_m.get(ys + "-12")
        if ys == "now" or not mm:
            continue
        a_, b_ = dict(c[:5]), dict(mm[:10])
        for s_, v in a_.items():
            if s_ not in b_ or abs(b_[s_] / v - 1) > 0.08:
                bad.append((ys, s_, v, b_.get(s_)))
    print("전 세계 기업 달마다 %d달 · 12월과 연말 표 다른 곳 %d: %s" % (len(stocks_m), len(bad), bad[:10]))
    for s_, h in hist.items():
        if s_ not in meta and s_ == bslug_of(now):
            meta[s_] = {"name": "Bitcoin", "code": "BTC", "country": "", "logo": "", "kind": "coin"}
    used = {s for c in cols.values() for s, _ in c[:20]} | {s for c in list(stocks.values()) + list(stocks_h.values()) + list(stocks_m.values()) for s, _ in c[:50]}   # 영상에 나올 회사 로고는 모두 받아 둔다
    for s_ in used:
        if s_ in meta:
            meta[s_]["lp"] = logo_path(s_, meta[s_])
    et = NOW - D.timedelta(hours=5)                 # 미국 동부 (겨울) — 장 마감(16시) 전이면 전 평일 종가
    ad = (et - D.timedelta(hours=16)).date()
    while ad.weekday() >= 5:
        ad -= D.timedelta(days=1)
    out = {"updated": NOW.strftime("%Y-%m-%d"), "asof": ad.isoformat(), "unit": "억달러",
           "source": "companiesmarketcap (자산 순위 · 연말 시가총액) · 금·은·비트코인 연말은 CNBC 연말 종가 × 추정 총량",
           "cols": cols, "stocks": stocks, "stocks_half": stocks_h, "stocks_monthly": stocks_m,
           "meta": {s: meta[s] for c in list(cols.values()) + list(stocks.values()) + list(stocks_h.values()) + list(stocks_m.values()) for s, _ in c if s in meta},
           "hist": hist, "half_hist": half, "hist_year": NOW.year if want_hist else old.get("hist_year"),
           "half_year": NOW.year if (want_hist and NOW.month >= 7) else old.get("half_year"),
           "mon_month": "%d-%02d" % (NOW.year, NOW.month) if want_hist else old.get("mon_month")}
    print("전 세계 기업: 연말 %d개 해 · 6월 말 %d개 해 · 현재 %d곳" % (len(stocks) - 1, len(stocks_h), len(stocks["now"])))
    json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    for k, c in cols.items():
        print(k, [m for m, _ in c[:12]])


if __name__ == "__main__":
    main()
