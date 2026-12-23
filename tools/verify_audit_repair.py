"""2026-12-23 비상장 정정 8건의 원문·변경 범위 검증 전용. 수집이나 쓰기는 하지 않는다."""
import argparse
import copy
import html
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tools"))
import collect_audit as audit
from validate_data import decode, verify

# 코드, 결산연도, 감사보고서, 차기 비교표. 롯데컬처웍스는 차기 정정 보고서를 대조한다.
PAIRS = [
    ("01184460", 2018, "20190327000919", "20200331001535"),
    ("01317642", 2018, "20190410000165", "20200814001368"),
    ("01380727", 2021, "20220412002473", "20230406002247"),
    ("01407893", 2019, "20200403002754", "20210331002200"),
    ("01419481", 2019, "20200401003133", "20210401003129"),
    ("01423068", 2019, "20200406001635", "20210330001529"),
    ("01486517", 2020, "20210409002706", "20220411002413"),
    ("01523386", 2021, "20220401002965", "20230403000719"),
]


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def head(doc):
    return re.sub(r"\s+", "", html.unescape(re.sub("<[^>]+>", "", doc)))[:200]


def expected(old, pair, read):
    code, year, report, following = pair
    new = copy.deepcopy(old)
    prior, row = new["annual"][:2]
    reports = new["reports"]
    require(new["code"] == code and new["source"] == "audit" and new["fy_end"] == 12
            and reports[str(year)] == report and prior["p"] == year - 1 and row["p"] == year,
            "대상·접수번호·기간 불일치")
    doc, nxt = read(report), read(following)
    period = re.search(r"(\d{4})년(\d{2})월(\d{2})일부터\d{4}년12월31일까지", head(doc))
    require(period and int(period[1]) == year and period[0] in head(nxt)
            and str(year + 1) + "년12월31일까지" in head(nxt), "당기와 비교표의 기간 불일치")
    amounts = audit.reconcile_pair(doc, nxt, row["_cfs"])
    require(amounts and row["rev"] in (None, 0)
            and all(row[k] in (None, amounts[k]) for k in ("op", "ni")), "공시 금액 불일치")
    row.update(amounts)
    _, prev, _ = audit.parse(doc, require_krw=True)
    require(prev["rev"] is None and all(prior[k] == audit.C.eok(prev[k]) for k in ("op", "ni")),
            "전기 실적 재확인 필요")
    if code == "01523386":
        require(reports[str(year - 1)] == "20210402002246" and prior["rev"] == 0, "전기 접수번호 확인")
        first = read("20210402002246")
        tables = re.findall(r"<TABLE[^>]*>(.*?)</TABLE>", first, re.S | re.I)
        require(any(["Ⅰ.영업수익", "14", "", "-"] in audit.P.rows_of(t) for t in tables),
                "주석 14와 매출 칸 확인 필요")
    else:
        require(reports[str(year - 1)] == "전기:" + report and prior["rev"] == row["rev"],
                "다른 전기 원본 또는 금액")
    if prior["op"] is None and prior["ni"] is None:
        require(re.search(r"제1(?:\(당\))?기" + str(year) + "년", head(doc))
                and all(v is None for k, v in prior.items() if k not in ("p", "rev", "_cfs")),
                "첫 결산 이전에 다른 정보 존재")
        row["period_start"] = "-".join(period.groups())
        new["annual"].pop(0)
        del reports[str(year - 1)]
    else:
        prior["rev"] = None
    return new


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="DART 본문 파일 un접수번호를 보관한 폴더")
    parser.add_argument("--base", default="be45afd5", help="정정 직전 저장소 커밋")
    args = parser.parse_args()
    for pair in PAIRS:
        path = "data/unlisted/" + pair[0] + ".json"
        old = decode(subprocess.check_output(["git", "show", "--end-of-options", args.base + ":" + path], cwd=ROOT))
        current = decode((ROOT / path).read_bytes())
        verified = expected(old, pair, lambda r: (args.archive / ("un" + r)).read_text(encoding="utf-8"))
        require(current == verified, path + " 허용 범위 밖 변경")
        verify(path, current)
        print(pair[0], current["name"], pair[1], "원문·기간·수치·변경 범위 일치")


if __name__ == "__main__":
    main()
