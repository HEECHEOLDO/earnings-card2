"""누적 수집이 끝나면 이미 검증된 국내 손익 흐름의 지역별 매출만 동기화한다."""
import json
from pathlib import Path


def update(item, company):
    if item.get('m') != 'KR':
        return item
    result = {k: v for k, v in item.items() if k not in ('g', 'gl')}
    rows = (company.get('cum_segs') or company.get('segs')) if company.get('seg_kind') == '지역' else None
    if rows:
        result['g'] = [[x[0], round(x[1], 1)] for x in rows if isinstance(x, list) and len(x) == 2 and x[1]]
        result['gl'] = company.get('cum_lab') if company.get('cum_segs') else company.get('period')
    return result


def sync(folder):
    path = folder/'index.json'
    index = json.loads(path.read_text(encoding='utf-8'))
    count = 0
    for code, item in index['items'].items():
        if item.get('m') != 'KR':
            continue
        company = json.loads((folder/(code+'.json')).read_text(encoding='utf-8'))
        if company['code'] != code or company.get('period') != item.get('p'):
            raise ValueError('손익 흐름 종목 또는 기간 불일치 ' + code)
        result = update(item, company)
        if result != item:
            index['items'][code] = result
            count += 1
    if count:
        path.write_text(json.dumps(index, ensure_ascii=False, indent=0), encoding='utf-8')
    print('지역별 매출 목록 동기화', count)


if __name__ == '__main__':
    sync(Path('data/flow'))
