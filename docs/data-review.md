# 자동 수집부터 카드 저장까지 점검하는 방법

## 새 탭 또는 수집기를 추가할 때

1. `config/tabs.json`에 화면을 등록하고 `config/collectors.json`에는 실제 출력 경로만 등록한다. `python3 -I tools/trace_data.py data/returns.json data/chart/us/COST.json`으로 기존 게시 권한과 영향 화면을 확인한다.
2. `writers`는 게시 허용 작업이다. `literal`은 HTML 내부와 직접 연결된 JS의 경로 문자열, `possible`은 폴더 접두어를 보고 추정한 화면이다. 주석·공통 번들 때문에 과대 추정할 수 있고 동적 조합과 간접 호출은 빠질 수 있다. 실제 요청과 대조한다. 인수를 생략하면 전체 집계, `--json`이면 JSON Lines를 출력한다.
3. 데이터의 종목·통화·단위·기간·조정 기준·신선도와 이전 정상본 유지 조건을 정한다. 원문 일부와 잘린 응답, 잘못된 종목, 재시도·동시 변경 예시를 오프라인 테스트로 추가한다. 별개 파일에서 같은 값을 읽으면 저장 전과 후보 커밋 검사에 동일한 검증 함수를 연결한다.
4. `python3 -I tools/check_project.py`, `python3 -I tools/validate_data.py`, `node tools/check_reliability.js`와 [공통 화면 검사](../AGENTS.md)를 실행한다. [워크플로 안내](workflows.md)는 스크립트 경로가 달라질 때 `python3 -I tools/check_project.py --write-map`으로 재생성한다.
5. 실제 정기 실행 후 시작 커밋, 단계별 결과, 게시 커밋과 Pages의 종목별 기준일을 대조한다. 파일 생성일과 거래일, 게시 성공과 개별 종목 갱신은 서로 구별한다.

## 이번 변경의 보호 범위

| 구간 | 동작 | 남은 한계 |
| --- | --- | --- |
| 수집 | 거래소 전용 종목은 일반 공급처 장애와 별도로 확인한다. COST는 특별배당으로 과거 가격 기준이 달라진 CNBC 대신 나스닥 일봉으로 주봉과 순위를 파생한다. | 휴장·거래정지 구분은 평일 검사만으로 불가능하다. 거래소 달력과 종목별 거래 상태를 별도로 확인한다. |
| 원천 | 같은 기준일의 해외 기준 종가가 직전 값과 0.5% 넘게 다르면 연장을 보류한다. 13F 발행사 매칭은 SEC 목록을 실행 중 한 번 받고 불완전하면 보관본을 사용한다. | 0.5%는 기존 동기화의 보류 기준이다. 분할·배당 오류를 확정하는 수치가 아니다. |
| 저장 | `market_integrity.py`가 통화·날짜·월봉 길이와 최근 종가를 검사한다. 직렬화를 마친 뒤 각 파일을 교체한다. | OS에서 여러 파일이 동시에 교체되지는 않는다. 후보 커밋의 원본과 짝 파일을 다시 읽어 불일치 게시를 막는다. |
| 게시 | 국내 작업의 미국 차트 쓰기를 차단한다. 두 로고 작업은 `tools/logo_index.py --write`로 실제 PNG 목록을 만들고 Git 후보와 대조한다. | 같은 파일을 동시에 바꾸면 기존 충돌 보류 규칙을 따른다. 운영에서 충돌이 반복되면 시장별 목록을 분리한다. |
| 화면 | 최근 선택의 데이터와 로고만 사용한다. 자료 로딩·부적합 시 저장을 차단한다. 일봉 없는 월간 대체 자료는 주가 추이에만 쓴다. 장기 등락은 순위 집계일을 표시한다. | 실제 단말 및 모든 조합을 검사한 것은 아니다. |
| 키 설정 | Alpha Vantage 키 선택 방식과 연간 수익률 수집 워크플로는 기존 main 설정을 유지한다. | 별도 키 변경 절차는 없다. |

## 2026년 12월 22일 오프라인 대조

최초 기준 커밋 `43aa10d9`. 배포 전 `e9c74595`에서 COST 종가와 수익률이 검토본과 같아 최신 수익률·월봉 파일을 그대로 유지했다. 미국 현지 거래일, USD, 종가 기준이다. Yahoo의 quote.close를 대조에 사용했다. adjclose는 제외했다. 두 경로의 원천 공급망 독립성은 보장하지 않는다.

- [COST 나스닥](https://api.nasdaq.com/api/quote/COST/historical?assetclass=stocks&fromdate=2015-12-23&limit=9999)과 [Yahoo](https://query1.finance.yahoo.com/v8/finance/chart/COST?range=10y&interval=1d&events=div%2Csplits)에서 10월 16일 989.11, 12월 21일 1,030.56을 확인했다. 교체된 일·주봉은 센트 단위 반올림 후 차이가 0.01달러 이내였다. 기존 차트의 10월 16일 962.08은 수익률의 기준과 달랐다. 연장 공식은 `((1 + 15.21 / 100) × 1030.56 / 989.11 − 1) × 100 = 20.04%`다. 원본 15.21%는 보관된 조정 수익률이다. 10월 16일 이후 배당은 포함하지 않는다. 이전 21.26%는 12월 18일 기준이다.
- [SPCX 나스닥](https://api.nasdaq.com/api/quote/SPCX/historical?assetclass=stocks&fromdate=2026-06-12&limit=9999)과 [Yahoo](https://query1.finance.yahoo.com/v8/finance/chart/SPCX?range=1y&interval=1d&events=div%2Csplits)에서 일치한 12월 21일 151.77만 추가했다. 6월 16일 차이는 미확정으로 유지했다.
- IP 11월 2일은 거래소와 야후가 달랐다. MSCI 11월 5일은 두 조회값 655.91이 저장 기준 659.31과 달랐다. 월봉 원본과 조정 사유를 확인하기 전 기존 값을 유지한다.
- 같은 해에 연장한 수익률은 원래 수익률과 두 종가로 재계산한다. 연도가 바뀌는 경우 연말 종가가 별도로 필요하므로 같은 식을 적용하지 않는다.
- [SEC 티커 목록](https://www.sec.gov/files/company_tickers.json)은 보관본과 티커 집합이 달랐다. 이름 매칭의 정확성은 개별 13F 원문과 별도로 대조해야 한다.
- 게시 담당이 없는 파일 중 `data/sec_tickers.json`은 조회 실패 시 참조하는 보관본이다. `data/legends.json`, `data/infographic-studies.json` 및 Wiseapp의 apps·latest는 현행 자동 게시 범위 밖이다. Wiseapp 확인 작업은 seen만 게시한다.
