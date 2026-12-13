"""시험용 — 국내 기업 출자회사(비상장) 이름 → DART 고유번호 (이름이 정확히 하나로 맞는 것만). 로그로 출력:
ul|고유번호|이름|   (tools/logo_targets.txt 에 그대로 붙여 로고 후보 찾기에 쓴다)"""
import json, os, re, sys
from collections import Counter
sys.argv = ['x']
sys.path.insert(0, os.getcwd())
import collect as C
import xml.etree.ElementTree as ET

C.API_KEY = C.get_key()
C.load_corp_map()
root = ET.parse(os.path.join(C.CACHE_DIR, "corpCode.xml")).getroot()
norm = lambda s: re.sub(r"\(주\)|㈜|주식회사|\s", "", s or "")
by = {}
for el in root.iter("list"):
    by.setdefault(norm(el.findtext("corp_name")), []).append(el.findtext("corp_code"))
kc = json.load(open("data/krcorp.json", encoding="utf-8"))["funds"]
seen = Counter()
for f in kc.values():
    for h in f["holdings"][:8]:
        if h.get("code") or h["name"] == "기타":
            continue
        lg = h.get("logo")
        if lg and (os.path.exists("logo/%s.png" % lg) or os.path.exists("logo/us/%s.png" % lg)):
            continue
        seen[h["name"]] += 1
ok = miss = dup = 0
for nm, n in seen.most_common():
    cs = by.get(norm(nm)) or []
    if len(cs) == 1:
        ok += 1
        print("ul|%s|%s|" % (cs[0], nm))
    elif cs:
        dup += 1
    else:
        miss += 1
print("== 맞음 %d · 같은 이름 여럿 %d · 못 찾음 %d" % (ok, dup, miss))
