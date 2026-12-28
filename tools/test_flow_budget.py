"""돈의 흐름 호출 경계. 임시 파일과 모의 응답만 사용한다."""
from datetime import datetime
from pathlib import Path
from unittest.mock import patch
import io
import json
from contextlib import redirect_stdout, redirect_stderr
import os
import sys
import tempfile
import unittest
import urllib.error
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import collect as C
import collect_flow as F
import flow_cum as cum


def reserve(_):
    return C.reserve_call()


class FlowBudget(unittest.TestCase):
    def setUp(self):
        self.temp = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.enterContext(redirect_stdout(io.StringIO()))
        self.enterContext(redirect_stderr(io.StringIO()))
        self.env = self.temp / "env"
        self.usage = self.temp / "usage.json"
        self.usage.write_text('{"2026-12-28": 0}')
        self.enterContext(patch.dict(os.environ, {
            "GITHUB_ENV": str(self.env), "FLOW_CODES": "", "FLOW_WORKERS": "12", "DG_CAPTURE": "0"}))
        os.environ.pop("FLOW_DART_LEFT", None)
        self.enterContext(patch.object(sys, "argv", ["collect_flow.py", "--kr-only"]))
        self.enterContext(patch.multiple(F, USAGE=str(self.usage), FLOW_DAY=4500, OUT=str(self.temp)))
        self.clock = self.enterContext(patch.object(F, "kst_now", return_value=datetime(2026, 12, 28, 19, 27)))
        self.enterContext(patch.multiple(C, CACHE_DIR=str(self.temp), ABORT=None,
                                         API_KEY="", _call_count=0, reserve_call=None))
        self.enterContext(patch.object(C.time, "sleep"))
        self.enterContext(patch.object(C, "get_key", return_value=""))
        self.send = self.enterContext(patch.object(C.urllib.request, "urlopen", side_effect=AssertionError))
        self.meter = self.enterContext(patch.object(C.capture, "meter"))
        self.enterContext(patch.object(F, "build_index", side_effect=AssertionError))

    def test_failed_run_and_followups(self):
        self.usage.write_text('{"2026-12-28": 4904}')
        F.main()
        self.assertEqual(self.env.read_text(), "FLOW_DART_LEFT=0\n")
        os.environ["FLOW_DART_LEFT"] = "0"
        for step in ("--verify", "--segs", "--segs-doc", "--qsegs"):
            with patch.object(sys, "argv", ["flow_cum.py", step]):
                cum.main()
        self.send.assert_not_called()
        self.assertEqual(F.used_today(), 4904)
        self.assertEqual(set(self.temp.iterdir()), {self.env, self.usage})

    def test_rest_and_next_day(self):
        self.clock.return_value = datetime(2026, 12, 29, 6, 59)
        self.usage.write_text('{"2026-12-28": 4904}')
        with patch.object(F, "collect_cards") as collect:
            F.main()
            collect.assert_not_called()
            self.clock.return_value = datetime(2026, 12, 29, 7)
            F.main()
            self.assertEqual(collect.call_args.args[0].left.value, 4500)

    def test_us_independent(self):
        with patch.object(sys, "argv", ["collect_flow.py", "--us-only"]), patch.object(F, "collect_cards") as collect:
            F.main()
            collect.assert_called_once_with()
        with patch.object(sys, "argv", ["flow_cum.py", "--us"]), patch.object(cum, "us_cum") as us:
            os.environ["FLOW_DART_LEFT"] = "0"
            cum.main()
            us.assert_called_once_with()
        self.assertFalse(self.env.exists())

    def test_corrupt_usage_is_not_zero(self):
        self.usage.write_text('{"2026-12-28": -1}')
        with self.assertRaises(ValueError):
            F.main()
        self.send.assert_not_called()

    def test_zip_limit_and_http_limit(self):
        for response in (io.BytesIO(b"<result><status>020</status></result>"),
                         io.BytesIO(b'{"status":"020"}'),
                         urllib.error.HTTPError("", 429, "", {}, None)):
            with self.subTest(response=response):
                C.ABORT = None
                self.send.side_effect = [response]
                F.run_dart(lambda b: C.load_corp_map(), 12)
                self.meter.assert_called_with("dart", "limited")
                self.assertEqual(self.env.read_text().splitlines()[-1], "FLOW_DART_LEFT=0")
        self.assertEqual(self.send.call_count, 3)
        self.assertEqual(F.used_today(), 3)

    def test_bad_auth_and_unknown_error_still_fail(self):
        for body, message in [(b"<result><status>010</status></result>", "status 010"),
                              (b"<html>maintenance</html>", "ZIP")]:
            C.ABORT = None
            self.send.side_effect = [io.BytesIO(body)]
            with self.assertRaisesRegex(RuntimeError, message):
                F.run_dart(lambda b: C.load_corp_map(), 100)

    def test_normal_archive_and_cache(self):
        data = io.BytesIO()
        with zipfile.ZipFile(data, "w") as z:
            z.writestr("CORPCODE.xml", b"<result><list><stock_code>005930</stock_code>"
                       b"<corp_code>00126380</corp_code></list></result>")
        data.seek(0)
        self.send.side_effect = [data]
        with patch.object(C.capture, "mapping"):
            for _ in range(2):
                self.assertEqual(C.load_corp_map()["005930"]["corp_code"], "00126380")
        self.assertEqual(self.send.call_count, 1)

    def test_retry_and_step_cap(self):
        self.send.side_effect = TimeoutError
        F.run_dart(lambda b: C.api_get("corpCode.xml", {}, raw=True), 7, step_max=2)
        self.assertEqual(self.send.call_count, 2)
        self.assertEqual(F.used_today(), 2)
        self.assertEqual(self.env.read_text(), "FLOW_DART_LEFT=5\n")
        self.assertIsNone(C.reserve_call)

    def test_parallel_reservations(self):
        budget = F.DartBudget(17)
        results = []
        F.run_pool(reserve, list(range(55)), 4, results.append, lambda: True, budget)
        self.assertEqual(sum(results), 17)
        self.assertEqual(budget.left.value, 0)

    def test_live_job_shape_preserves_stock_and_failure_list(self):
        # --kr-only에서 실제 국내 종목을 선택하되 회사 조회와 작업 응답만 대체한다.
        code = "005930"
        stock = self.temp / "005930.json"
        original = (ROOT / "data/flow/005930.json").read_bytes()
        stock.write_bytes(original)
        failed = self.temp / "_fail.json"
        failed.write_text('{"existing":{"d":"2026-12-26"}}')
        def interrupt(worker, jobs, workers, on_done, budget_ok, budget):
            self.assertEqual(len(jobs), 1)
            self.assertTrue(budget_ok())
            self.assertTrue(budget.take())
            on_done(((jobs[0], None, "", 1, 0), C.HTTP_LIMIT))
            self.assertFalse(budget_ok())
            return 1
        with (patch.dict(os.environ, FLOW_CODES=code),
              patch.object(F, "FAILP", str(failed)),
              patch.object(F, "recent_kr", return_value={}),
              patch.object(C, "load_corp_map", return_value={code: {"corp_code": "00126380"}}),
              patch.object(F, "run_pool", interrupt),
              patch.object(F, "build_index", return_value={})):
            F.main()
        self.assertEqual(stock.read_bytes(), original)
        self.assertEqual(json.loads(failed.read_text()), {"existing": {"d": "2026-12-26"}})
        self.assertEqual(self.env.read_text(), "FLOW_DART_LEFT=0\n")
        self.assertEqual(F.used_today(), 1)

    def test_cumulative_steps_share_remaining(self):
        os.environ["FLOW_DART_LEFT"] = "7"
        def request():
            C.api_get("corpCode.xml", {}, raw=True)
        self.send.side_effect = [io.BytesIO(b"PK")]
        with patch.object(sys, "argv", ["flow_cum.py", "--segs"]), patch.object(cum, "cum_segs", request):
            cum.main()
        self.assertEqual(F.used_today(), 1)
        self.assertEqual(self.env.read_text(), "FLOW_DART_LEFT=6\n")

    def test_interrupted_stock(self):
        def stop(job):
            C.ABORT = C.BUDGET_STOP
            return job, None, "", 2, 0
        with patch.object(F, "_work_kr", stop):
            self.assertEqual(F.work_kr("005930")[1], C.BUDGET_STOP)


if __name__ == "__main__":
    unittest.main()
