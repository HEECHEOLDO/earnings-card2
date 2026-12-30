"""시험 (출력만): COST 야후 이어붙이기 — 바뀐 수집기 사본으로 결과만 출력 (파일 안 씀)"""
import sys, os, json, base64, zlib
from datetime import date
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT); os.chdir(ROOT)
src = zlib.decompress(base64.b64decode(open(os.path.join(ROOT, "tools", "misc_probe_ccu.b64")).read())).decode()
mod = type(sys)("ccu"); mod.__file__ = os.path.join(ROOT, "collect_chart_us.py"); exec(compile(src, "ccu", "exec"), mod.__dict__)
MON_PATH = mod.IN_MON
try: mon = json.load(open(MON_PATH)).get("items") or {}
except Exception as e: mon = {}; print("## MONERR", e)
e = mod.extend_known("COST", date.today()); print("## EXT", None if not e else (e["d"][-6:], e["w"][-2:]), flush=True)
print("## YH", (mod.yahoo_bars("COST", "3mo", "1d") or [])[-8:], flush=True)
out, s = mod.build("COST", mon, date.today())
print("## SRC", s, flush=True)
if out:
    old = json.load(open("data/chart/us/COST.json"))
    print("## OLD", old["d"][-3:], old["w"][-2:], flush=True)
    print("## NEW", out["d"][-8:], out["w"][-3:], len(out["d"]), len(old["d"]), "r" in out, flush=True)
