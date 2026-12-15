"""전 세계 자산 순위 수집 시험 — 저장하지 않고 출력만 (ARGS 환경 변수 = CODES)"""
import os, sys, subprocess
args = [a for a in (os.environ.get("CODES") or "").split(",") if a and a != "x"]
sys.exit(subprocess.call([sys.executable, "collect_global_rank.py"] + args))
