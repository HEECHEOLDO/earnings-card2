"""국내 연간 실적을 읽는 새 탭의 시작점. 기본은 미리보기이며 --write일 때만 로컬 파일을 만든다."""
from argparse import ArgumentParser
from html import escape
import json
from pathlib import Path
import re
import sys
from string import Template

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))
import add_tab

METRICS = {'rev': '매출액', 'op': '영업이익', 'ni': '순이익'}


def plan(root, key, title, short, code, field):
    if not re.fullmatch('[a-z][a-z0-9_-]*', key) or (root/(key+'.html')).exists():
        raise ValueError('탭 ID 형식 또는 기존 파일 확인 필요')
    if not re.fullmatch('[0-9][0-9A-Z]{5}', code):
        raise ValueError('국내 종목코드 형식 오류')
    if add_tab.plan(root):
        raise ValueError('기존 메뉴를 먼저 동기화하세요')
    data = json.loads((root/'data'/f'{code}.json').read_text(encoding='utf-8'))
    rows = data.get('annual')
    if data.get('code') != code or not rows or type(rows[-1].get(field)) not in (int, float):
        raise ValueError('최근 연간 실적을 확인할 수 없음')
    config_file = root/'config/tabs.json'
    config = json.loads(config_file.read_text(encoding='utf-8'))
    metric = METRICS[field]
    page = {
        'id': key, 'name': title, 'updates': 'kr',
        'menu': {'order': max(t['menu']['order'] for t in config['tabs'] if 'menu' in t) + 1,
                 'short': short, 'icon': '<path d="M4 4v16h16M8 16v-5m5 5V6m5 10V9"/>'},
        'catalog': {'what': f'{data["name"]}의 최근 사업연도 {metric} 카드', 'source': 'DART',
                    'check': f'{code}의 연간 실적과 공시의 기준연도, {metric} 및 억원 단위를 대조',
                    'formats': ['PNG'], 'example': key + '.html'}
    }
    config['tabs'].append(page)
    menu = add_tab.validate(config)
    template = Template((HERE/'_templates/annual.html.in').read_text(encoding='utf-8'))
    draft = template.substitute(title=escape(title), metric=metric, code=code, field=field)
    changes = {}
    for tab in config['tabs'] + [t for t in config['utility'] if t.get('nav')]:
        path = root/(tab['id']+'.html')
        html = draft if tab is page else path.read_text(encoding='utf-8')
        changes[path] = add_tab.render(html, tab, menu, config['tabs'])
    changes[config_file] = json.dumps(config, indent=2, ensure_ascii=False) + '\n'
    return changes


def main():
    parser = ArgumentParser(description=__doc__)
    for name in ('id', 'name', 'short', 'code'):
        parser.add_argument('--'+name, required=True)
    parser.add_argument('--field', choices=METRICS, required=True)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    try:
        changes = plan(ROOT, args.id, args.name, args.short, args.code, args.field)
        for path in changes:
            print(path.relative_to(ROOT))
        if args.write:
            for path, content in changes.items():
                path.write_text(content, encoding='utf-8')
        else:
            print('미리보기 완료. 저장하지 않았습니다.')
    except (ValueError, KeyError, OSError, TypeError) as error:
        parser.error(str(error))


if __name__ == '__main__':
    main()
