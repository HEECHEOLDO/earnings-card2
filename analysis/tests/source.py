"""동일한 원본과 모든 기업의 공개 후보 값을 재대조한다. 네트워크를 사용하지 않는다."""
import collections
import json
from pathlib import Path
import sys

repo = Path(sys.argv[1]).resolve()
db = Path(__file__).resolve().parents[1] / 'web/db'


def read(p):
    return json.loads(p.read_text(encoding='utf-8'))


stats = collections.Counter()
index = read(db / 'index.json')
for entry in index['items']:
    market, code = entry['id'].split('-', 1)
    folder = {'KR': '', 'US': 'us', 'UL': 'unlisted'}[market]
    original = read(repo / 'data' / folder / (code + '.json'))
    record = read(db / 'co' / (entry['k'] + '.json'))
    assert original['code'] == code
    stats[market] += 1
    for source, target in [('annual','a'), ('quarterly','q')]:
        raw = original[source]
        assert len(raw) == len(record[target]), entry['id']
        for old, new in zip(raw,record[target]):
            period = str(old['p']) if source == 'annual' else f"{old['y']}Q{old['q']}"
            assert period == new['t'], (entry['id'],period)
            stats[source] += 1
            for k in ('rev','op','ni','dps_adj'):
                assert old.get(k) == new.get(k), (entry['id'],period,k)
                if k in new:
                    stats['checked'] += 1
            for k in ('assets','liab','equity'):
                if k in new:
                    assert old[k] == new[k]
                    stats['checked'] += 1
                elif old.get(k) is not None:
                    stats['blocked_fields'] += 1
    f = record.get('flow',{})
    if 'parts' in f:
        flow = read(repo / 'data/flow' / (code+'.json'))
        assert not flow.get('seg_note')
        assert f['rev'] == flow['rev'] and f['src'] == flow['src']
        assert abs(sum(x[1] for x in f['parts'])/f['rev']-1) <= .000101
        stats['parts'] += 1
print(dict(stats))
