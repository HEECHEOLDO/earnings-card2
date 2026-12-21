# 인포그래픽 투자 카드 01~36

`infographic.html?k=secondcap`처럼 카드 ID로 연다. 카드 번호는 승인된 기획 순서이며 URL에 쓰지 않는다. 카드 목록의 번호를 바꿀 때는 기존 주소를 유지한다.

- [계산과 등록](../assets/scripts/infographic-invest.js)에서 메뉴, 제목, 입력 자료와 계산 기준을 관리한다. 카드를 선택하면 기존 `JJ` 캐시와 회사 로고를 공유한다.
- [그림](../assets/scripts/infographic-invest-draw.js)은 계산 결과를 받아 기존 캔버스에 그린다. [탭 공통 코드](../infographic-data.js)가 검색, 제목 편집, 초기화, PNG 저장을 처리한다. 돈의 흐름 탭에는 등록하지 않는다.
- 아래 기준일은 2026-12-21 점검 당시의 값이다. 갱신 시 계산에 필요한 공통 기간을 다시 구하며 누락값을 0으로 채우지 않는다.

| 번호 | 자료와 기간 | 해석 |
| --- | --- | --- |
| 01~06 | 한국거래소 일별 시총을 정리한 FinanceData/marcap의 `rank_monthly` 연말 자료, 네이버 금융 `mcap` 2026-12-21 | 연말 비교는 2025년까지 동일 종목코드로 집계한다. 03의 분모는 상위 10개사 합계다. 06은 당일 양 시장 같은 순위의 시총을 억 원에서 조 원으로 환산한다. |
| 07~12 | CompaniesMarketCap `rank_monthly_us`의 2025년까지 연말 표본과 `mcap_us` 2026-12-18 | 단위는 억 달러다. 과거 상장폐지 종목이 빠질 수 있다. 09·10의 분모는 각 카드에 표시한 종목들의 시총 합계다. |
| 13~18 | `monthly_us`의 SPY 월말 조정종가, 2005년 12월~2025년 12월 | 배당 재투자 포함 달러 기준. 월말 관측치 사이 낙폭은 일별 낙폭과 다르다. 18은 손실률을 양수 L로 둔 L/(1−L) 공식이다. |
| 19~24 | `chart/idx`의 현지 일별 가격지수, 2026년 11월 말까지 | 배당과 환율을 제외한다. 직전 연말을 시작점으로 사용하고 달력은 직전 월말 대비 첫 거래일 등락을 포함한다. |
| 25~30 | DART 연결 재무제표와 `flow/005930`의 [삼성전자 2026년 3분기 보고서](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261116001482) | 25는 단일 분기 매출에서 원가와 판관비를 차감하고 DART API 영업이익과 대조한다. 연간 비교는 공통 결산연도인 2025년까지, 주당배당은 주식분할 조정 후 원 단위다. |
| 31~36 | `monthly_us`와 `fx_monthly`의 연말 원/달러 환율(Frankfurter·유럽중앙은행), 2025년까지 | 31은 달러 평가배율에 환율 변동배율을 곱한다. 34는 제외한 달 수익률을 0으로 둔다. 35는 직전 연말부터 12회 같은 금액을 매수한다. 36은 매월 목표 비중을 복원한 뒤 연복리와 월말 최대 낙폭을 구한다. 세금·거래비용·물가 제외. |

## 변경 검증

1. `node tools/check_investment_cards.js`로 저장 자료, 결측 월, 환산, 낙폭과 달력 경계를 검사한다. 같은 수집 자료끼리 맞는 것과 외부 출처가 독립적으로 확인된 것을 구별한다.
2. `node tools/site_check.js infographic flow`로 두 탭을 확인한다. 아래 명령으로 투자 카드만 전수 점검하고 PNG도 눈으로 검토한다.
3. 메뉴가 바뀌면 `node tools/build_catalog.js`를 실행하고 기존 카드 ID와 새 링크를 확인한다. 수정한 JS를 불러오는 HTML의 버전도 갱신한다.

```sh
ids=$(node -p "require('./assets/scripts/infographic-invest.js').InvestmentCards.definitions.map(r=>r[0]).join(',')")
for r in 169 75 11 45; do
  RATIO=$r ONLYK="$ids" node tools/line_sweep.js infographic
done
```
