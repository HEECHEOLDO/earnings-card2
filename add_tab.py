#!/usr/bin/env python3
"""config/tabs.json에서 공통 메뉴를 생성한다. --dry는 미리보기, --check는 차이가 있으면 실패."""
import argparse
import json
import re
from html import escape
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
NAV = re.compile(r'<nav class="nav"[^>]*>.*?</nav>', re.S)
SUBNAV = re.compile(r'<div class="subnav" aria-label="실적 구분">.*?</div>', re.S)
HEALTH = re.compile(r'<script src="\./health\.js(?:\?[^"]*)?" defer></script>')
STYLE = re.compile(r'<link rel="stylesheet" href="\./assets/styles/navigation\.css(?:\?[^"]*)?">')
SEARCH = re.compile(r'<script src="\./assets/scripts/site-search\.js(?:\?[^"]*)?" defer></script>')
SEARCH_TAG = '<script src="./assets/scripts/site-search.js?v=1231edu" defer></script>'
ICON = re.compile(r'<link rel="icon" type="image/png" href="\./assets/dongul\.png">')
ICON_TAG = '<link rel="icon" type="image/png" href="./assets/dongul.png">'
STYLE_TAG = '<link rel="stylesheet" href="./assets/styles/navigation.css?v=4">'
HEALTH_TAG = '<script src="./health.js?v=1221r" defer></script>'


def validate(config):
    """파일 경로·메뉴·카드 설명을 모두 확인한 뒤에만 HTML을 수정한다."""
    tabs = config["tabs"]
    # 외부 사이트는 공통 메뉴에만 표시한다. 카드 목록과 로컬 HTML 생성 대상에서는 제외한다.
    links = config.get("links", [])
    pages = tabs + config["utility"] + links
    seen, orders = set(), set()
    for page in pages:
        key = page["id"]
        if not re.fullmatch(r"[a-z][a-z0-9_-]*", key) or key in seen:
            raise ValueError(f"잘못된 탭 ID 또는 중복: {key}")
        seen.add(key)
        if not page["name"].strip():
            raise ValueError(f"{key}: 이름이 비어 있음")
    for tab in tabs:
        key, info = tab["id"], tab["catalog"]
        for field in ("what", "source", "check", "example"):
            if not info.get(field, "").strip():
                raise ValueError(f"{key}: {field} 누락")
        url = urlsplit(info["example"])
        if url.scheme or url.netloc or url.path != key + ".html":
            raise ValueError(f"{key}: 예시 주소가 실제 탭과 다름")
        formats = info["formats"]
        if not isinstance(formats, list) or not formats or set(formats) - {"PNG", "CSV", "GIF", "MP4"}:
            raise ValueError(f"{key}: 저장 형식 확인 필요")
        if "href" in tab:
            raise ValueError(f"{key}: 외부 사이트는 links에만 지정")
    for link in links:
        url = urlsplit(link.get("href", ""))
        if url.scheme != "https" or not url.hostname or url.username is not None or "menu" not in link:
            raise ValueError(f'{link["id"]}: 외부 메뉴와 HTTPS 주소 확인 필요')
    for tab in tabs + links:
        key = tab["id"]
        if "menu" in tab:
            m = tab["menu"]
            order = m["order"]
            if ("parent" in tab or not isinstance(order, int) or order in orders
                    or not m["short"].strip() or not m["icon"].strip()):
                raise ValueError(f"{key}: 메뉴 순서·짧은 이름·아이콘 확인 필요")
            orders.add(order)
        elif tab.get("parent") != "index" or not tab.get("subLabel"):
            raise ValueError(f"{key}: 상위 메뉴가 없음")
    return sorted((t for t in tabs + links if "menu" in t), key=lambda t: t["menu"]["order"])


