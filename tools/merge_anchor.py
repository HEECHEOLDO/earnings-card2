"""data/anchor.json 이 다른 실행과 겹쳤을 때 — 저장소에 먼저 올라간 판에 내 몫(kr 또는 us)만 얹는다.

국내(collect_anchor_kr)와 해외(collect_anchor_us)가 같은 파일을 쓰는데 서로 다른 칸만 바꾼다.
예전엔 겹치면 늦게 끝난 쪽 결과를 통째로 버려서, 2시간 넘게 받은 국내 차트가 사라진 적이 있다 (2026-12-05).

쓰는 법 (git rebase 가 data/anchor.json 에서 멈췄을 때):
    python3 tools/merge_anchor.py /tmp/mine.json kr
"""
import json
import subprocess
import sys


def main():
    mine_path, part = sys.argv[1], sys.argv[2]
    mine = json.load(open(mine_path, encoding="utf-8"))
    base = json.loads(subprocess.check_output(["git", "show", "origin/main:data/anchor.json"]).decode("utf-8"))
    base[part] = mine[part]
    base["updated"] = max(str(base.get("updated") or ""), str(mine.get("updated") or ""))
    with open("data/anchor.json", "w", encoding="utf-8") as f:
        json.dump(base, f, ensure_ascii=False, separators=(",", ":"))
    print("anchor.json 합침: 저장소 판 + 내 %s" % part)


if __name__ == "__main__":
    main()
