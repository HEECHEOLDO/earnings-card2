"""python3 -I tools/test_health_files.py — 외부 접속 없이 점검 목록과 종목 파일을 대조한다."""
import runpy
import unittest
from pathlib import Path
from unittest.mock import patch

CHECK = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'check_health.py'))
file_issues = CHECK['file_issues']


class FileIssuesTest(unittest.TestCase):
    def test_earnings_files(self):
        for key, folder in [('kr', 'data'), ('us', 'data/us'), ('unlisted', 'data/unlisted')]:
            code = {'kr': '005930', 'us': 'AAPL', 'unlisted': '00100090'}[key]
            files = {folder + '/index.json': {'companies': [{'code': code}]}}
            path = folder + '/' + code + '.json'
            with self.subTest(key=key), patch.dict(file_issues.__globals__, jload=files.get):
                self.assertIn(code, file_issues(key))
                files[path] = {'code': code, 'annual': [], 'quarterly': []}
                self.assertIn(code, file_issues(key))
                files[path] = {'code': 'OTHER', 'annual': [{}]}
                self.assertIn(code, file_issues(key))
                files[path] = {'code': code, 'quarterly': [{}]}
                self.assertEqual(file_issues(key), '')

    def test_price_files(self):
        files = {'data/anchor.json': {'kr': {'items': {'005930': {}}, 'young': ['000660']}},
                 'data/chart/us_list.json': {'items': {'AAPL': 'AAPL'}},
                 'data/chart/kr/005930.json': {'w': [[]]},
                 'data/chart/kr/000660.json': {'w': [], 'd': []}}
        with patch.dict(file_issues.__globals__, jload=files.get):
            self.assertIn('000660', file_issues('chart_kr'))
            self.assertNotIn('005930', file_issues('chart_kr'))
            self.assertIn('AAPL', file_issues('chart_us'))
            files['data/chart/us/AAPL.json'] = {'d': [[]]}
            self.assertEqual(file_issues('chart_us'), '')

    def test_missing_inventory(self):
        with patch.dict(file_issues.__globals__, jload={}.get):
            for key in ['chart_us', 'chart_kr', 'kr', 'us', 'unlisted', 'audit']:
                self.assertIn('목록', file_issues(key))


if __name__ == '__main__':
    unittest.main()
