"""정규장에 없는 값이 주별·일별 자료로 되돌아오지 않는지 오프라인 검사한다."""
import json
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import collect_chart_us as chart


def payload(symbol="SPCX", count=2, first="06/12/2026", last="06/15/2026"):
    rows = [{"date": first, "close": "$160.95"}, {"date": last, "close": "$192.50"}]
    return json.dumps({"data": {"symbol": symbol, "totalRecords": count, "tradesTable": {"rows": rows}}})


class StockSessions(unittest.TestCase):
    def collect(self, response):
        with patch.dict(chart.NQ, fail=0, dead=False), patch.object(chart, "get", return_value=response) as fetch, \
                patch.object(chart, "PAUSE", 0), patch.object(chart, "long_rank", return_value=None):
            data, source = chart.build("SPCX", {}, date(2026, 6, 16))
            self.assertEqual(fetch.call_count, 1)
            self.assertIn("SPCX/historical?assetclass=stocks&fromdate=2026-06-12", fetch.call_args.args[0])
            return data, source

    def test_exchange_only_after_global_failure(self):
        with patch.dict(chart.NQ, fail=5, dead=True), patch.object(chart, "get", return_value=payload()) as fetch, \
                patch.object(chart, "PAUSE", 0), patch.object(chart, "long_rank", return_value=None):
            self.assertIsNone(chart.nasdaq_bars("AAPL", "2026-06-12"))
            self.assertEqual(chart.build("SPCX", {}, date(2026, 6, 16))[1], "nasdaq")
            self.assertTrue(chart.NQ["dead"])
            fetch.assert_called_once()

    def test_mixed_quote_batch(self):
        quotes = [None, dict(symbol="BAD", last="NaN"), dict(symbol="OTHER", last="1"),
                  dict(symbol="BRK.B", last="490", last_time="2026-12-21T16:05", change="-2")]
        body = json.dumps({"FormattedQuoteResult": {"FormattedQuote": quotes}})
        with patch.object(chart, "get", return_value=body), patch.object(chart, "PAUSE", 0):
            self.assertEqual(chart.cnbc_quotes(["BAD", "BRK.B"]), {"BRK.B": (20261221, 490, -2, 965)})

    def test_regular_session(self):
        data, src = self.collect(payload())
        self.assertEqual(src, "nasdaq")
        self.assertEqual(data["d"], [[20260612, 160.95], [20260615, 192.5]])
        self.assertEqual(data["w"], data["d"])

    def test_missing_wrong_or_partial_feed(self):
        for body in (None, payload("OTHER"), payload(count=3), payload(first="06/11/2026"),
                     payload(last="06/13/2026"), payload(last="06/12/2026")):
            with self.subTest(body=body):
                self.assertEqual(self.collect(body), (None, ""))

    def test_drop_unverified_tail_only_for_affected_stock(self):
        with tempfile.TemporaryDirectory() as folder:
            for code in ("SPCX", "SPY"):
                path = Path(folder, code + ".json")
                path.write_text(json.dumps({"src": "cnbc-1y+cnbc-5y", "d": [[20260615, 161]]}))
                data = {"d": [[20260612, 160.95]], "w": [[20260612, 160.95]]}
                with patch.object(chart, "date", wraps=date) as clock:
                    clock.today.return_value = date(2026, 6, 16)
                    updated = chart.keep_tail(path, data)
                self.assertEqual(len(updated["d"]), 1 if code == "SPCX" else 2)


if __name__ == "__main__":
    unittest.main()
