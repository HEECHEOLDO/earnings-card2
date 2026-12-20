"""시험 (출력만): 앤트로픽 SEC 재무 자료(XBRL)·제출 서류"""
import json, urllib.request
UA = {"User-Agent": "fincard personal project heecheoldo@gmail.com"}
g = lambda u: json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read())
for cik in ("2130357",):
    try:
        s = g("https://data.sec.gov/submissions/CIK%010d.json" % int(cik))
        r = s["filings"]["recent"]
        print("## SUB", s.get("name"), s.get("tickers"), [(f, d, x) for f, d, x in zip(r["form"], r["filingDate"], r["isXBRL"])][:15], flush=True)
    except Exception as e: print("## SUBERR", e)
    try:
        f = g("https://data.sec.gov/api/xbrl/companyfacts/CIK%010d.json" % int(cik))
        ug = f.get("facts", {}).get("us-gaap", {})
        rv = [k for k in ug if "Revenue" in k][:5]
        print("## FACTS", len(ug), rv, [(x.get("fy"), x.get("fp"), x.get("form"), x.get("end"), x.get("val")) for k in rv[:1] for x in ug[k]["units"].get("USD", [])][-8:], flush=True)
    except Exception as e: print("## FACTERR", e)
