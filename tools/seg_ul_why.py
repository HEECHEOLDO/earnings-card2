"""비상장 매출 구분이 빈 회사 — 주석에서 매출 구분 후보 표를 찾아, 지금 규칙이 왜 안 쓰는지 출력만 한다 (저장 안 함)
후보: 매출과 같은 숫자(0.5%·3%)가 든 표, 또는 맥락이 매출·수익 구분·부문인 표"""
import os, sys, re, json
sys.path.insert(0, os.getcwd())
import collect as C
C.API_KEY = C.get_key()
import flow_audit as FA, probe_audit as P

CTX = re.compile(r"수익의\s*구분|매출의?\s*구분|수익\s*분해|고객과의\s*계약|영업\s*부문|부문\s*정보|지역별|품목별|제품별|매출액?\s*내역|수익\s*내역|영업수익")
for code in (os.environ.get("CODES") or "").split(","):
    if not code:
        continue
    try:
        d = json.load(open("data/flow/%s.json" % code))
        rev = d["rev"] * 1e8
        doc = P.fetch_doc(d["src"])
        if not doc:
            print("##", code, "원문 없음"); continue
        print("##", code, d.get("name"), "rev", d["rev"], flush=True)
        n = 0
        for i, (rows, u, ctx) in enumerate(FA._tables(doc)):
            parsed = [FA._seg_row(r) for r in rows]
            hit = [j for j, (nm, v) in enumerate(parsed) if v is not None and abs(v * u - rev) <= rev * 0.03]
            c2 = re.sub(r"\s+", " ", ctx)[-120:]
            if not hit and not CTX.search(c2):
                continue
            if len(rows) < 2 or len(rows) > 45:
                continue
            flat = " ".join(" ".join(r) for r in rows)
            if re.search(r"자산총계|부채총계|당기순이익|영업이익", flat):
                continue
            n += 1
            if n > 6:
                break
            why = []
            if FA.SEG_BADCTX.search(ctx[-160:]):
                why.append("맥락 제외(%s)" % FA.SEG_BADCTX.search(ctx[-160:]).group(0))
            print("  T%d u=%s hit=%s ctx=%s %s" % (i, u, hit, c2, " ".join(why)))
            for (nm, v), r in zip(parsed, rows):
                print("     %-28s | %s | %s" % ((nm or "")[:28], " ".join(c[:12] for c in r[1:5]), "" if v is None else round(v * u / 1e8, 2)))
    except Exception as e:
        print("##", code, "오류", e)
