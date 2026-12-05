#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""상장사 중 로고가 없는 회사(대개 새로 상장한 곳)의 로고를 찾아 원형으로 만든다  ->  logo/kr/{종목코드}.png

  python3 find_kr_logos.py              로고 없는 상장 보통주 전부 (data/mcap.json · data/market/ipo.json)
  python3 find_kr_logos.py 0158S0 ...   그 회사만 (있어도 다시)

찾는 순서 (먼저 찾은 것을 쓴다):
 1) 네이버 증권 종목 로고 (ssl.pstatic.net — 네이버 증권 화면에 나오는 그 로고)
 2) 회사 홈페이지 아이콘 (홈페이지 주소는 DART 기업개황) — 64px 이상일 때만
그래도 없으면 그대로 둔다 → 카드에 이름만.
끝나면 logos_check_kr.html — 사이트에서 열어 어디서 가져왔는지 보고, 이상한 것은 지우면 된다.
깃허브 Actions '국내 로고 찾기' 로 돌린다 (네이버·DART 는 거기서만 닿는다).
"""
import io
import json
import os
import re
import sys
import urllib.parse

from PIL import Image

from find_logos import get
from make_old_logos import DIR, round_logo

CHECK = "logos_check_kr.html"
CODE = re.compile(r"\d[0-9A-Z]{5}")


def targets(only):
    if only:
        return [(c, c) for c in only]
    names = {}
    try:
        for c, v in json.load(open("data/mcap.json", encoding="utf-8"))["stocks"].items():
            if CODE.fullmatch(c) and c.endswith("0"):
                names[c] = v.get("n") or c
    except Exception:                                 # noqa: BLE001
        pass
    try:
        for x in json.load(open("data/market/ipo.json", encoding="utf-8"))["items"]:
            names[x["code"]] = x["name"]
    except Exception:                                 # noqa: BLE001
        pass
    ipo = []
    try:
        ipo = [x["code"] for x in json.load(open("data/market/ipo.json", encoding="utf-8"))["items"]]
    except Exception:                                 # noqa: BLE001
        pass
    miss = [c for c in names if not os.path.exists(os.path.join(DIR, c + ".png"))]
    miss.sort(key=lambda c: (c not in ipo, c))       # 새로 상장한 회사부터
    return [(c, names[c]) for c in miss]


def full_circle(raw):
    """네이버 로고는 이미 원형(바깥에 옅은 테두리) — 테두리를 걷어내고 원을 꽉 채운다 (다른 회사 로고와 같은 모양)"""
    from make_old_logos import SIZE
    from PIL import ImageDraw
    im = Image.open(io.BytesIO(raw)).convert("RGBA")
    bb = im.getbbox()
    if bb:
        im = im.crop(bb)
    k = int(min(im.size) * 0.045)                     # 옅은 회색 테두리 두께만큼 안쪽으로
    im = im.crop((k, k, im.width - k, im.height - k)).resize((SIZE, SIZE), Image.LANCZOS)
    mask = Image.new("L", (SIZE, SIZE), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, SIZE - 1, SIZE - 1), fill=255)
    out = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    b = io.BytesIO()
    out.save(b, "PNG")
    return b.getvalue()


def svg_png(raw):
    import cairosvg
    return cairosvg.svg2png(bytestring=raw, output_width=512)


def from_naver(code):
    for url in ("https://ssl.pstatic.net/imgstock/fn/real/logo/stock/Stock%s.svg" % code,
                "https://ssl.pstatic.net/imgstock/fn/real/logo/stock/Stock%s.png" % code):
        try:
            raw = get(url)
        except Exception:                             # noqa: BLE001
            continue
        if not raw or len(raw) < 200:
            continue
        if raw.lstrip()[:5] in (b"<?xml", b"<svg ") or b"<svg" in raw[:400]:
            raw = svg_png(raw)
        try:
            im = Image.open(io.BytesIO(raw))
            if im.width < 32:
                continue
        except Exception:                             # noqa: BLE001
            continue
        return raw, "네이버 증권 로고"
    return None


def homepage(code):
    """DART 기업개황의 홈페이지 주소"""
    try:
        import collect as C
        C.API_KEY = C.get_key()
        cm = C.load_corp_map()
        info = cm.get(code)
        if not info:
            return None
        res = C.api_get("company.json", {"corp_code": info["corp_code"]}) or {}
        u = (res.get("hm_url") or "").strip()
        if not u:
            return None
        u = u if u.startswith("http") else "http://" + u
        return urllib.parse.urlparse(u).netloc or None
    except Exception:                                 # noqa: BLE001
        return None


def from_home(code):
    dom = homepage(code)
    if not dom:
        return None
    try:
        raw = get("https://www.google.com/s2/favicons?domain=%s&sz=256" % dom)
        im = Image.open(io.BytesIO(raw))
        if im.width < 64:                             # 작은 아이콘은 흐릿해서 안 쓴다
            return None
        return raw, "홈페이지 아이콘 · " + dom
    except Exception:                                 # noqa: BLE001
        return None


def main():
    only = [a.upper() for a in sys.argv[1:] if CODE.fullmatch(a.upper())]
    os.makedirs(DIR, exist_ok=True)
    done, fail = [], []
    for code, name in targets(only):
        got = from_naver(code) or from_home(code)
        if not got:
            fail.append((code, name))
            print("  %s %-14s 못 찾음" % (code, name), flush=True)
            continue
        raw, why = got
        try:
            png = full_circle(raw) if why.startswith("네이버") else round_logo(raw)
        except Exception as e:                        # noqa: BLE001
            fail.append((code, name))
            print("  %s %-14s 그림 오류 %s" % (code, name, e), flush=True)
            continue
        open(os.path.join(DIR, code + ".png"), "wb").write(png)
        done.append((code, name, why))
        print("  %s %-14s %s" % (code, name, why), flush=True)
    rows = "".join('<div class="c"><img src="logo/kr/%s.png"><b>%s</b><span>%s · %s</span></div>' % (c, n, c, w) for c, n, w in done)
    rows += "".join('<div class="c miss"><b>%s</b><span>%s · 못 찾음</span></div>' % (n, c) for c, n in fail)
    open(CHECK, "w", encoding="utf-8").write(
        '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">'
        '<title>국내 로고 확인</title><style>body{font-family:sans-serif;background:#f5f3ee;margin:16px}'
        '.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}'
        '.c{background:#fff;border-radius:12px;padding:12px;text-align:center}.c img{width:96px;height:96px}'
        '.c b{display:block;margin-top:6px}.c span{font-size:12px;color:#777}.miss{opacity:.5}</style>'
        '<h1>국내 로고 확인</h1><p>찾음 %d · 못 찾음 %d</p><div class="g">%s</div>' % (len(done), len(fail), rows))
    print("끝: 찾음 %d · 못 찾음 %d" % (len(done), len(fail)))


if __name__ == "__main__":
    main()
