# 시험용(읽기 전용): 해외 상장사의 연도별 DART 공시 통화와 원금액을 확인한다. 저장소에 아무것도 쓰지 않는다.
# CODES 입력: "900070,950190" (기본). 회사당 연간 사업보고서 최대 10건(연결 없으면 별도 1건 더)만 부른다.
import os
import subprocess
import sys

subprocess.run("git fetch -q --depth 1 origin main && git worktree add -q --detach /tmp/main FETCH_HEAD",
               shell=True, check=True)
os.chdir("/tmp/main")
sys.path.insert(0, "/tmp/main")
import collect  # noqa: E402
collect.API_KEY = collect.get_key()

codes = [c.strip() for c in (os.environ.get("CODES") or "900070,950190").split(",") if c.strip()]
try:
    corp = collect.load_corp_map()
except Exception as e:  # noqa: BLE001
    blob = collect.api_get("corpCode.xml", {}, raw=True) or b""
    text = blob[:400].decode("utf-8", "replace")
    import re
    print("corpCode 실패:", e, "| 상태", re.findall(r"<status>(.*?)</status>|\"status\"\s*:\s*\"(\d+)\"", text)[:2],
          "| 메시지", re.findall(r"<message>(.*?)</message>|\"message\"\s*:\s*\"([^\"]*)\"", text)[:2],
          "| 길이", len(blob), "| 앞부분 HTML" if "<html" in text.lower() else "")
    sys.exit(0)
DELISTED = ["900040", "900050", "900080", "900090", "900130", "900180", "900280", "950010"]
for c in DELISTED:
    info = corp.get(c)
    print("상장폐지 후보", c, info and info.get("name"), info and info.get("corp_code"))


def amount(rows, kind):
    try:
        v = collect.pick_account(rows, kind, cumulative=False)
    except Exception as e:  # noqa: BLE001
        return "오류:%s" % type(e).__name__
    return v


for code in codes:
    info = corp.get(code)
    print("==", code, info)
    if not info:
        continue
    for y in range(2016, 2026):
        rows, div = None, None
        for fs_div in ("CFS", "OFS"):
            res = collect.api_get("fnlttSinglAcntAll.json", {"corp_code": info["corp_code"], "bsns_year": str(y),
                                                             "reprt_code": "11011", "fs_div": fs_div})
            if res and res.get("status") == "000" and res.get("list"):
                rows, div = res["list"], fs_div
                break
        if not rows:
            print(y, "사업보고서 없음")
            continue
        cur = sorted({(r.get("currency") or "").strip().upper() for r in rows})
        r0 = rows[0]
        vals = {k: amount(rows, k) for k in ("rev", "op", "ni", "assets", "liab", "equity")}
        print(y, div, "통화", cur, "접수", r0.get("rcept_no"), "기간", r0.get("thstrm_nm"), r0.get("thstrm_dt", ""),
              " ".join("%s=%s" % (k, v) for k, v in vals.items()))
print("호출 수", collect._call_count)
