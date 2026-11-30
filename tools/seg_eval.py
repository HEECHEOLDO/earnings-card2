# 시험용 — seg_dump 로 받아 둔 원문(캐시)으로 매출 구조 읽기를 돌려 본다
# 매출 구조 하네스: 내려받은 원문으로 collect_flow 의 부문 표 읽기를 오프라인으로 돌려 본다
import sys, os, json, gzip, glob, re
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import importlib
import collect_flow as CF, flow_audit as FA, probe_audit as P
D = 'out'
if not glob.glob(D + '/*.json'):          # 캐시 없음 — 실패 메일이 가지 않게 조용히 끝낸다
    print('받아 둔 원문 없음'); sys.exit(0)


def load(code, tag):
    p = '%s/%s_%s.html.gz' % (D, code, tag)
    return gzip.open(p, 'rt', encoding='utf-8').read() if os.path.exists(p) else None


def run(code, verbose=False):
    m = json.load(open('%s/%s.json' % (D, code)))
    doc = load(code, 'cur')
    if not doc or not m.get('rev'):
        return 'nodoc', None
    u = 1e8 if m.get('unit') in (None, '억') else 1
    rev = m['rev'] * (1e8 if abs(m['rev']) < 1e7 else 1)
    cum = (m.get('cum_rev') or 0) * (1e8 if m.get('cum_rev') and abs(m['cum_rev']) < 1e7 else 1)
    tabs = FA._tables(doc)
    got = CF.seg_table(tabs, rev)
    if CF.seg_ok(got):
        return 'old_q', got
    dbg = []
    got = CF.seg_table2(tabs, rev, dbg)
    if got:
        return 'new_q', got
    if cum:
        g2 = CF.seg_table(tabs, cum)
        g2 = g2 if CF.seg_ok(g2) else CF.seg_table2(tabs, cum, dbg)
        if g2:
            pdoc = load(code, 'prev')
            if not pdoc:
                return 'cum_noprev', g2
            pt = FA._tables(pdoc)
            pv = None
            for rows_, uu, c in pt:          # 앞 보고서: 같은 부문 이름이 다 있는 표 (자기 합계 기준)
                for r in rows_[1:]:
                    if r and any(CF.SEG2_TOT.match(re.sub(r"\s+", "", x)) for x in r[:3]):
                        for x in r[1:]:
                            t = P.num(re.sub(r"\(\s*-?[\d.,]+\s*%\s*\)$", "", x.strip()))
                            if t and t > 0:
                                g = CF.seg_table([(rows_, uu, c)], t * uu) or CF.seg_table2([(rows_, uu, c)], t * uu)
                                if g and set(g[0]) == set(g2[0]):
                                    pv = g; break
                        if pv: break
                if pv: break
            if pv:
                q = {n: g2[0][n] - pv[0][n] for n in g2[0]}
                ok = all(x >= -abs(rev) * 0.002 for x in q.values()) and abs(sum(q.values()) + g2[1] - pv[1] - rev) <= max(abs(rev) * 0.001, 5e7) and sum(1 for x in q.values() if x >= abs(rev) * 0.01) >= 2
                return ('cum_sub' if ok else 'cum_sub_bad'), (q, g2[1] - pv[1])
            return 'cum_noprevmatch', g2
    if verbose:
        for d in dbg[:6]: print('   dbg', d)
    return 'none', None


if __name__ == '__main__':
    from collections import Counter
    codes = sorted(set(os.path.basename(p).split('.')[0] for p in glob.glob(D + '/*.json')))
    c = Counter(); res = {}
    for k in codes:
        try:
            r, g = run(k)
        except Exception as e:
            r, g = 'err:' + str(e)[:40], None
        c[r] += 1; res[k] = r
    print(c)
    V = os.environ.get('VERBOSE', '')
    for k in codes:
        m = json.load(open('%s/%s.json' % (D, k)))
        if V == 'all' or res[k] in V.split(','):
            print('==', k, m.get('name'), res[k])
            if res[k] == 'none' and V:
                run(k, True)
            elif res[k] in ('new_q', 'cum_sub', 'cum_sub_bad', 'cum_noprevmatch'):
                r, g = run(k)
                sg = g[0] if g else {}
                print('   ', round(sum(sg.values()) / 1e8), '억 |', ' · '.join('%s %d' % (n, round(v / 1e8)) for n, v in list(sg.items())[:9]), '| 조정', round((g[1] if g else 0) / 1e8))
    DUMP = [x for x in os.environ.get('DUMP', '').split(',') if x]
    for k in DUMP:                       # 표 원본 보기: 종목코드 (부문 표 같아 보이는 것만)
        doc = load(k, 'cur')
        if not doc:
            continue
        print('#### 표', k)
        for rows, u, ctx in FA._tables(doc):
            if len(rows) >= 4 and rows[0] and CF.SEG2_HEADW.search(re.sub(r"\s+", "", rows[0][0])) and any(any(CF.SEG2_TOT.match(re.sub(r"\s+", "", c)) for c in r[:3]) for r in rows):
                print('--- ctx', repr(ctx[-70:]), 'u', u)
                for r in rows[:30]:
                    print('   |', ' | '.join(c.strip()[:18] for c in r))
