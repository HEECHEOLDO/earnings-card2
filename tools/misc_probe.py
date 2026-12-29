"""시험 (출력만): 노르웨이 3분기 13F 본문 확인"""
import sys, os, re
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import collect_13f as C
base = "https://www.sec.gov/Archives/edgar/data/1374170/000137417026000090/"
for n in ["primary_doc.xml", "Q3_2026_0.xml"]:
    t, _ = C.get(base + n, is_json=False); print("## DOC", n, re.sub(r"\s+", " ", t or "")[:2800], flush=True)
