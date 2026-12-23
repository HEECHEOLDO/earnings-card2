"""12월 22일 검토표의 과거 706개사만 재대조한다. 최신 수익률로 대체하거나 저장하지 않는다."""
from collections import Counter
import csv
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from data_checks import positive


def official(day):
    path = ROOT / "data/krx" / (day + ".json")
    if not path.exists():
        return {}
    data = json.loads(path.read_text(encoding="utf-8"))
    return {} if data.get("naver") else data["c"]


def classify(row, start, end, events):
    code = row["코드"]
    if row["구분"] not in ("일치", "차이"):
        return row["구분"], None
    if code in events:
        return "주식 수 변동 확인", None
    a, b = start.get(code), end.get(code)
    if not positive(a) or not positive(b):
        return "공식 종가 대기", None
    if not all(a == float(row[k]) for k in ("기초KRX", "기초네이버", "기초Yahoo", "기초수정함수")):
        return "기초 재검토", None
    if not all(b == float(row[k]) for k in ("기말네이버전일가", "기말Yahoo", "기말수정함수")):
        return "기말 재검토", None
    value = round((b / a - 1) * 100, 2)
    if value != float(row["정규장검산(%)"]):
        return "산식 재검토", None
    saved = float(row["저장수익률(%)"])
    return ("공식 대조 일치" if value == saved else "공식 대조 차이"), value


def main():
    start, end = official("20251230"), official("20261222")
    events = json.loads((ROOT / "verified_actions.json").read_text(encoding="utf-8"))
    with (ROOT / "docs/regular-close-20261223.csv").open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    if len(rows) != 706 or len({r["코드"] for r in rows}) != 706:
        raise ValueError("검토표 종목 누락 또는 중복")
    counts = Counter()
    for row in rows:
        result, value = classify(row, start, end, events)
        counts[result] += 1
        if value is not None and result == "공식 대조 차이":
            print(row["코드"], row["기업"], row["저장수익률(%)"], "→", value)
    print("2025-12-30 ~ 2026-12-22 · 원화 · 배당 제외 · 당시 저장값 기준")
    for result, count in counts.items():
        print(result, count)


if __name__ == "__main__":
    main()
