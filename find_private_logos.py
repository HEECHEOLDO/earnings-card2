#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""포트폴리오 탭 '국내 기업' 카드에 나오는 비상장·해외 회사 로고 찾기  ->  logo/unlisted/99xxxxxx.png  (2026-12)

  python3 find_private_logos.py            로고 없는 회사만 (카드에 보이는 종목: 회사마다 앞 8개 · 2.5% 이상)
  python3 find_private_logos.py --all      카드 비중과 상관없이 전부

이름 → 번호는 private_logos.json 에 고정해 둔다 (99 로 시작하는 8자리 · collect_krcorp.py 가 같은 표를 읽는다).
찾는 순서 (먼저 찾은 것)
 1) 한국어 이름: DART 에 등록된 회사면 기업개황의 홈페이지 → 홈페이지 아이콘
 2) 한국어·영어 위키백과 문서 속 로고 그림
 3) 영어 이름: 위키미디어 공용 '이름 logo'
못 찾으면 그대로 (카드에서 이름 첫 글자 원). 끝나면 logos_check_private.html — 이상한 것은 지우고 NO_AUTO 에 이름을 더한다.
키: DART_API_KEY (홈페이지 찾기에만)
"""
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

import collect as C
from find_logos import from_page, from_commons, from_site, get
from make_old_logos import round_logo

DIR = os.path.join("logo", "unlisted")
MAP = "private_logos.json"
CHECK = "logos_check_private.html"
FUNDLIKE = re.compile(r"(FUND|PARTNERS|CAPITAL|VENTURE|PRIVATE|EQUITY|INFRA|투융자|투자조합|펀드|조합|인프라|CO-INVEST|OFFSHORE|TOP PICKS|블록버스터)", re.I)
NO_AUTO = set(['bioworks', 'cnc', 'cstv', 'epitone', 'factorial', 'gardens interactive', 'green e origin', 'line next', 'multitude', 'ola', 'ricoh', 'rimac', 'swift navigation', 'tsmc', 'vast data', 'verizon communications', '경원건설', '소서', '엔투비', '울산방송'])      # 자동으로 찾은 그림이 틀렸던 이름 (다른 회사·위키 공용 그림)


# 위키 문서 이름이 회사 이름과 다른 곳 (이름 → 영어 위키 문서)
EN_TITLE = {"ola": "Ola Cabs", "factorial": "Factorial Energy", "line next": "Line Corporation", "general atlantic": "General Atlantic",
            "tenstorrent": "Tenstorrent", "moloco": "Moloco", "group14 technologies": "Group14 Technologies"}


def load_map():
    if os.path.exists(MAP):
        return json.load(open(MAP, encoding="utf-8"))
    return {"_next": 2, "anthropic": "99000001"}


def key(name):
    return re.sub(r"\s+", " ", name.strip()).lower()


def targets(all_):
    d = json.load(open(os.path.join("data", "krcorp.json"), encoding="utf-8"))["funds"]
    out = {}
    for f in d.values():
        for i, h in enumerate(f["holdings"]):
            if h.get("logo") and os.path.exists(os.path.join("logo", h["logo"] + ".png")):
                continue
            if h.get("code"):                      # 국내 상장사인데 logo/kr 그림이 없는 회사 (버킷스튜디오 · 블랙야크아이앤씨)
                out.setdefault("kr:" + h["code"], h["name"])
                continue
            if not all_ and (i >= 8 or h["weight"] < 2.5):
                continue
            if FUNDLIKE.search(h["name"]):
                continue
            out.setdefault(key(h["name"]), h["name"])
    return out


def corp_index():
    """DART 회사 이름 → 회사코드 (corpCode.xml)"""
    C.API_KEY = C.get_key()
    C.load_corp_map()
    root = ET.parse(os.path.join(C.CACHE_DIR, "corpCode.xml")).getroot()
    m = {}
    for node in root.iter("list"):
        nm = re.sub(r"\s+|\(주\)|㈜|주식회사", "", node.findtext("corp_name") or "")
        if nm:
            m.setdefault(nm, node.findtext("corp_code"))
    return m


def homepage(corp):
    j = C.api_get("company.json", {"corp_code": corp}) or {}
    u = (j.get("hm_url") or "").strip()
    u = re.sub(r"^https?://", "", u).split("/")[0].strip()
    return u if re.fullmatch(r"[\w.-]+\.[a-z]{2,}", u, re.I) else None


def main():
    os.makedirs(DIR, exist_ok=True)
    mp = load_map()
    want = targets("--all" in sys.argv)
    ci = None
    rows = []
    for k, name in sorted(want.items()):
        if k in NO_AUTO and k not in EN_TITLE:
            continue
        code = mp.get(k)
        if k.startswith("kr:"):
            code = None
        elif not code:
            code = "99%06d" % mp["_next"]
            mp["_next"] += 1
            mp[k] = code
        dst = os.path.join("logo", "kr", k[3:] + ".png") if k.startswith("kr:") else os.path.join(DIR, code + ".png")
        code = code or k
        if os.path.exists(dst):
            continue
        ko = bool(re.search(r"[가-힣]", name))
        steps = []
        if ko:
            if ci is None:
                try:
                    ci = corp_index()
                except Exception as e:             # noqa: BLE001
                    print("DART 못 씀", e)
                    ci = {}
            cc = ci.get(re.sub(r"\s+", "", name))
            if cc:
                steps.append(lambda cc=cc: from_site(homepage(cc)))
            steps.append(lambda: from_page("ko", name))
        else:
            if k in EN_TITLE:
                steps.append(lambda: from_page("en", EN_TITLE[k]))
            if k not in NO_AUTO:                   # 틀렸던 이름은 따로 적은 문서만 본다
                steps += [lambda: from_page("en", name), lambda: from_commons([name + " logo"])]
        got = None
        for st in steps:
            try:
                r = st()
                if not r or re.search(r"wiki(media|pedia)|multilingual|commons-logo", r[1], re.I):
                    continue                       # 위키 자체 로고 (Ola · Rimac 가 이것으로 잡혔다)
                raw = get(r[0])
                if len(raw) < 600:                 # 빈 아이콘 · 기본 지구본
                    continue
                open(dst, "wb").write(round_logo(raw))
                got = r[1]
                break
            except Exception:                      # noqa: BLE001
                continue
        rows.append((code, name, got or "못 찾음", dst if got else None))
        print("  %s %-20s %s" % (code, name[:20], got or "못 찾음"))
        if C.ABORT:
            break
    json.dump(mp, open(MAP, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
    cells = "".join(
        ('<figure><img src="%s"><figcaption>%s<br><b>%s</b><br>%s</figcaption></figure>' % (p, c, n, s)) if p else
        ('<figure><div class="no">%s</div><figcaption>%s<br>%s</figcaption></figure>' % (n, c, s)) for c, n, s, p in rows)
    open(CHECK, "w", encoding="utf-8").write(
        "<!doctype html><meta charset=utf-8><title>비상장·해외 로고 확인</title><style>body{font:13px sans-serif;margin:20px}"
        "div{display:flex;flex-wrap:wrap;gap:12px}figure{margin:0;width:130px;text-align:center}img,.no{width:90px;height:90px;"
        "border-radius:50%;background:#888;display:inline-flex;align-items:center;justify-content:center;color:#fff}"
        "figcaption{font-size:11px;color:#555}</style><div>" + cells + "</div>")
    print("\n찾음 %d / %d" % (sum(1 for r in rows if r[3]), len(rows)))


if __name__ == "__main__":
    main()
