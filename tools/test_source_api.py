"""실데이터를 변경하지 않는 프로토콜·경계·저장 시험. 테스트용 행은 임시 폴더에만 존재한다."""

from datetime import datetime
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from tools import source_inbox as inbox
import source_capture as cap
import collect as c
import collect_cash as cash

WHEN = "2026-12-23T15:05:00+00:00"
PARAMS = dict(corp_code="00126380", bsns_year="2026", reprt_code="11014", fs_div="CFS")
RN = "20261116001482"


def row(part, name, amount, add=None):
    return dict(
        PARAMS,
        rcept_no=RN,
        sj_div=part,
        account_nm=name,
        currency="KRW",
        thstrm_amount=amount,
        thstrm_add_amount=add,
    )


class SourceAPI(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.addCleanup(os.chdir, os.getcwd())
        os.chdir(tmp.name)
        self.enterContext(patch.dict(os.environ, {"DG_CAPTURE": "1", "RUNNER_TEMP": tmp.name}))
        self.enterContext(patch.object(c, "_call_count", 0))
        self.enterContext(patch.object(c, "ABORT", None))
        cap.CACHE.clear()
        cap.CODES.clear()
        self.addCleanup(cap.CACHE.clear)

    def records(self):
        return [
            json.loads(s) for p in Path("source-v1").glob("*.jsonl") for s in p.read_text().splitlines()
        ]

    def test_zero_and_units(self):
        r = cap.statement(
            PARAMS,
            [
                row("IS", "매출원가", "0", "1,000"),
                row("CF", "영업활동현금흐름", "-9"),
                row("BS", "재고자산", "-"),
                row("CIS", "기본주당순이익", "0.125"),
            ],
        )
        self.assertEqual(
            r["values"],
            {
                "quarter": {"cogs": 0, "eps": "0.125"},
                "ytd": {"cogs": 1000, "eps": None, "cfo": -9},
                "instant": {"inventory": None},
            },
        )
        inbox.check_item("fundamentals", r)

    def test_extended_facts_keep_original(self):
        original = row("BS", "재고자산", "0")
        cf = dict(row("CF", "이자수취", "83"), account_id="ifrs-full_InterestReceivedClassifiedAsOperatingActivities")
        bs = dict(row("BS", "계약자산", "90"), account_id="ifrs-full_CurrentContractAssets")
        income = dict(row("CIS", "기타포괄손익", "-2", "4"), account_id="ifrs-full_OtherComprehensiveIncome")
        record = cap.statement(PARAMS, [original, cf, bs, income])
        inbox.check_item("fundamentals", record)
        self.assertEqual(record["values"]["instant"], {"inventory": 0, "contract_current": 90})
        self.assertEqual(record["values"]["quarter"], {"oci": -2})
        self.assertEqual(record["values"]["ytd"], {"oci": 4, "interest_in_op": 83})
        for invalid in ([cf, dict(cf, thstrm_amount="52")], [dict(cf, currency="USD")],
                        [dict(bs, sj_div="IS")], [dict(bs, account_id="custom")],
                        [dict(bs, thstrm_amount="1,23")], [dict(bs, account_detail="부문별")]):
            self.assertEqual(cap.statement(PARAMS, [original, *invalid]), cap.statement(PARAMS, [original]))

    def test_extended_fields_full_roundtrip(self):
        for (g, tag), key in cap.EXTENDED.items():
            extra = dict(row(g, "", "0"), account_id=tag, reprt_code="11011")
            base = dict(row("BS", "재고자산", "10"), reprt_code="11011")
            r = cap.statement(dict(PARAMS, reprt_code="11011"), [base, extra])
            self.assertEqual(r["values"]["instant" if g == "BS" else "annual"][key], 0)
            inbox.check_item("fundamentals", r)

    def test_reject_mixed(self):
        r = row("BS", "재고자산", "0")
        for bad in (
            dict(fs_div="OFS"),
            dict(currency="USD"),
            dict(corp_code=""),
            dict(rcept_no=""),
            dict(thstrm_amount="1,00"),
            dict(thstrm_amount=2),
        ):
            with self.assertRaises(ValueError):
                cap.statement(PARAMS, [r, dict(r, **bad)])

    def test_unbalanced(self):
        r = row("BS", "재고자산", 0)
        with self.assertRaises(ValueError):
            cap.statement(
                PARAMS,
                [r]
                + [
                    dict(r, account_nm="", account_id="ifrs-full_" + s, thstrm_amount=1)
                    for s in ("Assets", "Liabilities", "Equity")
                ],
            )

    def test_actual_stored_amount_preserved_by_transport_cache(self):
        stored = json.loads((ROOT / "data/flow/005930.json").read_bytes())
        from decimal import Decimal

        n = int(Decimal(str(stored["cogs"])) * 100000000)
        payload = {"status": "000", "list": [row("IS", "매출원가", n)]}
        with (
            patch.object(
                c.urllib.request, "urlopen", return_value=io.BytesIO(json.dumps(payload).encode())
            ) as send,
            patch.object(c.time, "sleep"),
        ):
            got = c.api_get("fnlttSinglAcntAll.json", PARAMS)
            got["list"][0]["thstrm_amount"] = None
            self.assertIs(cash.C, c)
            result = cash.latest(PARAMS["corp_code"], 2026)
            self.assertEqual(result[-1], payload["list"])
            self.assertEqual(send.call_count, 1)
            self.assertIsNone(cap.cached("fnlttSinglAcntAll.json", dict(PARAMS, fs_div="OFS")))
            self.assertEqual([r[-1][-1] for r in self.records() if r[1] == "usage"], ["attempt", "hit"])

    def test_trade_probe_reuses_response(self):
        import collect_econ as econ

        with (
            patch.object(econ, "TRADE", [("t_cosm", "3304", "화장품")]),
            patch.object(econ, "key_datago", return_value="test"),
            patch.object(econ, "trade_call", return_value="<r><item></item></r>") as req,
            patch.object(econ.time, "sleep"),
            patch.object(econ, "STATUS", {}),
        ):
            econ.trade()
            self.assertEqual(req.call_count, econ.TODAY.year - 2015 + 1)
            self.assertEqual(len({call.args for call in req.call_args_list}), req.call_count)

    def test_trade_no_insecure_fallback(self):
        import collect_econ as econ

        with patch.object(econ, "get", return_value=None) as req:
            self.assertIsNone(econ.trade_call("test", "3304", "202501", "202512"))
            self.assertTrue(all(call.args[0].startswith("https://") for call in req.call_args_list))

    def test_quota_stop(self):
        with (
            patch.object(c.urllib.request, "urlopen", return_value=io.BytesIO(b'{"status":"020"}')) as send,
            patch.object(c.time, "sleep"),
        ):
            for _ in range(2):
                self.assertIsNone(c.api_get("list.json", {}))
            self.assertEqual(send.call_count, 1)

    def test_capture_failure_nonfatal(self):
        with (
            patch.object(cap, "emit", side_effect=OSError),
            patch.object(c.time, "sleep"),
            patch.object(
                c.urllib.request, "urlopen", return_value=io.BytesIO(b'{"status":"000","list":[]}')
            ),
        ):
            self.assertEqual(c.api_get("list.json", {}), {"status": "000", "list": []})

    def test_disclosure(self):
        cap.dart(
            "list.json",
            {},
            dict(
                list=[
                    dict(
                        stock_code="005930",
                        corp_code="00126380",
                        rcept_no=RN,
                        report_nm="[기재정정]분기보고서 (2026.09)",
                        rcept_dt="20261116",
                        flr_nm="private",
                    )
                ]
            ),
        )
        self.assertNotIn("private", str(self.records()))
        a = inbox.Inbox()
        a.consume("1", "collect", WHEN, self.records())
        self.assertTrue(
            next(iter(next(iter(a.files.values()))["versions"].values()))[0]["data"]["correction"]
        )

    def test_shares(self):
        r = dict(
            corp_code=PARAMS["corp_code"],
            se="보통주",
            istc_totqy="10",
            tesstk_co="1",
            distb_stock_co="9",
            rcept_no=RN,
            stlm_dt="2026-09-30",
        )
        cap.dart("stockTotqySttus.json", PARAMS, dict(list=[r, dict(r, distb_stock_co="8")]))
        self.assertEqual(len(self.records()), 1)
        inbox.check_item("shares", self.records()[0][2])

    def test_bad_prices(self):
        d = dict(
            clpr=7,
            mkp=8,
            hipr=9,
            lopr=6,
            trqu=1,
            trPrc=7,
            lstgStCnt=10,
            mrktTotAmt=70,
            mrktCtg="KOSPI",
            isinCd="KR7005930003",
        )
        self.assertEqual(cap.price_values(d)[0], 8)
        for v in (dict(trqu=-1), dict(hipr=5), dict(lopr=8), dict(mrktTotAmt=69), dict(trPrc=None)):
            with self.assertRaises(ValueError):
                cap.price_values(dict(d, **v))

    def test_provisional_not_accepted(self):
        d = {"day": "2026-12-23", "target": 1500, "items": {str(i): [] for i in range(1500)}}
        inbox.write(Path("data/krx/20261223.json"), {"naver": 1, "c": {"005930": 1}})
        self.assertIsNone(inbox.check_day(d))

    def test_ledger_replay(self):
        a = inbox.Inbox()
        for i in ("1", "1", "2"):
            a.consume(
                i,
                "collect",
                WHEN,
                [[WHEN, "usage", ["dart", "collect", event]] for event in ["attempt", "retry", "failure"]],
            )
        a.finish(datetime.fromisoformat(WHEN))
        self.assertEqual(a.state["daily"]["2026-12-24/dart"]["calls"], 4)
        self.assertEqual(a.state["policies"]["dart"]["extra"], 0)
        b = inbox.Inbox()
        b.consume("1", "collect", WHEN, [[WHEN, "usage", ["dart", "collect", "attempt"]]])
        b.finish(datetime.fromisoformat(WHEN))
        self.assertEqual(a.state, b.state)

    def test_safety(self):
        for used, remaining, need, complete, want in [
            (80, 20, 2, True, 4),
            (90, 10, 0, True, 0),
            (10, None, 0, True, 0),
            (0, 100, 0, False, 0),
            (20, 5, 0, True, 0),
            (10, 90, 90, True, 0),
        ]:
            self.assertEqual(inbox.safety(100, used, remaining, need, complete), want)

    def test_versioned(self):
        a = inbox.Inbox()
        r = cap.statement(PARAMS, [row("BS", "재고자산", 0)])
        for n in (0, 0, 1):
            v = dict(r, values={"instant": {"inventory": n}})
            a.accept(WHEN, "fundamentals", v)
        versions = next(iter(next(iter(a.files.values()))["versions"].values()))
        self.assertEqual(len(versions), 2)
        with self.assertRaises(ValueError):
            a.accept(WHEN, "fundamentals", dict(r, corp="../bad"))
        with self.assertRaises(ValueError):
            a.accept(WHEN, "fundamentals", dict(r, unknown="x"))

    def test_no_untrusted_artifact(self):
        run = {"event": "pull_request", "head_branch": "main"}
        with patch.object(inbox, "gh", return_value=json.dumps(run)):
            with self.assertRaises(ValueError):
                list(inbox.download({"workflow_run": {"id": 1}}, "collect"))


if __name__ == "__main__":
    unittest.main()
