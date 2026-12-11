"""정치인 재산공개(주식) 수집 — 공직윤리시스템(peti.go.kr) 재산공개 통합검색.

1) fetch : data/assets/names.txt 의 이름을 찾아 가장 최근 정기 공개(없으면 수시)의
           신고 항목 전체를 data/assets/raw/<peId>.json 으로 저장 (원문 그대로)
2) build : raw 의 '증권' 항목 중 상장주식(국내·해외)을 종목별로 풀어 data/pol.json 을 만든다
           (collect_assets_build 는 아래 build() — 원문 줄 합계와 맞춰 본다)

사이트 부담을 줄이려고 사람마다 몇 초씩 쉰다 (전체 30명 안팎).
"""
import json, os, re, sys, time, urllib.parse, urllib.request, http.cookiejar
from datetime import date

BASE = "https://www.peti.go.kr"
UA = {"User-Agent": "Mozilla/5.0 (compatible; earnings-card2 collector; +https://heecheoldo.github.io/earnings-card2/)"}
RAW = os.path.join("data", "assets", "raw")


def log(*a):
    print(*a, flush=True)


class Peti:
    def __init__(self):
        self.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        b = self.get("/peOptpListVie.do")
        self.tok = re.search(r'id="csrfToken" type="hidden" value="([^"]+)"', b).group(1)

    def get(self, path, data=None):
        if data is not None:
            data = urllib.parse.urlencode(data).encode()
        for i in range(3):
            try:
                r = self.op.open(urllib.request.Request(BASE + path, data=data, headers=UA), timeout=40)
                return r.read().decode("utf-8", "replace")
            except Exception as e:                    # noqa: BLE001
                if i == 2:
                    raise
                log("   다시 시도", path, e)
                time.sleep(5)

    def search(self, name, frm, to):
        j = json.loads(self.get("/peoptp/getListOptpListVie.do", {
            "fromOptpDt": frm, "toOptpDt": to, "firstCount": 1, "lastCount": 50,
            "ornm": "", "rgsDtrNm": name, "srchSe": "dtrSrch", "csrfToken": self.tok}))
        return j.get("result") or []

    def detail(self, rgs):
        j = json.loads(self.get("/peoptp/getListDetailPrptOptp.do", {"rgsMno": rgs, "csrfToken": self.tok}))
        return j.get("list") or []


def names():
    out = []
    with open(os.path.join("data", "assets", "names.txt"), encoding="utf-8") as f:
        for ln in f:
            ln = ln.split("#")[0].strip()
            if ln:
                nm, _, hint = [x.strip() for x in ln.partition("|")]
                out.append((nm, hint))
    return out


def fetch():
    os.makedirs(RAW, exist_ok=True)
    p = Peti()
    today = date.today()
    frm = "%d0101" % (today.year - 1)                 # 지난해 1월부터 — 정기 공개(매년 3월 말)가 늘 들어온다
    to = today.strftime("%Y%m%d")
    got = 0
    for nm, hint in names():
        try:
            rs = p.search(nm, frm, to)
        except Exception as e:                        # noqa: BLE001
            log("!!", nm, "검색 실패", e)
            continue
        # 같은 이름이 여럿이면 직위·기관 낱말로 고른다
        cand = [r for r in rs if not hint or hint in (r.get("ofpsNm") or "") + (r.get("ornm") or "")] or []
        pids = sorted({r["peId"] for r in cand})
        if len(pids) != 1:
            log("--", nm, "찾은 사람 %d명 (%s) — 건너뜀" % (len(pids), ", ".join("%s/%s" % (r.get("ornm"), r.get("ofpsNm")) for r in rs[:6])))
            continue
        # 가장 최근 공개 (같은 날이면 정기 우선)
        cand.sort(key=lambda r: (r.get("optpDt") or "", r.get("optpShpNm") == "정기"))
        r = cand[-1]
        time.sleep(3)
        try:
            lst = p.detail(r["rgsMno"])
        except Exception as e:                        # noqa: BLE001
            log("!!", nm, "상세 실패", e)
            continue
        if not lst:
            log("!!", nm, "상세 비어 있음")
            continue
        u = lst[0].get("userData") or {}
        rows = [{k: v for k, v in y.items() if v not in (None, "")} for y in (lst[0].get("optpList") or [])]
        out = {"name": nm, "peId": r["peId"], "org": r.get("ornm"), "pos": r.get("ofpsNm"),
               "optpDt": r.get("optpDt"), "basis": r.get("rgsSrDt"), "kind": r.get("optpShpNm"),
               "notice": u.get("optpNo"), "rows": rows}
        with open(os.path.join(RAW, r["peId"] + ".json"), "w", encoding="utf-8") as f:
            json.dump(out, f, ensure_ascii=False, indent=0)
        got += 1
        log("ok", nm, r.get("ornm"), r.get("ofpsNm"), r.get("optpDt"), r.get("optpShpNm"), "항목 %d" % len(rows))
        time.sleep(3)
    log("받은 사람 %d" % got)


if __name__ == "__main__":
    if "build" in sys.argv[1:]:
        import collect_assets_build
        collect_assets_build.build()
    else:
        fetch()
