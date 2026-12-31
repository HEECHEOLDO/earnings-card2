"""시험 (출력만, probe 가지에서만): DART 재무제표 원자료에서 매출·영업이익·순이익 행을 모두 출력한다.
입력: CODES 환경 변수 — '종목코드:연도[:보고서코드]' 를 빈칸으로 (보고서 기본 11011 사업보고서)
예: CODES="119500:2025 053590:2023 119500:2025:11014"
API 키는 출력하지 않는다.
"""
import io, os, re, json, zipfile, urllib.request, urllib.parse, ssl
import xml.etree.ElementTree as ET

KEY = os.environ.get("DART_API_KEY", "").strip()
CTX = ssl.create_default_context()
BASE = "https://opendart.fss.or.kr/api/"
WANT = re.compile(r"매출|수익|영업이익|영업손실|당기순|분기순|반기순")


def scrub(s):
    return str(s).replace(KEY, "***") if KEY else str(s)


def call(name, params, raw=False):
    q = dict(params); q["crtfc_key"] = KEY
    u = BASE + name + "?" + urllib.parse.urlencode(q)
    b = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=180, context=CTX).read()
    return b if raw else json.loads(b.decode("utf-8"))


def main():
    jobs = [x.split(":") for x in os.environ.get("CODES", "").split() if ":" in x]
    if not KEY or not jobs:
        print("## E 키나 CODES 없음"); return
    for j in [j for j in jobs if j[0] == "doc"]:
        try:
            zb = zipfile.ZipFile(io.BytesIO(call("document.xml", {"rcept_no": j[1]}, raw=True)))
        except Exception as e:  # noqa: BLE001
            print("## E doc %s %s" % (j[1], scrub(e)[:80])); continue
        for name in zb.namelist():
            raw = zb.read(name)
            for enc in ("utf-8", "euc-kr"):
                try:
                    txt = raw.decode(enc); break
                except UnicodeDecodeError:
                    txt = raw.decode("utf-8", "ignore")
            txt = re.sub(r"<[^>]+>", " ", txt)
            txt = re.sub(r"\s+", " ", txt)
            hits = [m.start() for m in re.finditer(r"(?:수익\(매출액\)|매출액|영업이익\(손실\)|영업이익|영업수익|영업비용|지분법이익|지분법손익)\s*(?:\([^)]{0,20}\)\s*)?[\d,]{9,}", txt)][:20]
            for h in hits:
                print("## D %s %s ...%s..." % (j[1], name[-24:], txt[max(0, h - 60):h + 160]))
    jobs = [j for j in jobs if j[0] != "doc"]
    if not jobs:
        return
    blob = call("corpCode.xml", {}, raw=True)
    z = zipfile.ZipFile(io.BytesIO(blob))
    root = ET.fromstring(z.read(z.namelist()[0]))
    corp = {}
    for n in root.iter("list"):
        sc = (n.findtext("stock_code") or "").strip()
        if sc:
            corp[sc] = (n.findtext("corp_code") or "").strip()
    for j in jobs:
        code, year = j[0], j[1]
        reprt = j[2] if len(j) > 2 else "11011"
        cc = corp.get(code)
        if not cc:
            print("## E %s corp_code 없음" % code); continue
        if reprt == "11011":
            try:
                ls = call("list.json", {"corp_code": cc, "bgn_de": "%d0101" % (int(year) + 1), "end_de": "%d1231" % (int(year) + 1),
                                        "pblntf_ty": "A", "page_count": 100})
                print("## L %s %s" % (code, json.dumps([(x.get("rcept_no"), x.get("report_nm")) for x in ls.get("list") or []], ensure_ascii=False)))
            except Exception as e:  # noqa: BLE001
                print("## E list %s %s" % (code, scrub(e)[:80]))
        for fs in ("CFS", "OFS"):
            try:
                r = call("fnlttSinglAcntAll.json", {"corp_code": cc, "bsns_year": year, "reprt_code": reprt, "fs_div": fs})
            except Exception as e:  # noqa: BLE001
                print("## E %s %s %s %s" % (code, year, fs, scrub(e)[:80])); continue
            rows = r.get("list") or []
            print("## S %s %s %s %s status=%s rows=%d rcept=%s" % (code, year, reprt, fs, r.get("status"), len(rows),
                                                                  sorted({x.get("rcept_no") for x in rows})))
            for x in rows:
                if x.get("sj_div") in ("IS", "CIS") and WANT.search(x.get("account_nm") or ""):
                    print("## R %s %s %s %s|%s|%s|%s|th=%s|add=%s|frm=%s|frmadd=%s" % (
                        code, year, fs, x.get("sj_div"), x.get("account_id"), x.get("account_nm"), x.get("ord"),
                        x.get("thstrm_amount"), x.get("thstrm_add_amount"), x.get("frmtrm_amount"), x.get("frmtrm_add_amount")))


try:
    main()
except Exception as e:  # noqa: BLE001
    print("## E main %s" % scrub(e)[:120])
