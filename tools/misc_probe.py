"""시험 (출력만): 노르웨이 3분기 13F 정보표를 왜 못 읽는지"""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import collect_13f as C
base = "https://www.sec.gov/Archives/edgar/data/1374170/000137417026000090/"
idx, why = C.get(base + "index.json"); print("## IDX", why, [(f["name"], f.get("size")) for f in (idx or {}).get("directory", {}).get("item", [])], flush=True)
for f in (idx or {}).get("directory", {}).get("item", []):
    n = f["name"]
    if not n.lower().endswith(".xml"): continue
    t0 = time.time(); txt, w = C.get(base + n, is_json=False); dt = time.time() - t0
    print("## XML", n, "len", len(txt or ""), "why", w, "sec %.1f" % dt, "head", (txt or "")[:200].replace("\n", " "), flush=True)
    if txt:
        try: rows = C.parse_infotable(txt); print("## PARSE", n, len(rows or []), flush=True)
        except Exception as e: print("## PARSEERR", n, repr(e)[:300], flush=True)
