# 시험용(읽기 전용): 수정 브랜치의 collect_anchor.py 로 신정(2027-01-01) 기준 국내 기준점을 몇 종목만 다시 만들고
# 저장된 2026-12-30 기준 기준점과 비교한다. 결과 파일은 시험 실행기 안에만 남는다.
import json
import os
import subprocess
import sys

branch = (os.environ.get("CODES") or "claude/fx-history").strip()
subprocess.run("git fetch -q --depth 1 origin %s && git worktree add -q --detach /tmp/fx FETCH_HEAD" % branch,
               shell=True, check=True)
os.chdir("/tmp/fx")
old = json.load(open("data/anchor.json"))["kr"]["items"]
r = subprocess.run([sys.executable, "collect_anchor.py", "--kr", "--limit", "6", "--base", "2027-01-01", "--fresh", "--force"],
                   capture_output=True, text=True)
print("\n".join(l for l in (r.stdout + r.stderr).splitlines() if "종목" in l or "!!" in l or "기준일" in l)[-1500:])
new = json.load(open("data/anchor.json"))["kr"]["items"]
same = diff = 0
for code, got in list(new.items())[:6]:
    prev = old.get(code) or {}
    for k, v in got.items():
        if k in ("name",):
            continue
        ok = prev.get(k) == v
        same += ok
        diff += not ok
        if not ok:
            print("다름", code, k, v, "저장", prev.get(k))
    print(code, got.get("name"), {k: got[k] for k in ("now", "1", "5", "20") if k in got})
print("새 기준점 %d종목 · 저장값과 같음 %d · 다름 %d" % (len(new), same, diff))
