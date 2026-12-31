"""비상장 교육사 추가 큐. 네트워크와 데이터 파일 쓰기는 모두 차단한다."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
import os
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import collect_audit as A


class EducationQueue(unittest.TestCase):
    def setUp(self):
        self.now = datetime.now(timezone.utc)
        self.policy = dict(reference_limit=20000, complete=True, remaining=5000, reserved=1200, extra=60)
        self.usage = dict(calls=15000)
        self.ledger = dict(updated=self.now.isoformat(), policies={"dart": self.policy},
                           daily={A.U.today() + "/dart": self.usage})

    def test_rows(self):
        rows = A.education_queue(set())
        self.assertTrue(rows)
        ids = {r["code"] for r in rows}
        self.assertEqual(len(rows), len(ids))
        self.assertFalse({"00875875", "01563047"} & ids)
        self.assertFalse(A.education_queue(ids))
        self.assertEqual(len(rows), len({r["receipt"] for r in rows}))

    def test_spare(self):
        room = lambda: A.extra_calls(self.ledger, self.now, 0, 1500)
        self.assertEqual(room(), A.PER_COMPANY)
        self.assertEqual(A.extra_calls(self.ledger, self.now, 0, 4), 4)
        self.assertEqual(A.extra_calls(self.ledger, self.now, 1800, 1500), 0)
        self.assertEqual(A.extra_calls(self.ledger, self.now + timedelta(minutes=15), 0, 1500), 0)
        self.assertEqual(A.extra_calls(self.ledger, self.now - timedelta(seconds=5), 0, 1500), 0)
        self.policy.update(remaining=4000, reserved=1980)
        self.assertEqual(room(), 10)
        self.usage["calls"] = 18000
        self.assertEqual(room(), 0)
        self.usage["calls"] = 15000
        for opts in [dict(complete=False), dict(remaining=None), dict(extra=0), dict(extra=-1),
                     dict(remaining=2000), dict(remaining=123.5), dict(reserved=None)]:
            with patch.dict(self.policy, opts):
                self.assertEqual(room(), 0)
        self.usage["limited"] = 1
        self.assertEqual(room(), 0)
        self.assertEqual(A.extra_calls({}, self.now, 0, 1500), 0)

    def test_schedule(self):
        self.enterContext(patch.dict(os.environ, GITHUB_EVENT_NAME="schedule"))
        self.enterContext(patch.object(sys, "argv", ["collect_audit.py"]))
        self.enterContext(patch.object(A, "BUDGET", 0))
        self.enterContext(patch.object(A.C, "API_KEY", None))
        self.enterContext(patch.object(A.C, "get_key", return_value=""))
        self.enterContext(patch.object(A.C, "api_get", side_effect=AssertionError("offline")))
        self.enterContext(patch.object(A.C, "_call_count", 0))
        self.enterContext(patch.object(A, "log"))
        self.enterContext(patch.object(A, "load_list", return_value=
                                      [dict(code="00875875", codes=["00875875"], name="에듀윌")]))
        self.enterContext(patch.object(A.U, "load_list", return_value=[]))
        self.enterContext(patch.object(A.U, "jsave"))
        self.enterContext(patch.object(A.U, "rebuild_index", return_value=0))
        self.enterContext(patch.object(A, "sync_meta"))
        read = A.U.jload
        def local(path, default):
            if str(path).startswith("config/"):
                return read(path, default)
            if str(path).endswith("/usage.json"):
                return self.ledger
            if str(path).endswith("00875875.json"):
                return dict(source="audit")
            return default
        self.enterContext(patch.object(A.U, "jload", side_effect=local))
        first = A.education_queue(set())[0]
        self.enterContext(patch.object(A, "education_queue", return_value=[first]))
        exists = os.path.exists
        self.enterContext(patch.object(A.os.path, "exists", side_effect=lambda p:
                                      str(p).endswith("00875875.json") or
                                      (not str(p).endswith(first["code"] + ".json") and exists(p))))
        order = []
        def check(x, _):
            order.append(x["code"])
            if x["code"] == first["code"]:
                for i in range(A.PER_COMPANY):
                    self.assertTrue(A.C.reserve_call())
                    A.C._call_count += 1
                self.assertFalse(A.C.reserve_call())
            return None, "미확인"
        self.enterContext(patch.object(A, "collect_one", side_effect=check))
        with patch.dict(self.policy, complete=False):
            A.main()
        self.assertEqual(order, ["00875875"])
        order.clear()
        A.main()
        self.assertEqual(order, ["00875875", first["code"]])
        self.assertIsNone(A.C.reserve_call)


if __name__ == "__main__":
    unittest.main()
