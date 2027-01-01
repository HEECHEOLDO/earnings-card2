# 시험용: 분석 사이트 브랜치를 최신 main 자료로 빌드하고 README의 전체 검사를 돌린다 (jsdom·fonttools가 필요한 검사 포함).
# CODES 입력에 검사할 브랜치 이름을 넣는다. 결과만 출력하고 실패로 끝내지 않는다.
import glob
import os
import subprocess
import sys

branch = (os.environ.get("CODES") or "analysis-live").strip()
A, M = "/tmp/an", "/tmp/main"


def sh(cmd, cwd=None, env=None, quiet=False):
    r = subprocess.run(cmd, shell=True, cwd=cwd, env=env, capture_output=True, text=True)
    tail = (r.stdout + r.stderr).strip().splitlines()[-3:]
    if not quiet or r.returncode:
        print(("✓" if r.returncode == 0 else "✗ %d" % r.returncode), cmd[:110], "|", " / ".join(t[:160] for t in tail))
    return r.returncode


sh("git fetch -q --depth 1 origin %s && git worktree add -q --detach %s FETCH_HEAD" % (branch, A))
sh("git fetch -q --depth 1 origin main && git worktree add -q --detach %s FETCH_HEAD" % M)
sh("git -C %s log --oneline -1 && git -C %s log --oneline -1" % (A, M))
node = sorted(glob.glob("/opt/hostedtoolcache/node/22.*/x64/bin"))
env = dict(os.environ)
if node:
    env["PATH"] = node[-1] + ":" + env["PATH"]
sh("node --version", env=env)
an = A + "/analysis"
sh("npm install --no-save --silent jsdom@26", cwd=an, env=env, quiet=True)
sh("python3 -m pip install -q fonttools brotli", env=env, quiet=True)
out = "/tmp/out"
os.makedirs(out, exist_ok=True)
steps = [
    "python3 -I build.py %s" % M,
    "python3 -I hosting/early.py %s" % M,
    "python3 -I hosting/industries.py %s" % M,
    "python3 -I tests/source.py %s" % M,
    "node tests/profit.mjs %s" % M,
]
steps += ["node tests/%s.mjs %s %s" % (t, M, M) for t in
          "model board indicators history insights overview overview-values history-controls comparison-dom "
          "research-dom chart-view dialog-focus loading-state read-retry sync-label touch-targets".split()]
steps += ["PLOT_WIDTH=%d node tests/comparison-dom.mjs %s" % (w, M) for w in (320, 390, 560, 768, 1440)]
steps += [
    "node tests/axis.mjs > %s/axis.json && python3 -I tests/axis.py < %s/axis.json" % (out, out),
    "node tests/history-axis.mjs > %s/h.json && python3 -I tests/axis.py --history < %s/h.json" % (out, out),
    "bash hosting/prepare.sh %s/site %s ci-check %s" % (out, M, M),
    "node tests/worker.mjs %s/site %s" % (out, M),
    "node tests/pack.mjs %s/site" % out,
    "node tests/reviewed-sync.mjs %s %s" % (M, M),
    "python3 -I tests/security.py %s/site" % out,
]
fails = 0
for s in steps:
    if s.startswith("bash hosting/prepare.sh"):
        os.makedirs(out + "/site", exist_ok=True)
    fails += sh(s, cwd=an, env=env) != 0
print("검사 %d개 중 실패 %d" % (len(steps), fails))
sys.exit(0)
