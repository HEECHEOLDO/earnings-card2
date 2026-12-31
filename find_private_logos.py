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
import urllib.parse
from find_logos import from_page, from_commons, from_site, get, thumb
from make_old_logos import round_logo

DIR = os.path.join("logo", "unlisted")
MAP = "private_logos.json"
CHECK = "logos_check_private.html"
FUNDLIKE = re.compile(r"(FUND|PARTNERS|CAPITAL|VENTURE|PRIVATE|EQUITY|INFRA|투융자|투자조합|펀드|조합|인프라|CO-INVEST|OFFSHORE|TOP PICKS|블록버스터)", re.I)
NO_AUTO = set(['gmi', 'store dot', 'eic properties pte.', 'ace, inc.,', 'apple inc. (aapl)', 'arm', 'bioworks', 'cnc', 'cstv', 'd-id', 'earlybird', 'epitone', 'ex', 'factorial', 'g1', 'gardens interactive', 'glass imaging', 'green e origin', 'intellectual discovery', 'international battery', 'khameleon', 'lightnet', 'line next', 'lvis', 'mango materials', 'multitude', 'mythical', 'need', 'new vessel', 'note', 'nuscale power', 'obsidian', 'ola', 'portone holdings', 'ricoh', 'rimac', 'robinhood', 'sensa', 'sita', 'smr', 'swift navigation', 'tesla', 'titan content', 'tsmc', 'usa r.e', 'vast data', 'verizon communications', '경기도', '경기동서순환도로', '경원건설', '금호익스프레스', '노르마', '르노코리아', '리비콘', '메디튤립', '벡스코', '소서', '시나몬', '씨앗', '씽크프리', '아마존닷컴', '아이브', '에너지', '엔에이치엔', '엔투비', '엠에스바이오', '울산방송', '월트 디즈니', '이매진', '인천로봇랜드', '제주국제컨벤션센터', '젠트리', '차일디', '티웨이항공', '파토스', '포스코플랜텍', '플랜텍', '한국통신사업자연합회', '한그루', '해빛'])
NO_AUTO |= {'넥써쓰', 'tpr', '더그리트', '로커스', '블루어드', '그리너지', 'mura technology', '이그니스'}   # 2026-12-31 전수 검증: 다른 회사 그림(원스토어·메르코수르 재판소)이거나 글자 없는 색 도형뿐      # 자동으로 찾은 그림이 틀렸던 이름 (다른 회사·위키 공용 그림)


# 위키 문서 이름이 회사 이름과 다른 곳 (이름 → 영어 위키 문서)
EN_TITLE = {"ola": "Ola Cabs", "factorial": "Factorial Energy", "line next": "Line Corporation", "general atlantic": "General Atlantic",
            "tenstorrent": "Tenstorrent", "moloco": "Moloco", "group14 technologies": "Group14 Technologies"}


# 홈페이지를 직접 적은 곳 (DART·위키에 없는 스타트업)
DOMAIN = {"스푼랩스": "spoonlabs.com", "playgig": "playgig.com", "kuku": "kukufm.com", "gardens": "gardensinteractive.com",
          "하이퍼엑셀": "hyperaccel.ai", "더블랙레이블": "theblacklabel.com", "퓨리오사에이아이": "furiosa.ai", "리벨리온": "rebellions.ai",
          "네이버파이낸셜": "naverfincorp.com", "뮤직카우": "musicow.com", "digital asset holdings": "digitalasset.com",
          "한국경제신문사": "hankyung.com", "한국경제신문": "hankyung.com", "mirae asset-naver asia": "miraeasset.com",
          "envisics": "envisics.com", "elevation microsystems": "elevationmicro.com", "tianqi lithuim": "tianqilithium.com",
          "elevra lithium": "elevra.com", "mura technology": "muratechnology.com", "엔에이치엔페이코우": "payco.com", "엔에이치엔페이코": "payco.com",
          "한국신용데이터": "kcd.co.kr", "moloco": "moloco.com", "vast data": "vastdata.com", "르노코리아": "renaultkoream.com",
          "동경해상": "tokiomarinehd.com", "코리안리재보험": "koreanre.co.kr", "흥국생명보험": "heungkuklife.co.kr", "우리홈쇼핑": "lotteimall.com",
          "이채널": "echannel.co.kr", "조선방송": "tvchosun.com", "케이뱅크은행": "kbanknow.com", "케이뱅크": "kbanknow.com",
          "서울보증보험": "sgic.co.kr", "알테오젠": "alteogen.com", "tenstorrent": "tenstorrent.com", "solid power": "solidpowerbattery.com",
          "ola": "olacabs.com", "rimac": "rimac-automobili.com", "factorial": "factorialenergy.com", "ricoh": "ricoh.com",
          "swift navigation": "swiftnav.com", "kioxia": "kioxia.com", "kioxia holdings": "kioxia.com", "murata manufacturing": "murata.com"}


