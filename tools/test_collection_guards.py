"""공시·시세 수집의 오프라인 회귀 검사. 운영 API나 실제 파일을 갱신하지 않는다."""
import copy
import json
import sys
import tempfile
import time
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch, mock_open

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import collect_holders as H
import collect_prices as R
import data_checks as checks


class DisclosureTests(unittest.TestCase):
    def test_planttech(self):
        # DART 20261116000171. 기타(*1)에 자기주식이 포함된 전체 주주 표.
        major = [dict(n="플랜텍홀딩스", rel="최대주주", pct=71.9, sh=47664000),
                 dict(n="기타(*1)", rel="-", pct=14.7, sh=9741062),
                 dict(n="포스코홀딩스", rel="-", pct=11, sh=7283818),
                 dict(n="포스코이앤씨", rel="-", pct=2.4, sh=1567907)]
        self.assertTrue(checks.holder_issue(dict(major=major)))
        self.assertEqual(H.clean(dict(major=major))["major"], major[:1])
        self.assertFalse(checks.other_holders("기타산업"))

    def test_common(self):
        self.assertFalse(H.common(dict(stock_knd="의결권 없는 주식")))
        self.assertTrue(H.common(dict(stock_knd="의결권 있는 주식")))
        self.assertTrue(checks.holder_issue(dict(major=[dict(n="보통주", pct=23.56)])))
        self.assertFalse(checks.holder_issue(dict(major=[
            dict(n="동명이인", sh=1, pct=1), dict(n="동명이인", sh=2, pct=2)])))

    def test_share_rounding(self):
        # DART 20260213001021. 소수 둘째 자리 표시와 주식 수를 따로 검산.
        d = dict(issued=24052540, treasury=1090618,
                 major=[dict(n="SBI Holdings", sh=20142773, pct=83.75),
                        dict(n="SBIFS GK", sh=2819149, pct=11.72)])
        self.assertFalse(checks.holder_issue(d))
        self.assertTrue(checks.holder_issue(dict(d, treasury=1090619)))

    def test_dates(self):
        r = dict(rcept_no="20261116001637", stlm_dt="20260930")
        self.assertEqual(H.select_report([r], "2026-06-30")[0], "2026-09-30")
        self.assertIsNone(H.select_report([dict(r, stlm_dt="")], "2026-06-30"))
        self.assertIsNone(H.select_report([dict(r, rcept_no="20261316001637")], "2026-09-30"))

    def test_protect_report(self):
        old = dict(major=[dict(n="운용사", pct=17.66)], asof="2026-09-30",
                   rcept_no="20261116001637", evidence="DART")
        with tempfile.TemporaryDirectory() as tmp, patch.object(H,"OUT",tmp):
            Path(tmp,"400760.json").write_text(json.dumps(old))
            rep = ("2026","11012","반기보고서","2026-06-30")
            with patch.object(H,"latest",return_value=([dict(rcept_no=old["rcept_no"], stlm_dt="20260930")],rep)):
                self.assertEqual(H.one("400760",{"400760":{"corp_code":"x"}},date(2026,12,21),True)[0],old)

    def test_fiscal_year(self):
        qs = [dict(y=y, q=q, rev=v) for y,q,v in [
            (2024,3,10),(2024,4,20),(2025,1,30),(2025,2,40),(2025,3,50),(2025,4,60)]]
        d = dict(fy_end=6, annual=[dict(p=2025, rev=100)], quarterly=qs)
        self.assertEqual(checks.annual_issues(d), {})
        qs[0].update(rev=50)
        self.assertEqual(checks.annual_issues(d), {2025:"대조"})
        qs[0].update(restated=True)
        self.assertEqual(checks.annual_issues(d), {2025:"재분류"})
        qs[0].update(rev=20000)
        self.assertEqual(checks.annual_issues(d), {2025:"단위"})


def slow_worker(batch, path):
    batch["AAA"]["asof"] = "2099-12-31"
    Path(path).write_text("{")
    time.sleep(10)


def successful_worker(batch, path):
    batch["AAA"].update(asof="2026-12-18", nc=[100, 110, "2026-12-18"], years={"2026":10})
    batch["BBB"]["asof"] = "2026-11-01"
    Path(path).write_text(json.dumps(batch))


class ReturnTests(unittest.TestCase):
    def setUp(self):
        self.us = dict(market="US", asof="2026-12-17", av={"asof":"2026-12-01","y":0},
                       ncb="2026-12-01", nc=[100,105,"2026-12-17"], years={"2026":5})
        self.kr = dict(market="KR", asof="2026-12-17", years={"2026":4})

    def test_cached_close(self):
        with patch("builtins.open", mock_open(read_data='{"d":[[20261217,105]]}')):
            self.assertTrue(R.current_close("AAA",self.us,"2026-12-17"))
            self.assertFalse(R.current_close("AAA",self.us,"2026-12-18"))
            self.assertFalse(R.current_close("AAA",dict(self.us, nc=[100,106,"2026-12-17"]),"2026-12-17"))
            self.assertFalse(R.current_close("AAA",dict(self.us,ncb="2026-11-30"),"2026-12-17"))

    @patch.object(R,"last_closed_weekday",return_value="2026-12-18")
    def test_timeout_and_merge(self, _):
        items = dict(AAA=self.us, BBB=copy.deepcopy(self.us), KR=self.kr)
        initial = copy.deepcopy(items)
        with patch.object(R,"_nowcast_worker",slow_worker):
            R.bounded_nowcast(items,0.15)
        self.assertEqual(items,initial)
        with patch.object(R,"_nowcast_worker",successful_worker):
            R.bounded_nowcast(items,5)
        self.assertEqual(items["AAA"]["years"]["2026"],10)
        self.assertEqual(items["BBB"],initial["BBB"])
        self.assertEqual(items["KR"],initial["KR"])

    def test_full_run(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp,"returns.json")
            mon = Path(tmp,"monthly.json")
            before = dict(items={"AAA":self.us,"000000":self.kr})
            prices = dict(items={"AAA":dict(s="2026-12",asof="2026-12-01",v=[100],nc=self.us["nc"])})
            out.write_text(json.dumps(before))
            mon.write_text(json.dumps(prices))
            entries = [("AAA","AAA","US",""),("000000","시험 종목","KR","")]
            def fresh(*args):
                return {"2026":5,"_asof":"2026-12-18"},None
            with (patch.object(R,"AV_KEY","test-only"), patch.object(R,"OUT",str(out)), patch.object(R,"OUT_M",str(mon)),
                  patch.object(R,"load_universe",return_value=entries),
                  patch.object(R,"daily_pair", side_effect=AssertionError("외부 호출 금지")), patch.object(R,"from_naver",fresh),
                  patch.object(R,"from_alpha",return_value=({"2026":1,"_asof":"2026-12-02",
                      "_pairs":[("20261202",101)]},None)),
                  patch.object(R,"bounded_nowcast",side_effect=TimeoutError), patch.object(sys,"argv",["run"])):
                R.main()
            after = json.loads(out.read_text())["items"]
            self.assertEqual(after["AAA"],self.us)
            self.assertEqual(json.loads(mon.read_text())["items"],prices["items"])
            self.assertEqual(after["000000"]["asof"],"2026-12-18")


if __name__ == "__main__":
    unittest.main()
