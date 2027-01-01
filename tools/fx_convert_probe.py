# 시험용(읽기 전용, DART 호출 없음): claude/fx-history 의 환산 코드로 앞선 시험에서 받은 DART 원금액을 원화로 바꾼다.
# 외부 자료와 대조할 수 있게 억 원 값과 적용 환율, 저장 파일과의 관계를 출력한다.
import json
import os
import subprocess
import sys

branch = (os.environ.get("CODES") or "claude/fx-history").strip()
subprocess.run("git fetch -q --depth 1 origin %s && git worktree add -q --detach /tmp/fx FETCH_HEAD" % branch,
               shell=True, check=True)
os.chdir("/tmp/fx")
sys.path.insert(0, "/tmp/fx")
import collect as C  # noqa: E402
import foreign_earnings as F  # noqa: E402
from data_checks import financial_issue  # noqa: E402

# fx_issuer_probe.py 결과(연결 사업보고서 당기 금액, 단위 원통화)
NATIVE = {
    "900070": {y: ("CNY", v) for y, v in {
        2016: (627952794, 32395329, 25056555, 842240885, 305822557, 536418328),
        2017: (625221515, 22784781, 3973154, 822724461, 263089335, 559635126),
        2018: (621823279, 4235086, 2094918, 803163665, 253401660, 549762005),
        2019: (648316565, 27128508, 20059417, 793080269, 231400411, 561679858),
        2020: (580497009, 27811194, 20249266, 836108881, 263475514, 572633367),
        2021: (667561818, 49621205, 18512903, 788631185, 214017019, 574614166),
        2022: (645931626, 42754480, 43176942, 839759954, 212665196, 627094758),
        2023: (602118826, 19571603, 18719193, 831763107, 180062846, 651700261)}.items()},
    "950190": {y: ("HKD", v) for y, v in {
        2020: (742445216, 311556052, 254590446, 876224988, 104510072, 771714916),
        2021: (641496219, 249295114, 206306332, 870548372, 76325102, 794223270)}.items()},
}
KEYS = ("rev", "op", "ni", "assets", "liab", "equity")
for code, years in NATIVE.items():
    stored = {r["p"]: r for r in json.load(open("data/%s.json" % code))["annual"]}
    new_rows, old_rows = [], []
    for y, (ccy, vals) in sorted(years.items()):
        rate = C.fx_rate(ccy, y)
        row = dict(p=y, **{k: C.eok(v * rate) for k, v in zip(KEYS, vals)}, ccy=ccy, fx=round(rate, 4))
        s = stored.get(y, {})
        raw_match = all(abs(C.eok(v) - (s.get(k) or 0)) <= 0.05 for k, v in zip(KEYS[:3], vals))
        print(code, y, ccy, "환율 %.4f" % rate, " ".join("%s=%s" % (k, row[k]) for k in KEYS),
              "| 저장 rev=%s op=%s ni=%s 원금액과 같음=%s" % (s.get("rev"), s.get("op"), s.get("ni"), raw_match))
        if s:
            new_rows.append(dict(s, **row))
            old_rows.append(s)
    print(code, "교체 검사:", financial_issue(dict(annual=new_rows), dict(annual=old_rows)) or "통과")
print("USD 2024 비교", C.fx_rate("USD", 2024), "CNY 2024", C.fx_rate("CNY", 2024))
