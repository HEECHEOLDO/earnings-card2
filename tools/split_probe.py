"""무상증자·분할 확인용 원본 보기 (출력만). CODES=코드:연도,코드:연도"""
import os, sys, json
sys.path.insert(0, os.getcwd())
import collect as C
C.API_KEY = C.get_key()
m = C.load_corp_map()
for it in (os.environ.get("CODES") or "").split(","):
    code, y = it.split(":"); y = int(y)
    cc = m[code]["corp_code"]
    print("=====", code, m[code].get("name"), y)
    for yy in (y - 1, y):
        r = C.api_get("stockTotqySttus.json", {"corp_code": cc, "bsns_year": str(yy), "reprt_code": "11011"})
        for x in (r or {}).get("list", []):
            print("  총수", yy, x.get("se"), x.get("istc_totqy"), x.get("distb_stock_co"))
    r = C.api_get("irdsSttus.json", {"corp_code": cc, "bsns_year": str(y), "reprt_code": "11011"})
    for x in (r or {}).get("list", []):
        print("  증감", x.get("isu_dcrs_de"), x.get("isu_dcrs_stle"), x.get("isu_dcrs_stock_knd"), x.get("isu_dcrs_qy"), x.get("isu_dcrs_mstvdv_fval_amount"))
