"""시험 (출력만, probe 가지에서만): 공식 홈페이지를 실제 브라우저로 열어 로고 부분을 그림으로 받기.
줄 형식 (tools/misc_probe_codes.txt): 코드|검색어|도메인(비우면 검색)|en(영어 검색이면)
"""
import os, re, sys, json, time, base64, subprocess, urllib.parse, urllib.request, ssl
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "playwright==1.47.0"], check=False)
subprocess.run([sys.executable, "-m", "playwright", "install", "--with-deps", "chromium"], check=False,
               stdout=subprocess.DEVNULL)
from playwright.sync_api import sync_playwright

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36"
CTX = ssl.create_default_context(); CTX.check_hostname = False; CTX.verify_mode = ssl.CERT_NONE
BAD = ("namu.wiki", "wikipedia", "naver.com", "daum.net", "youtube", "instagram", "facebook", "tistory", "blog",
       "saramin", "jobkorea", "catch.co.kr", "thevc", "nicebiz", "kreport", "linkedin", "news", "incruit", "albamon",
       "wanted", "jobplanet", "dart.fss", "bizno", "x.com", "twitter", "kakao", "coupang", "11st", "gmarket",
       "duckduckgo", "bing.com", "yahoo", "investing.com", "stockanalysis", "marketscreener", "bloomberg", "reuters",
       "sec.gov", "macrotrends", "zoominfo", "crunchbase", "pitchbook", "wikiwand", "dnb.com", "glassdoor",
       "simplywall", "seekingalpha", "nasdaq.com", "finviz", "tradingview", "morningstar", "fool.com", "cnbc",
       "marketwatch", "benzinga", "globenewswire", "prnewswire", "businesswire", "ycharts", "google.", "msn.com",
       "rocketpunch", "innoforest", "venturesquare", "platum", "hankyung", "mk.co.kr", "chosun", "joongang",
       "donga", "edaily", "mt.co.kr", "etnews", "zdnet", "asiae", "fnnews", "sedaily", "yna.co.kr", "nate.com",
       "teamblind", "brunch", "medium.com", "apple.com", "play.google")


def raw(u, t=15):
    return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8"}),
                                  timeout=t, context=CTX).read()


def search(q):
    out = []
    try:
        h = raw("https://html.duckduckgo.com/html/?q=" + urllib.parse.quote(q)).decode("utf-8", "ignore")
        out += [urllib.parse.unquote(x) for x in re.findall(r'uddg=([^&"]+)', h)]
    except Exception as e:
        print("## SERR ddg", q, str(e)[:60], flush=True)
    if not out:
        try:
            h = raw("https://www.bing.com/search?setlang=ko&q=" + urllib.parse.quote(q)).decode("utf-8", "ignore")
            out += re.findall(r'<h2[^>]*><a[^>]+href="(https?://[^"]+)"', h)
        except Exception as e:
            print("## SERR bing", q, str(e)[:60], flush=True)
    out = [x for x in dict.fromkeys(out) if x.startswith("http") and not any(b in x.lower() for b in BAD)]
    return out[:2]


def emit(code, tag, b):
    if b and 120 < len(b) < 600000:
        print("## IMG %s %s 0 %s" % (code, tag, base64.b64encode(b).decode()), flush=True)


JS = r"""() => {
  const out = [];
  const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
    return r.width >= 24 && r.height >= 12 && r.top < 400 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05; };
  const sel = ['header [class*=logo i] img','header [class*=logo i] svg','[class*=logo i] img','[id*=logo i] img',
    'img[class*=logo i]','img[alt*=logo i]','img[src*=logo i]','img[alt*=로고]','[class*=logo i] svg','[id*=logo i] svg',
    'h1 img','h1 svg','header a img','header a svg','a[class*=logo i]','[class*=logo i]','[id*=logo i]','h1 a'];
  const seen = new Set();
  for (const s of sel) for (const e of document.querySelectorAll(s)) {
    if (seen.has(e) || !vis(e)) continue; seen.add(e);
    const r = e.getBoundingClientRect();
    if (r.width > 700 || r.height > 300) continue;
    e.setAttribute('data-lp', out.length);
    out.push({i: out.length, tag: e.tagName, src: e.currentSrc || e.src || '', w: r.width, h: r.height,
              cls: (e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className || '').toString().slice(0, 40)});
    if (out.length >= 4) return out;
  }
  return out;
}"""
META = r"""() => {
  const q = s => [...document.querySelectorAll(s)].map(e => e.href || e.content).filter(Boolean);
  return {og: q('meta[property="og:image"]').slice(0,1), touch: q('link[rel*=apple-touch-icon i]').slice(-1),
          icon: q('link[rel~=icon i]').slice(-2), title: document.title.slice(0, 80)};
}"""


