#!/usr/bin/env python3
"""시험: 이삭토스트 2025 감사보고서 손익계산서·판관비 주석 원문 줄 + 로고 후보 (홈페이지 그림)"""
import base64
import html
import io
import os
import re
import sys
import urllib.request
sys.path.insert(0, os.getcwd())
import collect as C  # noqa: E402
import probe_audit as P  # noqa: E402
C.API_KEY = C.get_key()
res = C.api_get("list.json", {"corp_code": "01450752", "bgn_de": "20260101", "pblntf_ty": "F", "page_count": "5"}) or {}
rc = [x["rcept_no"] for x in res.get("list", []) if "2025" in x["report_nm"]][0]
print("접수", rc)
doc = P.fetch_doc(rc) or ""
txt = html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"</(TR|tr|P|p)>", "\n", doc)))
lines = [re.sub(r"\s+", " ", l).strip() for l in txt.split("\n")]
keys = re.compile(r"^(Ⅰ|Ⅱ|Ⅲ|Ⅳ|Ⅴ|Ⅵ|Ⅶ|Ⅷ|Ⅸ|Ⅹ|I+\.|[0-9]+\.)?\s*(매출|상품매출|제품매출|임대|기타매출|매출원가|매출총이익|판매비|급여|퇴직|복리후생|지급수수료|수수료|광고|판매촉진|감가상각|영업이익|영업외|기타수익|기타비용|금융|법인세|당기순이익|단위)")
import flow_audit as FA  # noqa: E402
for rows in ([] if os.environ.get("CODES", "").startswith("http") else None) or []:
    pass
for rows, tu, _ in FA._tables(doc):
    t = " ".join(" ".join(x or "" for x in r) for r in rows)
    if ("매출" in t and "영업이익" in t and "당기순이익" in t) or ("급여" in t and "지급수수료" in t and "광고" in t):
        print("== 표 단위", tu)
        for r in rows:
            print("   ", " | ".join((x or "").strip()[:28] for x in r[:4]))
n = 999
for l in lines:
    if l and keys.search(l) and re.search(r"\d", l) and len(l) < 160:
        print("  ", l); n += 1
        if n > 120:
            break
UA = {"User-Agent": "Mozilla/5.0"}
for u in ["https://isaac-toast.co.kr/", "https://www.isaac-toast.co.kr/"]:
    try:
        h = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read().decode("utf-8", "replace")
        imgs = re.findall(r"<img[^>]+src=[\"']([^\"']+)", h) + re.findall(r"og:image[\"'][^>]+content=[\"']([^\"']+)", h) + re.findall(r"rel=[\"'](?:shortcut )?icon[\"'][^>]+href=[\"']([^\"']+)", h)
        print("홈", u, len(h), imgs[:25])
        break
    except Exception as e:  # noqa: BLE001
        print("홈", u, "!", e)
for u in (os.environ.get("CODES") or "").split(","):
    if u.startswith("http"):
        try:
            raw = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
            if u.endswith(".svg"):
                e = base64.b64encode(raw).decode()
                for j in range(0, len(e), 4000):
                    print("@@SVG %s" % e[j:j + 4000])
                continue
            from PIL import Image
            im = Image.open(io.BytesIO(raw)); print("그림", u, im.size)
            b = io.BytesIO(); im.convert("RGBA").save(b, "PNG"); e = base64.b64encode(b.getvalue()).decode()
            for j in range(0, len(e), 4000):
                print("@@IMG %s" % e[j:j + 4000])
        except Exception as e:  # noqa: BLE001
            print("그림", u, "!", e)