def from_wikidata(name, lang):
    """위키데이터에서 같은 이름의 회사 → 로고 그림(P154) 또는 공식 홈페이지(P856)"""
    q = urllib.parse.urlencode({"action": "wbsearchentities", "search": name, "language": lang, "type": "item", "limit": 3, "format": "json"})
    j = json.loads(get("https://www.wikidata.org/w/api.php?" + q))
    for it in j.get("search", []):
        lab = (it.get("label") or "").lower().replace(" ", "")
        if lab != name.lower().replace(" ", ""):
            continue                               # 이름이 정확히 같을 때만
        desc = (it.get("description") or "").lower()
        if desc and not re.search(r"compan|corporat|enterprise|business|startup|manufactur|bank|insur|broadcast|기업|회사|은행|보험|방송|제조", desc):
            continue
        e = json.loads(get("https://www.wikidata.org/wiki/Special:EntityData/%s.json" % it["id"]))["entities"][it["id"]]["claims"]
        for c in e.get("P154", []):
            f = c["mainsnak"].get("datavalue", {}).get("value")
            if f:
                u = thumb("commons.wikimedia.org", "File:" + f)
                if u:
                    return u, "위키데이터 로고 · %s" % f
        for c in e.get("P856", []):
            u = c["mainsnak"].get("datavalue", {}).get("value")
            if u:
                d = re.sub(r"^https?://", "", u).split("/")[0]
                return from_site(d)
    return None


def name_in(name, src):
    """그림 파일 이름에 회사 이름의 한 낱말(3글자 이상, 한글은 2글자 이상)이 들어 있나"""
    f = re.sub(r"[\s_\-.,()]+", " ", src.split("·", 1)[-1]).lower()
    ws = [w for w in re.split(r"[\s,.()&-]+", name.lower()) if len(w) >= 3 or re.search(r"[가-힣]{2,}", w)]
    ws = [w for w in ws if w not in ("inc", "corp", "ltd", "co", "the", "group", "holdings", "company", "technologies", "technology", "주식회사")]
    if not ws:
        return False
    return any(w[:5] in f.replace(" ", "") for w in ws)


def load_map():
    if os.path.exists(MAP):
        return json.load(open(MAP, encoding="utf-8"))
    return {"_next": 2, "anthropic": "99000001"}


def key(name):
    return re.sub(r"\s+", " ", name.strip()).lower()


# ETF 는 운용사 상표 로고 — 같은 그룹 상표가 그대로인 곳만 (KODEX 는 삼성자산운용인데 상장 로고가 '삼성증권' 글자라 빼고, ACE 도 빼고)
ETF_BRAND = [(r"^TIGER", "006800"), (r"^(RISE|KBSTAR)", "105560"), (r"^SOL\b", "055550"),
             (r"^(PLUS|ARIRANG)", "000880"), (r"^HANARO", "005940"), (r"^(KIWOOM|KOSEF)", "039490")]


def clean(name):
    """'(해외투자)' '(우)' '주식' '(구.옛 이름)' 같은 꼬리를 떼고 찾는다"""
    n = re.sub(r"\((해외투자|해외|우|종류주|주|구\.[^)]*)\)|㈜|\(주\)|주식회사", "", name)
    n = re.sub(r"(보통주|우선주|주식)$", "", n.strip())
    n = re.sub(r",?\s*(Inc|Ltd|Limited|Co|Corp|LLC|PLC|Pte)\.?$", "", n.strip(), flags=re.I)
    return n.strip() or name


