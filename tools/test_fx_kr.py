"""저장된 환율 60일을 세 페이지로 재생한다. 네트워크 호출 없음."""
import io
import json
from pathlib import Path
import sys
import tempfile
from unittest import TestCase
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import collect_fx_kr as fx


class FxPages(TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / 'fx.json'
        self.original = (ROOT / 'data/fx_kr.json').read_bytes()
        self.path.write_bytes(self.original)
        self.rows = [{'localTradedAt': day, 'closePrice': str(price)}
                     for day, price in sorted(json.loads(self.original)['rates'].items(), reverse=True)]

    def replay(self, bad=None):
        replies = [io.BytesIO(json.dumps({'result': self.rows[n:n+20]}).encode()) for n in (0, 20, 40)]
        if bad is not None:
            replies[bad] = TimeoutError()
        with patch.object(fx, 'OUT', str(self.path)), patch.object(fx.urllib.request, 'urlopen', side_effect=replies):
            return fx.main()

    def test_complete(self):
        self.assertEqual(self.replay(), 0)
        self.assertEqual(json.loads(self.original)['rates'], json.loads(self.path.read_bytes())['rates'])

    def test_keep_previous(self):
        for pg in range(3):
            self.assertEqual(self.replay(pg), 1)
            self.assertEqual(self.path.read_bytes(), self.original)
        self.rows.pop(0)
        self.assertEqual(self.replay(), 1)
        self.assertEqual(self.path.read_bytes(), self.original)

    def test_invalid(self):
        original = self.rows[20]
        for change in [{'closePrice': v} for v in ['NaN', '0', '-1', 'inf']] + [
                {'localTradedAt': '9999-01-01'}, {'localTradedAt': self.rows[19]['localTradedAt']}]:
            self.rows[20] = dict(original, **change)
            self.assertEqual(self.replay(), 1)
            self.assertEqual(self.path.read_bytes(), self.original)


if __name__ == '__main__':
    import unittest
    unittest.main()
