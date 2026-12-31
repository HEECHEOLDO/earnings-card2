"""실제 사이트 설정의 복사본으로 탭 추가와 생성 실패 조건을 확인한다."""
import copy
import json
from pathlib import Path
import re
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import add_tab


class Tabs(unittest.TestCase):
    def setUp(self):
        self.config = json.loads((ROOT / "config/tabs.json").read_text(encoding="utf-8"))
        self.tabs = self.config["tabs"]
        self.menu = add_tab.validate(self.config)

    def test_analysis_link(self):
        url = "https://dongul-finance.sparsehinny32.chatgpt.site/"
        for page in self.tabs + [t for t in self.config["utility"] if t.get("nav")]:
            nav = add_tab.nav_html(page, self.menu)
            self.assertEqual(nav.count(f'href="{url}"'), 1)
            self.assertIn(f'href="{url}" class="nav-i" target="_blank" rel="noopener noreferrer"', nav)
            self.assertIn('aria-label="분석 (새 탭)"', nav)
        for invalid in ("javascript:void(0)", "http://example.org/", "https://user@example.org/"):
            self.config["links"][0]["href"] = invalid
            with self.assertRaises(ValueError):
                add_tab.validate(self.config)

    def test_add_menu(self):
        new = copy.deepcopy(next(t for t in self.tabs if t["id"] == "moves"))
        new["id"] = "test_tab"
        new["catalog"]["example"] = "test_tab.html"
        new["menu"]["order"] = 999
        self.tabs.append(new)
        menu = add_tab.validate(self.config)
        for t in self.tabs:
            nav = add_tab.nav_html(t, menu)
            self.assertEqual(nav.count('href="./test_tab.html"'), 1)
            self.assertEqual(nav.count('class="nav-i on"'), 1)

    def test_menu_and_parent(self):
        for tab in self.tabs:
            nav = add_tab.nav_html(tab, self.menu)
            key = tab.get("parent", tab["id"])
            self.assertIn(f'href="./{key}.html" class="nav-i on"', nav)
            self.assertEqual(nav.count('href="./moves.html"'), 1)
            if key == "index":
                sub = add_tab.earnings_nav(tab, self.tabs)
                self.assertIn('href="./index.html?all=0"', sub)
                if tab["id"] == "index":
                    self.assertIn('href="./index.html?all=1" data-all class="on"', sub)
                else:
                    self.assertIn(f'href="./{tab["id"]}.html" class="on"', sub)
                self.assertEqual(sub.count('aria-current="page"'), 1)
        self.assertNotIn('nav-i on', add_tab.nav_html({"id": "status"}, self.menu))

    def test_invalid_input(self):
        for key, value in [("id", "../other"), ("id", self.tabs[1]["id"]),
                           ("catalog", dict(self.tabs[0]["catalog"], example="us.html")),
                           ("catalog", dict(self.tabs[0]["catalog"], source=""))]:
            config = copy.deepcopy(self.config)
            config["tabs"][0][key] = value
            with self.subTest(field=key), self.assertRaises(ValueError):
                add_tab.validate(config)

    def test_idempotent(self):
        page = next(t for t in self.tabs if t["id"] == "moves")
        html = (ROOT / "moves.html").read_text(encoding="utf-8")
        render = lambda s: add_tab.render(s, page, self.menu, self.tabs)
        broken = html.replace("</body>", '<script src="./health.js" defer></script></body>')
        fixed = render(broken)
        self.assertEqual(fixed.count('src="./health.js'), 1)
        self.assertEqual(fixed, render(fixed))
        with self.assertRaises(ValueError):
            render(re.sub(add_tab.NAV, "", html))


if __name__ == "__main__":
    unittest.main()