def listed_code(name):
    """국내 상장사 이름과 같으면 그 회사 로고 (kt주식 · 한진칼주식 · 삼아제약)"""
    global _LST
    if "_LST" not in globals():
        st = json.load(open(os.path.join("data", "mcap.json"), encoding="utf-8")).get("stocks", {})
        _LST = {re.sub(r"\s+", "", v["n"]).lower(): c for c, v in st.items()}
    return _LST.get(re.sub(r"\s+", "", clean(name)).lower())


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
    import time
    t0, LIMIT = time.time(), float(os.environ.get("LOGO_MIN", "45")) * 60
    tried = set(mp.get("_tried", []))           # 한 번 찾아보고 못 찾은 이름 — --retry 가 아니면 다시 안 본다 (시간 아끼기)
    for k, name in sorted(want.items()):
        if time.time() - t0 > LIMIT:
            print("시간 상한 — 다음 실행에서 이어서")
            break
        if k in tried and "--retry" not in sys.argv:
            continue
        if k in NO_AUTO and k not in EN_TITLE and k not in DOMAIN:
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
        import shutil
        brand = next((c for rx, c in ETF_BRAND if re.search(rx, name.strip(), re.I)), None) or listed_code(name)
        if brand and os.path.exists(os.path.join("logo", "kr", brand + ".png")):
            shutil.copyfile(os.path.join("logo", "kr", brand + ".png"), dst)
            rows.append((code, name, "상장사·운용사 로고 · kr/" + brand, dst))
            print("  %s %-20s 상장사·운용사 로고 kr/%s" % (code, name[:20], brand))
            continue
        name = clean(name)
        for tb in (DOMAIN, EN_TITLE):                # 꼬리를 뗀 이름으로 적어 둔 홈페이지·문서
            if k not in tb and key(name) in tb:
                tb[k] = tb[key(name)]
        ko = bool(re.search(r"[가-힣]", name))
        steps = []
        if k in DOMAIN:
            steps.append(lambda: from_site(DOMAIN[k]))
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
            steps.append(lambda: from_wikidata(name, "ko"))
        else:
            if k in EN_TITLE:
                steps.append(lambda: from_page("en", EN_TITLE[k]))
            if k not in NO_AUTO:                   # 틀렸던 이름은 따로 적은 문서만 본다
                steps += [lambda: from_page("en", name), lambda: from_wikidata(name, "en"), lambda: from_commons([name + " logo"])]
        if k in NO_AUTO:                           # 틀렸던 이름은 직접 적은 홈페이지·문서만
            steps = ([lambda: from_site(DOMAIN[k])] if k in DOMAIN else []) + ([lambda: from_page("en", EN_TITLE[k])] if k in EN_TITLE else [])
        got = None
        for st in steps:
            try:
                r = st()
                if not r or re.search(r"wiki(media|pedia|tionary)|multilingual|commons-logo|cc\.logo|symbol .* class|emblem of|symbol of|closed access", r[1], re.I):
                    continue                       # 위키 자체 그림 · 저작권 표시 · 지자체 상징 (Ola · 시나몬 · 인천로봇랜드가 이것으로 잡혔다)
                if re.search(r"위키 ·|공용 ·", r[1]) and not name_in(name, r[1]):
                    continue                       # 위키 문서 속 그림은 파일 이름에 회사 이름이 들어 있을 때만 (르노코리아 → 삼성 로고 같은 것 막기)
                raw = get(r[0])
                if len(raw) < 600:                 # 빈 아이콘 · 기본 지구본
                    continue
                open(dst, "wb").write(round_logo(raw))
                got = r[1]
                break
            except Exception:                      # noqa: BLE001
                continue
        rows.append((code, name, got or "못 찾음", dst if got else None))
        if not got:
            tried.add(k)
        print("  %s %-20s %s" % (code, name[:20], got or "못 찾음"))
        if C.ABORT:
            break
    mp["_tried"] = sorted(tried)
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


def diag():
    """로고를 왜 못 찾는지 (한국어 이름 60곳): DART 이름 맞음 · 홈페이지 있음 · 아이콘 크기"""
    want = [n for k, n in sorted(targets(True).items()) if re.search(r"[가-힣]", n) and not k.startswith("kr:")][:60]
    ci = corp_index()
    st = {"이름 맞음": 0, "홈페이지": 0, "아이콘 600+": 0}
    for n in want:
        cc = ci.get(re.sub(r"\s+", "", n))
        hp = homepage(cc) if cc else None
        sz = 0
        if hp:
            try:
                sz = len(get(from_site(hp)[0]))
            except Exception as e:                 # noqa: BLE001
                sz = -1
        st["이름 맞음"] += bool(cc); st["홈페이지"] += bool(hp); st["아이콘 600+"] += sz >= 600
        print("  %-16s %s %s %s" % (n[:16], cc or "-", hp or "-", sz))
    print("진단", len(want), st)


if __name__ == "__main__":
    diag() if "--diag" in sys.argv else main()