def visit(pg, code, k, url):
    try:
        pg.goto(url, timeout=25000, wait_until="domcontentloaded")
        pg.wait_for_timeout(3500)
    except Exception as e:
        print("## ERR", code, url[:90], str(e)[:80].replace("\n", " "), flush=True)
        return
    try:
        m = pg.evaluate(META)
        cand = pg.evaluate(JS)
    except Exception as e:
        print("## ERR", code, "eval", str(e)[:60], flush=True); return
    print("## PAGE", code, k, pg.url[:120], "|", m.get("title"), "|", json.dumps(cand, ensure_ascii=False)[:400], flush=True)
    for c in cand:
        try:
            emit(code, "%s_e%d" % (k, c["i"]), pg.locator('[data-lp="%d"]' % c["i"]).first.screenshot(timeout=8000, omit_background=True))
        except Exception as e:
            print("## SHOTERR", code, c["i"], str(e)[:60], flush=True)
        if c.get("src") and not c["src"].startswith("data:"):
            try:
                r = pg.request.get(c["src"], timeout=15000)
                if r.ok: emit(code, "%s_r%d.%s" % (k, c["i"], c["src"].split("?")[0].rsplit(".", 1)[-1][:4]), r.body())
            except Exception as e:
                print("## RAWERR", code, c["src"][:80], str(e)[:50], flush=True)
    for nm in ("og", "touch", "icon"):
        for j, u in enumerate(m.get(nm) or []):
            if u.startswith("data:"): continue
            try:
                r = pg.request.get(u, timeout=15000)
                if r.ok: emit(code, "%s_%s%d.%s" % (k, nm, j, u.split("?")[0].rsplit(".", 1)[-1][:4]), r.body())
            except Exception as e:
                print("## RAWERR", code, u[:80], str(e)[:50], flush=True)


lines = [l.strip().split("|") for l in open(os.path.join(ROOT, "tools", "misc_probe_codes.txt"), encoding="utf-8") if l.strip()]
with sync_playwright() as p:
    br = p.chromium.launch()
    cx = br.new_context(user_agent=UA, locale="ko-KR", device_scale_factor=3, viewport={"width": 1366, "height": 900},
                        ignore_https_errors=True)
    pg = cx.new_page()
    t0 = time.time()
    for f in lines:
        if time.time() - t0 > 6600: print("## TIMEUP", flush=True); break
        code, q = f[0], f[1]
        dom = f[2] if len(f) > 2 else ""
        en = len(f) > 3 and f[3] == "en"
        if dom.startswith("http"):                 # 그림 주소를 바로 받기
            for j, u in enumerate(dom.split(",")):
                try:
                    r = pg.request.get(u.strip(), timeout=20000)
                    print("## RAW", code, j, r.status, u[:100], flush=True)
                    if r.ok: emit(code, "u%d.%s" % (j, u.split("?")[0].rsplit(".", 1)[-1][:4]), r.body())
                except Exception as e:
                    print("## RAWERR", code, u[:90], str(e)[:60], flush=True)
            continue
        if dom.startswith("wiki:"):                # wiki:언어:문서 → 대표 그림
            _, lang, title = dom.split(":", 2)
            try:
                d = json.loads(raw("https://%s.wikipedia.org/api/rest_v1/page/summary/%s" % (lang, urllib.parse.quote(title))))
                u = (d.get("originalimage") or d.get("thumbnail") or {}).get("source")
                print("## WIKI", code, d.get("title"), "|", (d.get("description") or "")[:60], "|", u, flush=True)
                if u: emit(code, "w." + u.rsplit(".", 1)[-1][:4], raw(u))
            except Exception as e:
                print("## ERR", code, "wiki", str(e)[:60], flush=True)
            continue
        if dom:
            urls = ["https://" + d.strip() + ("" if "/" in d.strip() else "/") for d in dom.split(",") if d.strip()]
        else:
            urls = search(q + (" official website" if en else " 공식 홈페이지"))
            time.sleep(1.5)
        print("## LINKS", code, q, urls, flush=True)
        for k, u in enumerate(urls):
            try: pg.close()
            except Exception: pass
            pg = cx.new_page()                     # 페이지마다 새로 (이전 페이지의 자동 이동이 끼어들지 않게)
            visit(pg, code, "s%d" % k, u)
    br.close()
