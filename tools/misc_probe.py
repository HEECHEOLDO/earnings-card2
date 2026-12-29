"""시험 (출력만): 노르웨이·오크트리·사이언 최근 13F 제출 목록 (SEC EDGAR)"""
import json, urllib.request
UA = {"User-Agent": "earnings-card2 research contact@example.com"}
for cik in ["1374170", "949509", "1649339"]:
    try:
        d = json.loads(urllib.request.urlopen(urllib.request.Request("https://data.sec.gov/submissions/CIK%010d.json" % int(cik), headers=UA), timeout=30).read())
        r = d["filings"]["recent"]
        rows = [(r["form"][i], r["reportDate"][i], r["filingDate"][i], r["accessionNumber"][i]) for i in range(len(r["form"])) if r["form"][i].startswith("13F")][:5]
        print("## SEC", cik, d.get("name"), rows, flush=True)
    except Exception as e: print("## ERR", cik, e, flush=True)
