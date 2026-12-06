#!/usr/bin/env python3
"""시험: collect_seg_us 를 돌려 결과를 로그로만 (커밋 안 함) — 새 사업 한 줄 시안용"""
import os
import sys
sys.path.insert(0, os.getcwd())
import collect_seg_us as C  # noqa: E402
keys = {t["key"] for t in C.TARGETS}
sys.argv = ["x"] + [k for k in (os.environ.get("CODES") or "").split(",") if k in keys] + ["--dump"]
C.main()
