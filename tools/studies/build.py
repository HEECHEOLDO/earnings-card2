"""37~60 고정 기간 자료 재계산. 기본은 비교만, 출력은 --write."""
import itertools as it
import math
import json
import statistics as st
import sys
from pathlib import Path

def month(s, i):
    y, m = map(int, s.split('-'))
    n = y * 12 + m - 1 + i
    return '%04d-%02d' % (n // 12, n % 12 + 1)

def percent(x):
    return round(x * 100, 6)

def check(step, a, b, margin=1e-05):
    if abs(a - b) > margin:
        raise ValueError((step, a, b, margin))
data = json.loads(Path(__file__).with_name('history.json').read_text(encoding='utf-8'))
plans, v, fx = (data['plans'], data['inputs'], data['fx'])
M = [t for t in sorted(fx) if t > '2012-12']
D = M[-120:]
yr = list(range(2016, 2026))
X = fx

def gross(m, k='SPY', kr=False):
    return v[k][m]['g'] * (X[m] / X[month(m, -1)] if kr else 1)

def seq(m, k='SPY', kr=False):
    return [gross(t, k, kr) for t in m]

def prod(m, k='SPY', kr=False):
    return math.prod(seq(m, k, kr))

def flows(g, amount, start=0):
    balance = start
    out = []
    for z, c in zip(g, amount, strict=True):
        balance = max(0, balance * z + c)
        out.append(balance)
    return out

def dca(mm, con):
    g = seq(mm, kr=True)
    q = flows(g, con)
    check('DCA', q[-1], sum((a * math.prod(g[i + 1:]) for i, a in enumerate(con))), 0.001)
    return q

def need(mm):
    q = dca(mm, [1] * len(mm))[-1]
    y = math.ceil(100000000.0 / q)
    assert y * q >= 100000000.0 > (y - 1) * q
    return y
cards = {}

def card(i, title, date, kind, src, chart, unit, cols, rows, formula, limits, high, change='유지'):
    assert i not in cards and rows and all((len(x) == len(cols) for x in rows))
    obj = dict(id=i, original=plans[i - 37], title=title, period=date, type=kind, source=src, chart=chart, units=unit, columns=cols, rows=rows, formula=formula, notes=limits, key=high, change=change)
    cards[i] = obj
S = 'SPY'
K = 'SPY FX'
dt10 = '2016.01–2025.12'
dt13 = '2013.01–2025.12'
sim = '과거 자료 모의실험'
hist = '관측값 계산'
won = '원'
cash = '세전, 분배금 배당락일 재투자, 소수점 매수, 월말 환산'
a = sorted([(need(M[j:j + 120]), M[j], M[j + 119]) for j in range(37)])
card(37, '10년 적립으로 1억을 만들려면', dt13, sim, K, '37개 구간 점 분포와 사분위 표시', won, ['월납입액', '시작', '종료'], a, '1억 ÷ 월 1원씩 120회 매수한 기말 가치, 원 단위 올림', '서로 겹치는 37개 구간. 미래 필요액 예측 불가', {'오름차순 0·25·50·75·100%': [a[j][0] for j in (0, 9, 18, 27, 36)]}, '대조 가능한 시작일로 제한. 121→37구간')
a = [[2026 - n, n, need(D[-12 * n:])] for n in range(10, 4, -1)]
card(38, '5년 늦게 시작했다면', dt10, sim, K, '시작 연도별 가로 막대', won, ['시작연도', '년수', '월납입액'], a, '각 1월부터 2025년 12월 말까지 월말 매수, 1억 목표로 원 단위 올림', cash, {'월 차액': a[-1][-1] - a[0][-1], '배율': a[-1][-1] / a[0][-1]})
z = dca(D, [500000] * 120)
first = next((m for m, w in zip(D, z) if w >= 100000000.0))
card(39, '매달 50만 원, 처음 1억을 넘은 달', dt10, sim, K, '누적 납입액과 평가액 두 선, 첫 돌파점', won, ['월', '누적납입', '평가액'], [[m, 500000 * j, round(w)] for j, (m, w) in enumerate(zip(D, z), 1)], '전월 잔액 × 원화 수익배율 + 50만 원', '월말 납입 직후 기준. 장중 돌파 제외', {'처음': first, '기말': round(z[-1])})
scale = [1.05 ** (i // 12) for i in range(120)]
con = [60000000.0 * u / sum(scale) for u in scale]
zz = dca(D, con)
card(40, '같은 6천만 원, 납입 시점의 차이', dt10, sim, K, '매년 월납입액과 두 계좌 기말액 비교', won, ['연도', '정액 월납입', '증액 월납입', '정액 연말', '증액 연말'], [[yr[i], 500000, round(con[j]), round(z[j]), round(zz[j])] for i, j in enumerate(range(11, 120, 12))], '매년 1월 5% 증액, 총납입 6천만 원에 맞춰 첫 월액을 역산', '반올림 전 동일 총액. 미납입 현금 이자 제외', {'정액−증액': round(z[-1] - zz[-1])})

def quad(a, b):
    return '보합' if min(abs(a - 1), abs(b - 1)) < 1e-12 else ('+' if a > 1 else '-') + ('+' if b > 1 else '-')

def group(t):
    return {s: sum((1 for x in t if x[-1] == s)) for s in ['++', '+-', '-+', '--', '보합']}
a = [[m, percent(g - 1), percent(h - 1), quad(g, h)] for m, g, h in zip(M, seq(M), seq(M, kr=True))]
card(41, '달러와 원화, 등락이 뒤집힌 달', dt13, hist, K, '0 중심 산점도와 부호별 개월 수', '%', ['월', '달러', '원화', '달러·원화 부호'], a, '원화 수익배율 = 달러 수익배율 × 원/달러 변동배율', '보합 별도. 환율과 가격은 각 시장 월말', group(a), '240→156개월. 이전 2010년 11월 달러 보합 별도')
a = []
for y in yr:
    m = [t for t in D if t.startswith(str(y))]
    a1 = flows(seq(m), [500000 / X[str(y - 1) + '-12']] * 12)[-1] * X[m[-1]]
    a2 = dca(m, [500000] * 12)[-1]
    a.append([y, round(a1), round(a2), round(a1 - a2)])
card(42, '환전은 한 번에 할까, 매달 할까', dt10, sim, K, '연도별 선환전 우위와 열위 발산 막대', won, ['연도', '선환전', '매월환전', '선환전 차이'], a, '직전 12월 말 600만 원 환전 후 12등분 또는 매월 50만 원 환전. 매월 말 매수', '연도마다 새로 시작. 양쪽 대기자금 이자 0, 환전비용 0', {'선환전 우위': sum((row[-1] > 0 for row in a)), '연도 수': len(a)})
m = [t for t in D if '2022-01' <= t <= '2024-12']
a = [['2021-12', 100, 100]] + [[t, round(100 * u, 5), round(100 * h, 5)] for t, u, h in zip(m, it.accumulate(seq(m), lambda a, b: a * b), it.accumulate(seq(m, kr=True), lambda a, b: a * b))]

def recover(j):
    return next((a[i][0] for i in range(1, len(a)) if a[i][j] >= 100 and min((x[j] for x in a[:i])) < 100))
card(43, '2021년 말 투자금, 언제 회복했나', '2021.12–2024.12', hist, K, '기준선 100과 두 경로', '2021년 말 100', ['월', '달러', '원화'], a, '같은 월말에 100으로 출발. 100 아래로 하락 후 처음 100 이상인 월말', '각 통화별 최고점 회복과 구별', {'달러': recover(1), '원화': recover(2)})
u = prod(m[:12]) - 1
h = X['2022-12'] / X['2021-12'] - 1
check('fx decomposition', u + h + u * h, prod(m[:12], kr=True) - 1)
card(44, '2022년 SPY, 환율이 바꾼 수익률', '2021.12–2022.12', hist, K, '세 항목의 기여도와 최종 수익률 폭포', '%p, 합계 %', ['구성', '값'], [[t, percent(w)] for t, w in zip(['달러 수익률', '환율 변화', '교차 효과', '원화 수익률'], [u, h, u * h, u + h + u * h])], '(1+달러 수익률) × (1+환율 변동률) − 1', '환헤지 상품 수익이나 비용 비교 불가', {'환율 순효과 %p': percent(h + u * h)}, '대체. 동일 지수 환헤지형과 환노출형의 비용 자료 미검증')
sector = data['sectors']
order = {int(y): sorted(t, key=lambda k: -t[k][0]) for y, t in sector.items()}
period = '2017–2025'
ss = 'SECTOR'
limit = '기술·에너지·금융·헬스케어·유틸리티 ETF 5개, USD 기준. 시장 전체로 일반화 금지'
a = []
for y in range(2017, 2025):
    k = order[y][0]
    a.append([y, k, percent(sector[str(y)][k][0]), order[y + 1].index(k) + 1, percent(sector[str(y + 1)][k][0])])
card(45, '1위 업종은 이듬해 몇 위였을까', period, hist, ss, '1위에서 이듬해 순위로 이어지는 선', '위, %', ['연도', '1위', '수익률', '다음 순위', '다음 수익률'], a, '미국 업종 ETF 5개의 연간 배당락 재투자 수익률 순위', limit, {'1위 유지': sum((t[3] == 1 for t in a)), '관측': len(a), '4·5위': sum((t[3] >= 4 for t in a))})
a = [[y, order[y][-1]] + [order[y + j].index(order[y][-1]) + 1 if y + j <= 2025 else None for j in [1, 2, 3]] for y in range(2017, 2025)]
card(46, '꼴찌 업종이 다시 상위권에 들었나', period, hist, ss, '연도별 3칸 순위 열지도, 미관측은 공백', '위', ['연도', '5위', '1년 뒤', '2년 뒤', '3년 뒤'], a, '해당 연도 최하위 ETF가 이후 3년 안에 1~2위가 된 횟수. 3년을 모두 관측한 기준연도만 분모에 포함', limit, {'3년 내 상위 2위': sum((min(t[2:]) <= 2 for t in a if t[-1])), '전체 관찰': sum((t[-1] != None for t in a))}, '대체. 코스피 과거 구성 종목과 상장폐지 자료 미확인')
w = data['holdings']
p = w['spy']
q = w['xlk']
day = '2026.12.18'
hl = 'HOLD'
hm = '반도체 8개 기업만 선별해 각각 합계 100%로 환산. ETF 전체나 시가총액 비중과 구별'
a = [[k, percent(p[k]), percent(q[k])] for k in sorted(p, key=p.get, reverse=True)]
card(47, '반도체 8종 안에서 누가 가장 클까', day, hist, hl, '두 펀드가 담은 8종의 짝 막대', '선별분 %', ['종목', 'SPY 선별분', 'XLK 선별분'], a, '각 ETF 보유 수량 × 나스닥 종가를 선택 8종의 합계로 나눔', hm, {'SPY 상위3 합': percent(sum(sorted(p.values())[-3:])), 'XLK 상위3 합': percent(sum(sorted(q.values())[-3:]))}, '대체. 장기 시가총액 대신 같은 날의 8종 보유액 구성')
a = [[m, percent(gross(m) - 1), percent(gross(m, 'GLD') - 1), percent(gross(m, 'TLT') - 1), quad(gross(m, 'GLD'), gross(m, 'TLT'))] for m in M[12:] if gross(m) < 1]
card(48, '주식이 내린 달, 금과 장기채는', '2014.01–2025.12', hist, 'SPY GLD TLT', '금과 채권 부호 사분면에 해당 월 개수', '% · 개월', ['월', 'SPY', 'GLD', 'TLT', '금·채권 부호'], a, '달러 기준 SPY 월수익률 음수인 달에만 GLD와 TLT의 부호 집계', '세 ETF의 동반 하락 횟수. 하락 방어의 크기는 별도', dict(group(a), 관측=len(a)), '금 종가 차이 구간 제외, 2014년부터')
a = [[k, percent(min(p[k], q[k])), percent(max(0, p[k] - q[k])), percent(max(0, q[k] - p[k]))] for k in p]
overlap = sum((min(p[k], q[k]) for k in p))
check('overlap', overlap, 1 - sum((abs(p[k] - q[k]) for k in p)) / 2)
card(49, '같은 8종, 투자 비중도 같을까', day, hist, hl, '겹치는 비중과 나머지 100% 띠 두 개', '선별분 %', ['종목', '공통', 'SPY 쪽 초과', 'XLK 쪽 초과'], a, 'SPY와 XLK에서 뽑은 8개 종목의 재환산 비중 중 작은 쪽을 종목별로 합산', hm, {'공통 비중': percent(overlap), '서로 다른 몫': percent(1 - overlap)}, '대체. QQQ 동일 시점 원자료 미확인, 8종 부분집합끼리 비교')
a = []
for direct in [0, 100000, 200000, 300000, 400000, 500000]:
    x0 = (1000000.0 - direct) / 2 * p['NVDA']
    x1 = (1000000.0 - direct) / 2 * q['NVDA']
    a.append([direct, round(x0, 6), round(x1, 6), round(direct + x0 + x1), round(1000000.0 - direct - x0 - x1)])
card(50, '100만 원 중 엔비디아에 얼마를 담았나', day, '가상 배분', hl, '직접 보유와 두 바구니의 간접 몫을 쌓은 막대', won, ['직접', 'SPY 8종 내 몫', 'XLK 8종 내 몫', 'NVDA 합', '기타'], a, '직접 매수 뒤 남은 돈을 두 가상 바구니에 절반씩 배분. NVDA 몫 = 직접 + 두 간접 금액', hm + ' · 원 단위 반올림', {'직접 0원': a[0][-2], '직접 20만원': a[2][-2]}, '대체. 실제 ETF가 아닌 8종 바구니 2개와 직접 보유의 조합')
eq, bo, eq2, bo2 = (60, 40, 60, 40)
a = [[2015, 100, 100, 60, 60]]
for m in D:
    eq *= gross(m)
    bo *= gross(m, 'TLT')
    eq2 *= gross(m)
    bo2 *= gross(m, 'TLT')
    if m.endswith('12'):
        a.append([int(m[:4]), round(eq + bo, 5), round(eq2 + bo2, 5), percent(eq / (eq + bo)), percent(eq2 / (eq2 + bo2))])
        eq2, bo2 = (0.6 * (eq2 + bo2), 0.4 * (eq2 + bo2))
check('hold', eq + bo, 60 * prod(D) + 40 * prod(D, 'TLT'))
card(51, '60 대 40을 그냥 두면', dt10, sim, 'SPY TLT', '주식 비중 경로와 기말 잔액 쌍막대', '2015년 말 100 · %', ['연말', '그대로', '연말 재조정', '그대로 주식%', '재조정 직전 주식%'], a, 'SPY 60과 TLT 40으로 출발, 한 계좌만 연말마다 원래 비중 복원', 'USD, 추가 납입 없음. 매매 비용과 세금 제외', {'기말': a[-1][1:]})
ks = ['SPY', 'TLT', 'GLD']
pairs = list(it.combinations(ks, 2))
a = []
mm = M[12:]
for j in range(35, len(mm)):
    ms = mm[j - 35:j + 1]
    a.append([ms[-1]] + [round(st.correlation(seq(ms, x), seq(ms, y)), 6) for x, y in pairs])
card(52, '주식과 채권, 언제 같은 방향이었나', '2014.01–2025.12', hist, 'SPY GLD TLT', '세 개의 작은 선그래프, 공통 축 −1~1', '상관계수', ['종료월'] + [x + '·' + y for x, y in pairs], a, '매월 직전 36개 USD 월수익률의 피어슨 상관계수. 해당 월 포함', '첫 결과 2016.12. 상관관계는 인과관계를 뜻하지 않음', {'최근': a[-1]})
A = data['apple']
a = [[y, vv['ni'], vv['dps']] for y, vv in A.items()]
card(53, '애플, 이익이 줄어도 배당은 늘었다', 'FY2023–FY2025', hist, 'AAPL', 'FY2024 전년 대비 서로 반대인 두 화살표와 원값', '백만 USD · USD/주', ['FY', '순이익', '주당배당'], a, '회계연도 연결 순이익과 선언된 주당배당금. 같은 회계연도 정기 현금 지급 합계도 확인', '애플 9월 결산. 연환산 배당 표시와 구분', {'FY24 순이익 %': percent(a[1][1] / a[0][1] - 1), 'FY24 배당 %': percent(a[1][2] / a[0][2] - 1)}, '대체. 원안과 반대 방향의 확인된 사례')
b = A['2025']
fcf = b['ocf'] - b['capex']
left = fcf - b['cash']
card(54, '애플, 투자와 배당 뒤 남은 현금', 'FY2025 · 2025.09.27 종료', hist, 'AAPL', '현금 흐름 폭포', '백만 USD', ['항목', '금액'], [['영업현금', b['ocf']], ['유형자산 취득', -b['capex']], ['배당 지급', -b['cash']], ['차감 후', left]], '영업활동으로 번 현금 − 유형자산 취득액 − 현금 배당 지급액', '자사주 매입 등 다른 현금 흐름 제외. 기말 보유 현금과 구분', {'두 항목 차감 후': left, '배당 대비 투자 후 현금 배수': fcf / b['cash']})
dist = data['dist']
assert len(dist) == 40
shares = 1
cashUSD = 0
receivable = 0
pending = 0
rows = []
log = []
cost = v[S]['2015-12']['p']
for m in D:
    for ex, pay, amount, price in dist:
        if ex[:7] == m:
            assert pending == 0
            pending = shares * float(amount)
            receivable = float(amount)
        if pay[:7] == m:
            shares += pending / float(price)
            cashUSD += receivable
            log.append([ex, pay, amount, price, pending, shares, cashUSD])
            pending = receivable = 0
    if m.endswith('12'):
        px = v[S][m]['p']
        rows.append([m, round(px, 6), round(cashUSD, 6), round(receivable, 6), round(px + cashUSD + receivable, 6), round(px * shares + pending, 6), round(pending, 6)])
check('reinvest', shares, math.prod((1 + float(t[2]) / float(t[3]) for t in dist if t[1] <= '2025-12-31')))
check('received', sum((float(t[2]) for t in dist)), cashUSD + receivable)
card(55, '분배금을 모아 둘까, 다시 살까', dt10, sim, S, '연말 합산 가치 두 선, 마지막 미수금 별도', 'USD', ['연말', '시세', '현금 누계', '현금쪽 미수', '현금 보유 총액', '재투자 총액', '재투자쪽 미수'], rows, '2015년 말 SPY 1주. 현금은 이자 없이 보유하거나 지급일 종가에 소수점 매수. 양쪽 연말 미수금 포함', '세전. 첫 배당락 2016년 3월, 2025년 12월분은 다음 1월 수령', {'초기 USD': cost, '지급 건수': len(log), '기말 차 USD': round(rows[-1][5] - rows[-1][4], 4), '배당락 재투자 비교 USD': round(cost * prod(D), 4)}, '소비 시나리오 대신 현금 보유와 지급일 재투자 비교')
a = [[y, percent(t['op'] / t['rev']), percent(t['ni'] / t['rev'])] for y, t in data['samsung'].items()]
card(56, '삼성전자, 100원 팔아 얼마 남겼나', '2025년·2026년 3분기', hist, 'SAMSUNG', '항목별로 두 시점을 연결한 점 차트', '매출 100원당 원', ['3분기 연도', '영업이익', '순이익'], a, '연결 분기 단독 영업이익과 분기순이익 각각 ÷ 매출 × 100', '누적 제외. 두 이익은 더하지 않음. 순이익은 비지배지분 포함', {'변화 원': [round(a[1][j] - a[0][j], 4) for j in [1, 2]]})
g = seq(M, kr=True)
start = 300000000
amt = 1500000

def draw(g, c=amt, initial=start):
    return flows(g, [-c] * len(g), initial)
path1 = draw(g)
path2 = draw(g[::-1])
check('zero', draw(g, 0)[-1], draw(g[::-1], 0)[-1], 0.001)

def yearly(aa):
    return [[i // 12 + 1] + [round(x[i]) for x in aa] for i in range(11, len(aa[0]), 12)]
card(57, '같은 월수익률, 순서만 바꾼 은퇴 자금', dt13, sim, K, '원래 순서와 역순의 연차별 잔액', won, ['연차', '원래 순서', '월 역순'], [[0, start, start]] + yearly([path1, path2]), '3억 원의 원화 환산 SPY. 매월 수익 반영 후 150만 원 인출. 환율 포함 월배율 156개를 통째로 역순 배치', '역순은 가상 경로. 미래 예측이 아니며 첫해 급락을 가정하지 않음', {'인출 전 공통': round(draw(g, 0)[-1]), '원순': round(path1[-1]), '역순': round(path2[-1])}, '240→156개월, 제목에 첫해 급락 가정 삭제')
cases = [100, 150, 200, 300, 400, 500]
aa = [draw(g, k * 10000.0) for k in cases]
stats = {str(k) + '만원': {'전액 인출 개월': next((j for j, t in enumerate(arr) if t == 0), len(g)), '최종 잔액': round(arr[-1])} for k, arr in zip(cases, aa)}
for k, arr in zip(cases, aa):
    if 0 in arr:
        assert arr[arr.index(0) - 1] * g[arr.index(0)] < k * 10000.0
card(58, '매달 얼마를 꺼내면 13년 뒤 얼마나 남을까', dt13, sim, K, '월 인출액별 전액 인출 가능한 개월과 말기 잔액', won, ['연차'] + [str(k) + '만 원' for k in cases], [[0] + [start] * len(cases)] + yearly(aa), 'SPY 3억 원, 원화 환산, 매월 말 고정액 인출. 잔액 부족 시 남은 금액만 인출', '156개월 안에 고갈되지 않은 사례는 관찰 종료로 표기. 지속 가능 기간 추정 금지', stats, '기간을 제한하고 300·400·500만원 조건 추가')
a = [[j + 1] + [round(amt * (1 + h) ** j) for h in (0, 0.02, 0.04)] for j in range(21)]
card(59, '생활비가 매년 2% 또는 4% 오르면', '가상 1~21년 차', '가상 조건만', 'MATH', '3개 경로와 20년 후 차이', won, ['연차', '0%', '2%', '4%'], a, '월 150만 원 × (1 + 가정 상승률)^(연차 − 1). 연초 한 번 조정', '실제 한국 물가나 전망값으로 사용 금지', {'20년 경과 후': a[-1][1:]}, '대체. 원출처가 같은 재배포 자료를 독립 검증으로 세지 않아 가정치로 한정')
mm = [m for m in M if m >= '2022-01']
gr = seq(mm, kr=True)
base = draw(gr)
reserve = 24 * amt
invest = flows(gr, [0] * 24 + [-amt] * 24, start - reserve)
hold = [max(reserve - (j + 1) * amt, 0) for j in range(len(mm))]
tot = [x + y for x, y in zip(invest, hold)]
check('reserve', tot[-1], draw(gr[24:], amt, (start - reserve) * math.prod(gr[:24]))[-1])
card(60, '생활비 2년 치를 따로 두었다면', '2022.01–2025.12', sim, K, '총자산 두 선과 현금 소진 시점', won, ['월', '전액 투자', '현금 분리 총액', '남은 현금'], [['2021-12', start, start, reserve]] + [[m, round(x), round(y), h] for m, x, y, h in zip(mm, base, tot, hold)], '3억 원 중 3,600만 원을 현금으로 따로 두고 나머지는 SPY. 매월 말 현금부터 150만 원씩 인출', '현금 이자 0, 보충 없음. 한 시기의 경로에만 해당', {'현금분리−전액투자': round(tot[-1] - base[-1]), '소진': mm[23]}, '예금금리 미가정. 현금 보유와 매도 순서의 효과 비교')
assert sorted(cards) == list(range(37, 61))
target = Path(__file__).resolve().parents[2] / 'data/infographic-studies.json'
out = json.dumps(cards, ensure_ascii=False, indent=1, allow_nan=False)
if '--write' in sys.argv:
    target.write_text(out, encoding='utf-8')
elif json.loads(out) != json.loads(target.read_text(encoding='utf-8')):
    raise ValueError('고정 기간 계산 결과 불일치')
print('고정 기간 계산', len(cards), '장', sum((len(z['rows']) for z in cards.values())), '행 일치')
