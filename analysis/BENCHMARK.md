# 돈굴돈굴 기업 분석 화면 조사

2026년 12월 30일과 31일 한국시간에 국내외 후보 페이지 71개 주소에 접근했다. URL 수에는 동일 서비스의 다른 경로와 접근 실패가 포함된다. 아래는 실제로 읽을 수 있었던 공개 메뉴, 소개와 설명서에 근거한 판단이다. 방문자 순위, 유료 기능, 회원 화면의 동작이나 이용률을 검증한 조사는 아니다. 타사 수치와 디자인 자산을 가져오지 않았다.

## 사용자가 하려는 일에 따라 비교한 결과

| 사용자 과제 | 확인한 공개 자료 | 관찰과 반영 | 남은 검증 |
|---|---|---|---|
| 기업을 빠르게 찾기 | [Npay 증권](https://finance.naver.com/item/main.naver?code=005930) · [토스증권](https://www.tossinvest.com/) | 검색 단축키와 정렬 도구가 첫 화면에 있다. 상단 검색, /와 Alt 또는 Cmd + K, 랭킹 안에서 초성·별칭 검색을 제공한다. | 오타·동명이인과 법인명 변경으로 인한 누락 |
| 국내·해외와 비상장 구분 | [다음 금융](https://finance.daum.net/) · [딥서치](https://www.deepsearch.com/) · [38커뮤니케이션](https://www.38.co.kr/) · [데이터히어로](https://www.datahero.co.kr/) | 시장 분류와 비상장 기업 검색을 참고했다. 검색은 통합하고 순위는 시장별로 나눈다. 비상장은 브랜드와 법인명을 함께 표시한다. | 상장 이력과 과거 법인명이 확인된 자료만 연결 |
| 관심 기업 모으기 | [초이스스탁US](https://www.choicestock.co.kr/) · [Simply Wall St](https://simplywall.st/) · [MarketWatch](https://www.marketwatch.com/) | 관심 목록에서 다시 탐색할 수 있게 랭킹 행에 별표와 관심만 필터를 둔다. 별도 로그인 없이 기기에 기억하고 필터링 전 전체 순위도 보존한다. | 첫 저장 안내와 브라우저별 저장 공간 차이 |
| 필요한 종목 솎기 | [TradingView 도움말](https://www.tradingview.com/support/solutions/43000718866-how-to-use-the-stock-screener/) · [Stock Rover](https://www.stockrover.com/) · [한국경제](https://markets.hankyung.com/) | 재무 항목과 기간을 나눠 선택하고 정렬한다. 연간·분기, 증가율, 금액, 이익률 차이를 구분한다. 검색 결과를 눌러 해당 기간의 지표로 이동하고 뒤로 가면 필터를 복원한다. | 업종 분류가 일부 기업에 비어 있어 업종 순위를 보류 |
| 긴 기간과 같은 분기를 비교하기 | [Macrotrends](https://www.macrotrends.net/stocks/charts/AAPL/apple/revenue) · [TIKR](https://www.tikr.com/) · [Screener.in](https://www.screener.in/company/TCS/consolidated/) | 장기 추이와 연간·분기 재무표를 한 화면에서 탐색한다. 3·5·10년과 전체 범위, 선·막대, 펼치는 표, 실제 첫 기간과 마지막 기간, 표본 수를 제공한다. | 기업별 역사와 최신 공시 원문 대조. 타사의 보유 기간을 우리 자료에 적용하지 않는다. |
| 기업 비교와 실적의 배경 이해 | [Portfolio Visualizer](https://www.portfoliovisualizer.com/) · [Seeking Alpha](https://seekingalpha.com/) · [Robinhood](https://robinhood.com/us/en/stocks/AAPL/) | 비교 도구와 기업별 차트, 실적 영역을 살폈다. 기존 두 기업의 공통 기간 비교를 유지하고 제품별 분기 추이, 잉여현금과 영업현금 비교를 추가했다. | 통화·결산월이 다른 경우의 비교와 비경상 손익 설명 |
| 값의 근거 확인 | [Quartr](https://quartr.com/) · [Nasdaq](https://www.nasdaq.com/market-activity/stocks/aapl/financials) · [Fiscal.ai](https://fiscal.ai/) | 공시와 실적 발표 자료 접근성 및 데이터 연결을 살폈다. 기업의 기준과 출처, 차트별 표, 연간과 누적의 차이를 설명하는 모바일 가이드를 연결했다. | 모든 점에 원문 링크를 달려면 공시번호 단위 연결이 추가로 필요하다. |
| 공시 수집과 정정 이력 | [OpenDART](https://opendart.fss.or.kr/) · [SEC](https://www.sec.gov/search-filings/edgar-application-programming-interfaces) | 기존 공식 응답에서 비교기간과 원래 공시번호를 분리해 축적한다. 기간, 통화, 연결·별도와 단위가 맞는 값만 차트에 포함한다. | 신규 기록이 실제 정기 게시되는지와 정정 후 이력 유지 여부 재확인 |

## 범위와 우선순위

- FnGuide 및 CompanyGuide는 503, Yahoo Finance는 429, Finviz 등은 403, Google Finance는 요청 확인 화면을 받았다. 버틀러는 앞선 공개 자료 범위다. 접근이 제한된 페이지와 이름만 보인 화면은 기능 검증에서 제외했다. 실제 가입, 유료 구독, 접근 우회는 하지 않았다.
- 목표는 기업 검색 → 원한 기간의 숫자 확인 → 근거 확인 → 비교·저장 → 원래 목록으로 복귀를 모바일 한 손으로 끝내는 것이다. 시세 주문, 매매 계좌, 추천 신호, 외부 추적 코드나 유료 서비스는 추가하지 않는다.
- 다음 검증은 데이터 누락과 정정 → 기간 연결 → 터치·키보드·확대 → 검색 실패 → 비교와 관심 목록 → 느린 연결·배포 장애 순이다. 같은 조건의 전후 시험과 작은 화면 검사를 통과한 변경만 공개한다. 화면을 실제 사용한 사람의 성공률과 편의성은 계측하지 않았다.

## 2026년 12월 31일 추가 반영

- [Screener](https://www.screener.in/company/TCS/consolidated/)의 긴 기간 선택과 [Macrotrends](https://www.macrotrends.net/stocks/charts/AAPL/apple/revenue)의 전년 동기 비교를 참고했다. 지표별 관측 범위를 먼저 보여주고 자료가 길면 20년·30년을 제공한다. 연간·분기별로 전년 같은 시점의 값이 있을 때만 비교한다.
- [한국경제](https://markets.hankyung.com/stock/005930/financial-summary)의 연간·분기 구분과 [초이스스탁US](https://www.choicestock.co.kr/search/summary/AAPL)의 지표 맥락을 참고했다. 시점 이동 시 그 시점의 값, 전년 값, 증감을 같은 영역에서 확인한다. 타사 수치와 그래픽은 사용하지 않았다.

## 2027년 1월 1일 · 기업을 찾고 두 회사의 실적을 읽기까지

이번 비교의 기준은 지표를 몇 번의 조작으로 찾는지, 증감의 분모와 회계기간이 드러나는지, 선택한 조건을 비교·공유해도 유지하는지였다. 공개 HTML과 제공사 설명의 범위에서 조사했다. 경쟁사에 로그인하거나 유료 기능을 사용하지 않았고, 트래픽·정확도 순위나 선호도 조사로 해석할 수 없다. 타사 데이터·로고·차트는 복제하지 않았다.

| 공개 자료 | 확인한 기능 | 돈굴돈굴에서 취한 조치와 남은 한계 |
|---|---|---|
| [버틀러](https://www.butler.works/ko/home) | 단축키 검색·최근 종목·스크리너, 부문별 실적과 수주 그래프 소개 | 관심과 최근 기업을 검색에 노출하고 종합 차트를 이름으로 찾게 했다. 사업별 내역은 공시가 확보된 경우만 표시한다. |
| [네이버페이 증권](https://m.stock.naver.com/domestic/stock/005930/total) · [한국경제](https://markets.hankyung.com/stock/005930/financial-summary) | 거래 구분과 시점, 연간·분기 표, 단위·산식 설명 | 실적 기준 시점과 출처를 같은 줄에 뒀다. 갱신일과 공시 회계기간을 구별한다. 실시간 시세를 표방하지 않는다. |
| [아이투자 V차트](https://itooza.com/vchart) · [실적속보](https://itooza.com/inter) | 기간, 재무 주제, 전년 동기 수치와 흑자·적자 전환 | 전년과 같은 기간이 있는지 확인하고 기준 변경과 0 분모를 구별했다. 연간·분기·연속 네 분기를 분리했다. |
| [OpenDART](https://opendart.fss.or.kr/disclosureinfo/fnltt/cmpnyacnt/main.do) · [DART](https://dart.fss.or.kr/dsab001/main.do) | 보고서·기준·기간별 비교와 공시 검색 | 회사명 옆과 상단의 기업 비교 모두 종합 화면의 연간·분기와 선택한 기한을 전달한다. 원문은 접수번호가 있을 때만 연결한다. |
| [Stock Analysis](https://stockanalysis.com/stocks/aapl/) · [재무표](https://stockanalysis.com/stocks/aapl/financials/) · [기업 비교](https://stockanalysis.com/stocks/compare/aapl-vs-msft/) | 주요 숫자 옆 증감률, 표에서 지표 고르기, 두 회사 비교 | 첫 화면 네 지표와 추세를 묶었다. 숫자를 선택하면 해당 시점으로 그래프를 바로 확대한다. |
| [TradingView 재무](https://kr.tradingview.com/symbols/KRX-005930/financials-income-statement/) | 연간·분기, 지표 찾기, 최근 실적 변화 | 종합의 실제 차트를 검색하고 결과가 없으면 검색어를 지표 모음으로 넘긴다. |
| [Koyfin](https://www.koyfin.com/features/financial-analysis/) · [그래프](https://www.koyfin.com/features/advanced-graphing/) | 재무표와 그래프 이동, 회사 간 같은 설정 재사용 안내 | 탭·기간·비교 경로를 일치시켰다. 조건은 주소로 복구된다. 여러 템플릿을 계정별 저장하는 기능은 없다. |
| [Macrotrends](https://www.macrotrends.net/stocks/charts/AAPL/apple/revenue) · [Screener](https://www.screener.in/company/TCS/consolidated/) | 장기 추이와 YoY, 섹션 바로가기와 원천 문서 | 기존 장기 차트를 보존하고 요약 옆에 자료 접근 경로를 제공했다. |
| [Simply Wall St](https://simplywall.st/stocks/us/tech/nasdaq-aapl/apple) · [Fiscal.ai](https://fiscal.ai/products/terminal/) | 요약과 갱신 시점, 원문 추적 소개 | 확인 가능한 값과 증감으로 요약하고 기준·출처를 바로 보이게 했다. 모든 셀의 원문 위치까지 추적되지는 않는다. |

FnGuide의 [기업 페이지](https://comp.fnguide.com/SVO2/ASP/SVD_Main.asp?pGB=1&gicode=A005930)는 이번 환경에서 503이었고 증권플러스는 소개 메타데이터만 확인돼 비교 근거에서 제외했다. 서비스 간 동일한 조건의 사용자 수행 시간·오류율과 실제 아이폰·태블릿 조작 검증이 남아 있다.

## 2027년 1월 2일 · 한 시점에서 다섯 기업 읽기

돈굴돈굴 v27에서 다섯 기업을 선택하면 공시 비교표의 최소 폭은 766px였다. 차트 위 설명을 닫은 뒤에도 휴대폰 한 화면 폭에서 다섯 기업의 선택 지표를 비교하는 것을 목표로 했다.

| 공개 페이지에서 확인한 것 | 돈굴돈굴에서 적용한 부분 |
|---|---|
| [버틀러](https://www.butler.works/ko/home)의 기업·지수 검색과 최근 본 종목, 관심기업 진입 | 기존 검색 단축키와 선택한 기업 순서를 유지했다. 기간을 바꿔도 기업을 다시 고를 필요가 없다. |
| [TradingView 비교 도움말](https://www.tradingview.com/support/solutions/43000543053-compare-see-how-symbols-perform-side-by-side/)의 기업별 색상과 첫 시점 대비 공통 백분율 축 | 차트와 같은 색과 단위를 사용했다. 기간을 넘겨도 가로 막대의 영점과 배율을 고정했다. 첫 기간 대비에서는 원래 금액도 남겼다. |
| [Screener의 동종 기업 표](https://www.screener.in/company/TCS/consolidated/)의 분기 순이익·매출과 전년 동기 증감 열 | 기업마다 수치와 전년 동기 변화를 나란히 뒀다. 적자에서 흑자로 전환한 경우 의미를 글로 표시한다. |
| [Macrotrends의 연도별 매출](https://www.macrotrends.net/stocks/charts/AAPL/apple/revenue)의 금액과 전년 변화 | 같은 분기끼리 비교하고 누락된 분기를 인접 분기로 대체하지 않는다. |
| [Simply Wall St](https://simplywall.st/stocks/us/tech/nasdaq-aapl/apple)의 경쟁사와 과거 실적 비교 진입점 | 비교표의 각 기간에서 해당 차트로 바로 돌아간다. 자동으로 경쟁사를 바꾸거나 투자 점수를 매기지 않는다. |

공개 HTML과 공식 도움말에서 확인한 범위다. 로그인 뒤 기능과 실제 방문·저장·공유 비율은 확인하지 않았다. 외부 사이트의 수치는 사용하지 않았다. FnGuide, Stock Analysis, Koyfin은 원문 접근 실패로 이번 판단에서 제외했다.

## 2027년 1월 2일 · 기업 검색에서 비교까지

공개 화면의 문구와 사용 설명서를 확인했다. 다른 서비스의 사용량이나 내부 검색 알고리즘을 측정한 것은 아니다.

| 참조한 공개 자료 | 확인한 요소 | 돈굴돈굴에 적용한 내용 |
|---|---|---|
| [버틀러](https://www.butler.works/ko/home) · [Npay 증권](https://stock.naver.com/domestic/stock/005930/price) | 검색 단축키, 최근 종목과 관심 기업에서 다시 찾는 흐름 | 기존 단축키와 관심 기업을 유지하고 검색창 안에서 바로 여러 기업을 선택한다. |
| [KIND 상장법인 목록](https://kind.krx.co.kr/corpgeneral/corpList.do?method=loadInitPage) · [SEC EDGAR](https://www.sec.gov/edgar/search/) | 시장과 회사명 구분, 회사명·티커·식별자 검색 | 시장이 명시된 코드는 해당 시장에서만 찾는다. 이름과 종목코드를 붙여 넣을 수 있다. CIK 검색은 지원하지 않는다. |
| [TradingView 비교 가이드](https://www.tradingview.com/support/solutions/43000543053-compare-see-how-symbols-perform-side-by-side/) | 종목 추가와 동일 기준 비율 비교 | 검색 결과에서 최대 5곳을 고른다. 원화·달러 기업을 함께 고르면 첫 기간 대비 매출 변화율로 연다. 주가 수익률이나 환산 금액을 뜻하지 않는다. |

검색 결과에 기업명만 보면 검색 이유를 알기 어려운 경우가 있었다. 예를 들어 ‘공인중개사’는 에듀윌의 관련어다. 일치한 메타데이터만 기업명 아래에 추가했다. 기업명과 코드의 직접 일치가 우선이다. 공개 HTML에 접근할 수 없었던 MarketWatch 스크리너는 이번 비교 근거에서 제외했다.

## 2027년 1월 2일 · 원하는 두 시점의 변화 읽기

- [TradingView의 비교 도움말](https://www.tradingview.com/support/solutions/43000543053-compare-see-how-symbols-perform-side-by-side/)에서 첫 표시점이 바뀔 때 비율의 기준도 달라지는 동작을 확인했다. 돈굴돈굴에서는 차트 전체의 첫 기간, 사용자가 조회 중인 한 시점, 따로 고정한 두 시점을 구별한다. 두 시점의 증감은 표시용으로 환산한 차트 좌표를 거치지 않고 각 회사의 실적 원값으로 계산한다.
- [세인트루이스 연은 FRED의 GDP 화면](https://fred.stlouisfed.org/series/GDP)은 단위와 주기, 다른 변환 방식 및 고정한 시간 범위를 구별한다. 장기 추이에서는 연간과 분기를 구분하고 실제 저장된 두 금액을 함께 표시한다. 이익률처럼 두 값이 이미 백분율이면 차이는 %p로 읽는다.
- 기존 [버틀러와 Npay 증권 조사](#2027년-1월-2일--기업-검색에서-비교까지)에서 확인한 기업 탐색 흐름과 이어지도록 비교 목록과 검색 방법은 그대로 뒀다.
- 이번 조사에서 Stock Analysis와 Highcharts 범위 선택 안내, OECD 자료 페이지는 접근이 거절돼 근거에서 제외했다. 공개 도움말과 공개 페이지 문구만 확인했다.
