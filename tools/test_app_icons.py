"""검수 보류한 앱은 파일 복사와 외부 검색에서 모두 제외한다."""
import contextlib
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import app_icons


class AppIcons(unittest.TestCase):
    def test_excluded_even_for_forced_refresh(self):
        with tempfile.TemporaryDirectory() as folder, contextlib.chdir(folder):
            Path('data/wiseapp').mkdir(parents=True)
            apps = {'제외': dict(slug='skip', none=True, q='skip', have='existing.png'),
                    '보류': dict(slug='hold', none=True, q='hold'),
                    '사용': dict(slug='keep', have='existing.png')}
            Path('existing.png').write_bytes(b'icon')
            Path('data/wiseapp/apps.json').write_text(json.dumps(dict(apps=apps)), encoding='utf-8')
            for args in ([], ['--force']):
                with patch.object(sys, 'argv', ['app_icons.py', *args]), patch.object(app_icons, 'get') as get:
                    with contextlib.redirect_stdout(io.StringIO()):
                        app_icons.main()
                    get.assert_not_called()
                    self.assertEqual(list(Path('logo/app').iterdir()), [Path('logo/app/keep.png')])
                    self.assertEqual(Path('logo/app/keep.png').read_bytes(), b'icon')


if __name__ == '__main__':
    unittest.main()
