"""시험 (출력만): 로고 없는 비상장사 — 검색 첫 결과(공식 홈페이지 추정)에서 로고 후보"""
import re, os, base64, urllib.parse, urllib.request, ssl
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36", "Accept-Language": "ko-KR,ko;q=0.9"}
CTX = ssl.create_default_context(); CTX.check_hostname = False; CTX.verify_mode = ssl.CERT_NONE
def get(u, t=15): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t, context=CTX).read()
BAD = ("namu.wiki", "wikipedia", "naver.com", "daum.net", "youtube", "instagram", "facebook", "tistory", "blog", "saramin", "jobkorea", "catch.co.kr", "thevc", "nicebiz", "kreport", "linkedin", "news", "incruit", "albamon", "wanted", "jobplanet", "dart.fss", "bizno", "x.com", "twitter", "kakao", "coupang", "11st", "gmarket", "duckduckgo")
for line in open(os.path.join(ROOT, "tools", "misc_probe_codes.txt"), encoding="utf-8"):
    code, q, brand = line.strip().split("|")
    try:
        h = get("https://html.duckduckgo.com/html/?q=" + urllib.parse.quote(brand + " 공식 홈페이지")).decode("utf-8", "ignore")
        links = [urllib.parse.unquote(x) for x in re.findall(r'uddg=([^&"]+)', h)]
        links = [x for x in dict.fromkeys(links) if not any(b in x for b in BAD)][:3]
    except Exception as e:
        print("## SERR", code, str(e)[:60], flush=True); continue
    print("## LINKS", code, brand, links, flush=True)
    for u in links[:2]:
        try:
            raw = get(u); hh = raw.decode("utf-8", "ignore")
        except Exception as e:
            print("## ERR", code, u[:80], str(e)[:50], flush=True); continue
        c = []
        c += re.findall(r'<img[^>]+(?:class|id|alt)=["\'][^"\']*(?:logo|로고)[^"\']*["\'][^>]*src=["\']([^"\']+)', hh, re.I)
        c += re.findall(r'<img[^>]+src=["\']([^"\']+)["\'][^>]*(?:class|id|alt)=["\'][^"\']*(?:logo|로고)', hh, re.I)
        c += re.findall(r'<img[^>]+src=["\']([^"\']*logo[^"\']*)', hh, re.I)
        c += re.findall(r'["\'(]([^"\'()\s]*logo[^"\'()\s]*\.(?:svg|png|jpg|gif|webp))', hh, re.I)
        c += re.findall(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)', hh, re.I)
        c = [x for x in dict.fromkeys(urllib.parse.urljoin(u, x.strip()) for x in c) if not x.startswith("data:")][:3]
        print("## PAGE", code, u[:100], c, flush=True)
        for k, x in enumerate(c):
            try:
                b = get(x)
                if 150 < len(b) < 250000: print("## IMG %s_d%d %s 0 %s" % (code, k, x.rsplit("/", 1)[-1][:40].replace(" ", "_"), base64.b64encode(b).decode()), flush=True)
            except Exception as e: print("## IMGERR", code, x[:80], str(e)[:40], flush=True)
        if c: break
