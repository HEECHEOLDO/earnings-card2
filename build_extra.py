"""국내 실적 파일로 만드는 인포그래픽 자료 (API 0회) → data/extra_kr.json
  club : 연간 매출 1조 원 이상 상장사 수 (해마다) · 올해 새로 들어온/빠진 회사
  turn : 최근 분기 영업이익이 1년 전 같은 분기와 부호가 바뀐 회사 (흑자 전환·적자 전환)
검증: 금융사·스팩·리츠는 영업이익 뜻이 달라 뺀다 · 분기 값이 앞뒤 분기보다 30배 넘게 튀면(단위 의심) 뺀다 · 연간 매출 음수는 뺀다"""
import json, glob, os, re, datetime
FIN = re.compile(r"증권|생명|화재|손해보험|보험|금융|카드|은행|캐피탈|리츠|스팩|기업인수목적|투자|저축|신탁|선박")


def load():
    idx = {c["code"]: c for c in json.load(open("data/index.json", encoding="utf-8"))["companies"]}
    for code, meta in idx.items():
        if not re.search(r"코스피|코스닥", meta.get("market") or ""):
            continue
        try:
            d = json.load(open("data/%s.json" % code, encoding="utf-8"))
        except Exception:                                  # noqa: BLE001
            continue
        yield code, meta.get("market"), d


def main():
    club, names, last_year = {}, {}, 0
    opclub = {}
    turns_up, turns_dn, qkey = [], [], None
    rows = list(load())
    for code, mk, d in rows:                               # 가장 최근 분기 (가장 많은 회사가 낸)
        for r in d.get("quarterly") or []:
            k = (r.get("y"), r.get("q"))
            if qkey is None or k > qkey:
                qkey = k
    cnt = sum(1 for _, _, d in rows if any((r.get("y"), r.get("q")) == qkey and r.get("op") is not None for r in d.get("quarterly") or []))
    if cnt < 1500 and qkey:                                # 아직 반도 안 냈으면 한 분기 앞
        y, q = qkey
        qkey = (y, q - 1) if q > 1 else (y - 1, 4)
    for code, mk, d in rows:
        nm = d.get("name") or code
        names[code] = nm
        for r in d.get("annual") or []:
            if r.get("rev") is not None and r["rev"] >= 10000:
                club.setdefault(r["p"], []).append(code)
            if r.get("op") is not None and r["op"] >= 10000 and not FIN.search(nm) and (r.get("rev") or 0) >= r["op"]:
                opclub.setdefault(r["p"], []).append([code, nm, round(r["op"])])
                last_year = max(last_year, r["p"])
        if FIN.search(nm):
            continue
        Q = {(r.get("y"), r.get("q")): r for r in d.get("quarterly") or []}
        a, b = Q.get(qkey), Q.get((qkey[0] - 1, qkey[1])) if qkey else None
        if not (a and b) or a.get("op") is None or b.get("op") is None or not a.get("rev"):
            continue
        prev = Q.get((qkey[0], qkey[1] - 1) if qkey[1] > 1 else (qkey[0] - 1, 4))
        if prev and prev.get("rev") and (a["rev"] / prev["rev"] > 30 or a["rev"] / prev["rev"] < 1 / 30):
            continue                                       # 단위 의심
        it = {"c": code, "n": nm, "now": a["op"], "was": b["op"], "rev": a["rev"]}
        if a["op"] > 0 and b["op"] < 0:
            turns_up.append(it)
        elif a["op"] < 0 and b["op"] > 0:
            turns_dn.append(it)
    last_year = max(y for y in club if len(club[y]) > 100)        # 결산월이 다른 몇 곳만 있는 해(올해)는 빼고
    yrs = sorted(y for y in club if last_year - 9 <= y <= last_year and len(club[y]) > 50)
    cur, prv = set(club.get(last_year, [])), set(club.get(last_year - 1, []))
    out = {"updated": datetime.date.today().isoformat(),
           "club": {"years": [[y, len(club[y])] for y in yrs], "y": last_year,
                    "new": sorted([[c, names[c]] for c in cur - prv], key=lambda x: x[1]), "out": sorted([[c, names[c]] for c in prv - cur], key=lambda x: x[1])},
           "opclub": {"years": [[y, len(opclub.get(y, []))] for y in yrs], "y": last_year, "list": sorted(opclub.get(last_year, []), key=lambda x: -x[2])},
           "turn": {"q": "%d.%dQ" % qkey if qkey else None, "up_n": len(turns_up), "dn_n": len(turns_dn),
                    "up": sorted(turns_up, key=lambda x: -x["now"])[:30], "dn": sorted(turns_dn, key=lambda x: x["now"])[:30]}}
    json.dump(out, open("data/extra_kr.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("1조 클럽 %d년 %d곳 · 새로 %d · 흑자 전환 %d · 적자 전환 %d (%s)" % (last_year, len(cur), len(cur - prv), len(turns_up), len(turns_dn), out["turn"]["q"]))


if __name__ == "__main__":
    main()
