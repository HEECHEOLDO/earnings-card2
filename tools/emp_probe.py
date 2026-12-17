"""직원 현황(empSttus) — 직원 수·1인 평균 급여·연간 급여 총액 (출력만). CODES=005930,… YEAR=2025"""
import json, os, sys
sys.argv = ['x']
sys.path.insert(0, os.getcwd())
import collect as C
C.API_KEY = C.get_key()
cm = C.load_corp_map() if hasattr(C, "load_corp_map") else {}
RAW = os.environ.get("CODES") or ""
yr, RC = os.environ.get("YEAR", "2025"), os.environ.get("RC", "11011")
if ":" in RAW:            # "2026-11014:005930,…" — 해·보고서 종류를 코드 앞에 (3분기 = 11014)
    head, RAW = RAW.split(":", 1); yr, RC = head.split("-")
def n(x):
    try: return float(str(x).replace(",", ""))
    except Exception: return None
for code in RAW.split(","):
    cc = cm.get(code, {}).get("corp_code") if isinstance(cm.get(code), dict) else cm.get(code)
    j = C.api_get("empSttus.json", {"corp_code": cc, "bsns_year": yr, "reprt_code": RC}) or {}
    rows = [r for r in (j.get("list") or []) if "합계" not in (r.get("fo_bbm") or "") + (r.get("sexdstn") or "") and "계" != (r.get("fo_bbm") or "").strip()]   # 성별합계·합계 줄은 빼야 두 번 안 센다 (LG전자)
    tot = sum(n(r.get("sm")) or 0 for r in rows)
    pay = sum(n(r.get("fyer_salary_totamt")) or 0 for r in rows)
    print("##", code, cc, "행", len(rows), "직원", int(tot), "급여총액(억)", round(pay / 1e8, 1), "1인평균(만원)", round(pay / tot / 1e4) if tot else None, "기간", yr, RC,
          "| 예:", [(r.get("fo_bbm"), r.get("sexdstn"), r.get("sm"), r.get("jan_salary_am")) for r in rows[:3]], flush=True)
