"""직원 현황(DART empSttus) — 상장사 직원 수·급여 총액·1인 평균 급여 → data/emp.json
가장 최근 보고서부터 본다: 올해 3분기 → 반기 → 1분기 → 지난해 사업보고서. 대부분 회사가 공시한(시총 상위 표본의 80%) 기간 하나로 맞춘다
(기간이 섞이면 순위가 틀어진다). 검증: '합계' 줄이 있으면 부문 합과 1% 안으로 같아야 하고, 1인 평균이 상식 범위(연환산 1천만~6억)여야 싣는다."""
import json, os, sys, time, datetime
import collect as C

OUT = os.path.join(C.OUT_DIR, "emp.json")
RC_NAME = {"11011": "사업보고서", "11012": "반기보고서", "11013": "1분기보고서", "11014": "3분기보고서"}
MONTHS = {"11011": 12, "11012": 6, "11013": 3, "11014": 9}


def num(x):
    try:
        return float(str(x).replace(",", "").strip())
    except Exception:                                    # noqa: BLE001
        return None


def read(cc, yr, rc):
    j = C.api_get("empSttus.json", {"corp_code": cc, "bsns_year": str(yr), "reprt_code": rc}) or {}
    rows = j.get("list") or []
    body = [r for r in rows if "합계" not in (r.get("fo_bbm") or "") + (r.get("sexdstn") or "") and (r.get("fo_bbm") or "").strip() not in ("계", "합계")]
    tot_rows = [r for r in rows if r not in body]
    emp = sum(num(r.get("sm")) or 0 for r in body)
    pay = sum(num(r.get("fyer_salary_totamt")) or 0 for r in body)
    if emp <= 0 or pay <= 0:
        return None
    if tot_rows:                                           # 회사가 적은 합계와 부문 합이 맞는지
        te = sum(num(r.get("sm")) or 0 for r in tot_rows if (r.get("sexdstn") or "") in ("합계", "") or "합계" in (r.get("fo_bbm") or ""))
        if te and abs(te - emp) > emp * 0.01 and abs(te / 2 - emp) > emp * 0.01:
            return {"bad": "합계 안 맞음 %d/%d" % (te, emp)}
    avg = pay / emp                                        # 원
    yearly = avg * 12 / MONTHS[rc]
    if not (1e7 <= yearly <= 6e8):
        return {"bad": "평균 급여 범위 밖 %.0f만원" % (avg / 1e4)}
    sx = {}
    for r in body:                                         # 성별 (남·여) 직원 수·급여 총액
        k = {"남": "m", "여": "f"}.get((r.get("sexdstn") or "").strip())
        if k:
            sx[k + "e"] = sx.get(k + "e", 0) + (num(r.get("sm")) or 0)
            sx[k + "p"] = sx.get(k + "p", 0) + (num(r.get("fyer_salary_totamt")) or 0)
    out = {"emp": int(emp), "pay": round(pay / 1e8, 1), "avg": round(avg / 1e4)}   # 명 · 억 원 · 만 원
    if sx.get("me") and sx.get("fe") and abs(sx["me"] + sx["fe"] - emp) <= emp * 0.01:
        out.update(me=int(sx["me"]), fe=int(sx["fe"]), ma=round(sx["mp"] / sx["me"] / 1e4) if sx.get("mp") else None, fa=round(sx["fp"] / sx["fe"] / 1e4) if sx.get("fp") else None)
    return out


def main():
    C.API_KEY = C.get_key()
    corp = C.load_corp_map()
    codes = [l.split()[0] for l in open("tickers_all.txt", encoding="utf-8") if l.strip() and not l.startswith("#")]
    codes = [c for c in codes if c in corp]
    today = datetime.date.today()
    y = today.year
    cands = [(y, "11014"), (y, "11012"), (y, "11013"), (y - 1, "11011"), (y - 1, "11014"), (y - 1, "11012")]
    sample = ["005930", "000660", "005380", "035420", "035720", "051910", "005490", "012330", "017670", "030200", "000270", "066570", "096770", "034730", "006400", "012450", "009150", "011200", "034020", "033780"]
    period = None
    for yr, rc in cands:                                   # 시총 상위 표본 80% 넘게 공시한 가장 최근 기간
        got = sum(1 for c in sample if c in corp and (read(corp[c]["corp_code"], yr, rc) or {}).get("emp"))
        print("기간 %d %s: 표본 %d/%d" % (yr, RC_NAME[rc], got, len(sample)), flush=True)
        if got >= len(sample) * 0.8:
            period = (yr, rc); break
    if not period:
        print("공시가 모인 기간이 없어 그대로 둡니다"); return
    yr, rc = period
    old = {}
    try:
        old = json.load(open(OUT, encoding="utf-8"))
    except Exception:                                      # noqa: BLE001
        pass
    if old.get("y") == yr and old.get("rc") == rc and old.get("n", 0) > 1500 and "--force" not in sys.argv:
        print("같은 기간(%d %s) 이미 있음" % (yr, RC_NAME[rc])); return
    items, bad = {}, {}
    for i, c in enumerate(codes, 1):
        r = read(corp[c]["corp_code"], yr, rc)
        if r and "bad" in r:
            bad[c] = r["bad"]
        elif r:
            items[c] = dict(r, n=corp[c].get("name", c))
        if i % 200 == 0:
            print("  %d/%d · 실음 %d · 뺌 %d" % (i, len(codes), len(items), len(bad)), flush=True)
    if len(items) < 1000:                                   # 반도 못 모았으면 (한도 등) 옛 것을 지킨다
        print("모인 회사 %d곳 — 너무 적어 저장하지 않음" % len(items)); return
    lab = ("'%s년 " % str(yr)[2:]) + {"11011": "연간", "11012": "상반기(1~6월)", "11013": "1분기(1~3월)", "11014": "1~9월"}[rc]
    json.dump({"updated": today.isoformat(), "y": yr, "rc": rc, "report": RC_NAME[rc], "lab": lab, "months": MONTHS[rc], "n": len(items), "items": items, "bad": bad},
              open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("저장: %s · %d곳 · 검증에서 뺀 곳 %d" % (lab, len(items), len(bad)))


if __name__ == "__main__":
    main()