def nav_html(page, menu):
    update = ' data-updates="' + escape(page["updates"]) + '"' if page.get("updates") else ""
    lines = [f'<nav class="nav" aria-label="메뉴"{update}>']
    active = page.get("parent", page["id"])
    for tab in menu:
        key, m = tab["id"], tab["menu"]
        label = escape(m.get("label", tab["name"]))
        on = " on" if active == key else ""
        href = escape(tab.get("href", f"./{key}.html"))
        extra = ""
        if "href" in tab:
            extra = (' target="_blank" rel="noopener noreferrer"'
                     f' aria-label="{label} (새 탭)" title="{label} (새 탭)"')
        lines.extend([
            f'      <a href="{href}" class="nav-i{on}"{extra}>',
            f'        <svg viewBox="0 0 24 24" aria-hidden="true">{m["icon"]}</svg>',
            f'        <span class="nav-full">{label}</span><span class="nav-short">{escape(m["short"])}</span>',
            '      </a>',
        ])
    return "\n".join(lines + ["    </nav>"])


def earnings_nav(page, tabs):
    default_all = ' class="on" aria-current="page"' if page["id"] == "index" else ""
    lines = ['<div class="subnav" aria-label="실적 구분">',
             f'    <a href="./{page["id"]}.html?all=1" data-all{default_all}>전체</a>']
    for t in tabs:
        if t.get("parent", t["id"]) != "index":
            continue
        active = ' class="on" aria-current="page"' if t["id"] == page["id"] and not default_all else ""
        scope = "?all=0" if t["id"] == "index" else ""
        lines.append(f'    <a href="./{t["id"]}.html{scope}"{active}>{escape(t["subLabel"])}</a>')
    return "\n".join(lines + ["  </div>"])


def render(html, page, menu, tabs):
    if len(NAV.findall(html)) != 1:
        raise ValueError(f'{page["id"]}: <nav class="nav"> 영역이 하나여야 함')
    html = NAV.sub(lambda _: nav_html(page, menu), html)
    if page.get("parent", page["id"]) == "index":
        if len(SUBNAV.findall(html)) != 1:
            raise ValueError(f'{page["id"]}: 실적 하위 메뉴 영역 확인 필요')
        html = SUBNAV.sub(lambda _: earnings_nav(page, tabs), html)
    # 제목·개별 탭 내용은 건드리지 않는다. 공통 파일은 버전이 바뀌어도 한 번만 삽입한다.
    for pattern, tag, marker in ((HEALTH, HEALTH_TAG, "</body>"), (STYLE, STYLE_TAG, "</head>"), (ICON, ICON_TAG, "</head>"), (SEARCH, SEARCH_TAG, "</body>")):
        if pattern.search(html):
            html = pattern.sub(tag, html, count=1)
            first = pattern.search(html).end()
            html = html[:first] + pattern.sub("", html[first:])
        elif marker in html:
            html = html.replace(marker, tag + "\n" + marker, 1)
        elif marker == "</head>" and "<body" in html:
            html = html.replace("<body", tag + "\n<body", 1)
        else:
            raise ValueError(f'{page["id"]}: {marker} 위치 확인 필요')
    return html


def plan(root):
    config = json.loads((root / "config/tabs.json").read_text(encoding="utf-8"))
    menu = validate(config)
    changes = {}
    pages = config["tabs"] + [p for p in config["utility"] if p.get("nav")]
    for page in pages:
        path = root / (page["id"] + ".html")
        original = path.read_text(encoding="utf-8")
        updated = render(original, page, menu, config["tabs"])
        if updated != original:
            changes[path] = updated
    return changes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--dry", action="store_true")
    group.add_argument("--check", action="store_true")
    args = parser.parse_args()
    try:
        changes = plan(ROOT)
        for path, content in changes.items():
            print(path.name)
            if not (args.dry or args.check):
                path.write_text(content, encoding="utf-8")
    except (KeyError, TypeError, ValueError, OSError) as error:
        parser.error(str(error))
    print("공통 메뉴 변경", len(changes), "개")
    return int(args.check and bool(changes))


if __name__ == "__main__":
    raise SystemExit(main())
