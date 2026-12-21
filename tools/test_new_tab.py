"""임시 사본에서 새 탭과 메뉴를 만들고 실제 저장소는 건드리지 않는다."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import new_tab
import add_tab


def fixture(root):
    (root/'config').mkdir()
    (root/'data').mkdir()
    for path in [*HERE.parent.glob('*.html'), HERE.parent/'config/tabs.json', HERE.parent/'data/005930.json']:
        shutil.copy(path, root/path.relative_to(HERE.parent))


class Scaffold(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        fixture(self.root)

    def draft(self, key='example', code='005930'):
        return new_tab.plan(self.root, key, '연간 매출', '매출', code, 'rev')

    def test_preview_and_register(self):
        updates = self.draft()
        self.assertFalse((self.root/'example.html').exists())
        for path, content in updates.items():
            path.write_text(content, encoding='utf-8')
        self.assertEqual(add_tab.plan(self.root), {})
        new = json.loads((self.root/'config/tabs.json').read_text(encoding='utf-8'))['tabs'][-1]
        self.assertEqual(new['catalog']['example'], 'example.html')
        html = (self.root/'example.html').read_text(encoding='utf-8')
        self.assertIn('href="./example.html" class="nav-i on"', html)
        subprocess.run(['node', '--check'], input=html.split('<script>')[1].split('</script>')[0], text=True, check=True)
        with self.assertRaises(ValueError):
            self.draft()

    def test_invalid_inputs(self):
        for key in ('index', '../escape', 'name?"', 'us'):
            with self.assertRaises(ValueError):
                self.draft(key)
        with self.assertRaises(ValueError):
            self.draft(code='../test')
        with self.assertRaises(FileNotFoundError):
            self.draft(code='123ZZZ')


if __name__ == '__main__':
    unittest.main()
