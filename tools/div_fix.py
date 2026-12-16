"""주당배당금 빠진 해 다시 받기 (2026-12).
DART 배당 응답에서 주식 종류 칸이 '-' 인 회사는 보통주로 못 알아봐 주당배당금이 비었다 (배당성향은 들어감).
data/{코드}.json 에서 '배당성향은 있는데 주당배당금이 빈 해' 만 다시 받아 채우고, 분할 환산과 screen.json 을 다시 만든다.
배당성향이 있는 해(=실제로 배당한 해)만 원문 값으로 채운다 (어림값 없음)."""
import os, sys, json, glob
sys.path.insert(0, os.getcwd())
import collect as C
C.API_KEY = C.get_key()
m = C.load_corp_map()
fixed = files = 0
for f in sorted(glob.glob(os.path.join(C.OUT_DIR, "*.json"))):
    code = os.path.basename(f)[:-5]
    if len(code) != 6:
        continue
    try:
        d = json.load(open(f, encoding="utf-8"))
    except Exception:
        continue
    if not isinstance(d, dict) or not d.get("annual"):
        continue
    bad = [r for r in d["annual"] if r.get("dps") is None and (r.get("payout") or 0) > 0]
    if not bad or code not in m:
        continue
    n = 0
    for r in bad:
        got = C.fetch_dividend(m[code]["corp_code"], r["p"])
        if got["dps"]:
            r["dps"] = got["dps"]
            if r.get("yield") is None and got["yield"] is not None:
                r["yield"] = got["yield"]
            n += 1
    if n:
        d["split_adjusted"] = C.adjust_for_splits(d["annual"], code)
        C.save_company(code, d)
        files += 1; fixed += n
        print("%s %s  %d개 해 채움: %s" % (code, d.get("name"), n, ", ".join("%d=%s" % (r["p"], r["dps"]) for r in bad if r.get("dps"))), flush=True)
print("== 고친 회사 %d곳 · 해 %d개" % (files, fixed))
C.build_screen()
