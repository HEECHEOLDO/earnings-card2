# 개발 안내

## 화면에서 숫자까지 추적하기

```text
GitHub Actions → 수집·검증 스크립트 → data/ 목록과 종목 파일
                                       ↓
         HTML에서 종목·기간 선택 → 카드 그리기 → PNG·영상·CSV
                                       ↓
                tools/build_catalog.js → catalog.json · catalog.txt · catalog/
```

정기 수집은 [자동화 실행 경로](workflows.md)에서 파일 이름과 트리거를 찾아 원본 YAML을 확인한다. 자료의 기준일, 수집 시각, 목록 생성 시각은 다르다. 실제 날짜가 어느 파일에 있는지부터 찾는다.

| 화면 | 데이터와 주요 코드 | 변경 시 함께 확인할 점 |
| --- | --- | --- |
| 국내·해외·비상장 실적 | `index.html`, `us.html`, `unlisted.html` · `collect.py`, `collect_us.py`, `collect_unlisted.py`, `collect_audit.py` · 시장별 index.json과 회사별 JSON | 회사 코드 길이, 결산월, 환율, 누적과 단일 분기, 자료 없는 회사 |
| 주가 추이·등락 순위 | `price.html`, `moves.html` → `price.js` · `data/anchor.json`, `data/chart/` | 수정주가의 보정 여부, 양쪽 HTML의 JS 버전 |
| 연간 수익률·그때 샀다면 | `returns.html`, `buy.html` · `collect_prices.py`, `collect_anchor.py` · `returns.json`, `monthly_us.json`, `anchor.json` | 연중 기준일과 연말 구분, 배당 포함 여부, 환산 단위 |
| 주주 현황·포트폴리오 | `holders.html`과 `holders.js`, `guru.html` · `collect_holders.py`, `collect_13f.py` | 공시 기준일·접수번호·수정 신고 |
| 시가총액·시총 순위 | `mcap.html`, `rank.html` · `collect_mcap.py`, `collect_rank.py`, `collect_global_rank.py` | 시장별 단위와 대상 날짜, 월말·연말 구분 |
| 돈의 흐름·인포그래픽 | `flow.html`, `infographic.html`, `infographic-data.js`, `infographic-draw*.js` | 카드 ID, 선택값, 그리는 함수와 데이터 출처 |
| 비교·스크리닝 | `vs.html`, `screen.html` · 종목별 실적과 `data/screen.json` | 순위·필터 기준, 결측값과 0, 기간 일치 |
| 상태·카드 목록 | `health.js`, `status.html`, `catalog.html` · `check_health.py`, `make_updates.py`, `tools/build_catalog.js` | 화면별 갱신 표시와 원본 기준일 |

## 새 탭 생성기

[실적 템플릿](../tools/_templates/annual.html.in)은 국내 종목의 마지막 연간 매출액·영업이익·순이익 중 하나를 읽는다. 회사 코드, 연도, 숫자가 유효할 때만 저장할 수 있다. 빈값을 0으로 바꾸지 않는다. 아래 명령은 변경될 경로만 보여준다.

```sh
python3 -I tools/new_tab.py --id annual_demo --name "연간 매출" --short 매출 --code 005930 --field rev
```

실제 탭 이름으로 바꾸고 `--write`를 붙이면 HTML과 탭 설정, 공통 메뉴를 로컬에 생성한다. 기존 ID·파일과 겹치면 중단한다. 영업이익은 `op`, 순이익은 `ni`를 쓴다. 다른 종류의 카드에는 입력 경로, 단위, 도형, 제목, 검산 기준을 함께 바꾼다. 예제 탭은 운영에 올리지 않는다. 새 디자인은 실제 데이터로 4개 비율과 작은 화면을 점검한 뒤 사용자에게 시안을 보여 준다. 승인 후 AI 목록을 재생성하고 새 탭 및 공통 메뉴 변경과 함께 검토한다.

## 새 탭을 추가하는 순서

1. 기존 카드 유형이나 선택지만 늘어나는 경우 먼저 해당 카드 정의를 살핀다. 새 페이지가 필요하면 루트에 고유한 영문 소문자 ID로 HTML을 만든다. 기존 공개 주소를 유지한다. 같은 기능은 별도 JS·CSS로 공유한다.
2. `config/tabs.json`의 `tabs`에 가까운 항목을 복사한다. 배열 순서가 AI 목록 순서다. 기본 메뉴는 `menu.order`로 정렬한다. `short`는 좁은 화면용 이름, `icon`은 내부 SVG 도형이다. 검토한 정적 도형만 사용한다. 실적 하위 화면은 `parent`를 `index`로 지정하고 `subLabel`을 쓴다.
3. `catalog`에 용도·출처·검산 방법·지원 형식과 실제로 열리는 예시 주소를 적는다. `parameters`는 지원할 때만 쓴다. `kind`는 포트폴리오·인포그래픽·돈의 흐름의 특수한 선택지 추출에만 필요하다. 일반 탭은 생략한다. `updates`는 `data/updates.json`의 해당 분류가 있을 때만 연결한다.
4. 공통 메뉴 위치에 `<nav class="nav" aria-label="메뉴"></nav>`를 둔다. 실적 하위 화면에는 `<div class="subnav" aria-label="실적 구분"></div>`도 둔다. 문서 제목과 화면 제목은 각 HTML에서 관리한다. 캔버스와 저장 버튼은 `card-ratio.js`가 지원하는 ID 조합인지 확인한다.
5. 아래 명령으로 메뉴를 미리 보고 생성한다. 생성된 HTML을 함께 검토한다. 브라우저는 메뉴를 읽으려고 추가 API를 요청하지 않는다. 메뉴 CSS와 상태 스크립트의 버전은 `add_tab.py`에서 바꾸고 다시 생성한다.
6. 새 자료가 필요하면 수집기·원문 검증·저장 형식·결측 시 처리·일정과 `check_health.py`의 점검 기준을 같이 설계한다. 집계 JSON을 공유하는 작업은 최신 파일의 다른 영역을 보존해야 한다.
7. 실제 카드를 그려서 검산한 다음 목록을 재생성한다. 일반 탭은 화면 점검 대상에 자동으로 포함된다. 상태·목록·테스트 화면은 `utility`로 구분한다. 테스트용 버블은 화면 점검만 수행한다.

```sh
python3 -I add_tab.py --dry
python3 -I add_tab.py
python3 -I add_tab.py --check
python3 -I tools/check_project.py
```

## 화면과 데이터 점검

```sh
npm install --no-save --package-lock=false playwright@1.47.2
npx playwright install chromium
node tools/check_reliability.js
node tools/site_check.js
RATIO=169 node tools/site_check.js 'index?code=005930'
node tools/build_catalog.js --check
```

- 기본 프로젝트 검사는 파이썬과 자바스크립트 구문, 공통 리소스 경로·버전, 메뉴 생성 결과, 자동화 실행 파일, `tools/test_*.py`를 확인한다. 워크플로를 변경했다면 `python3 -I tools/check_project.py --write-map`으로 안내서를 갱신한다. 자동화 목록은 직접 실행한 경로 위주다. 변수로 고르는 스크립트와 간접 호출은 원본을 확인한다.
- 국내·미국·비상장 실적과 회귀 검사에서 동일한 [Chart.js 4.4.1](https://www.npmjs.com/package/chart.js/v/4.4.1)을 쓴다. 외부 CDN을 차단해도 세 탭의 차트와 저장 버튼이 동작해야 한다. 버전을 올릴 때는 공식 npm 패키지의 dist/chart.umd.js와 [MIT 허가문](../assets/vendor/chart.js-4.4.1/LICENSE.md)을 함께 교체하고 세 HTML과 tools/check_reliability.js의 버전을 맞춘다.
- 회귀 검사는 로컬 저장 파일로 누락·지연 응답과 이미지 복원을 확인한다. 날짜와 영문 경고는 실제 내용을 확인한다.
- 비율은 `45`, `11`, `75`, `169`를 확인한다. `SHOT`에 저장소 외부 폴더를 지정하면 보이는 미리보기 그림을 저장한다. PNG의 실제 해상도와 영상·CSV는 해당 저장 기능으로 별도 확인한다.
- 목록의 `--check`는 시각을 제외한 기존 JSON과 재생성 결과만 비교한다. 수집 자료가 달라지면 정상적으로 차이가 생긴다. 검토 후 `node tools/build_catalog.js`로 목록을 갱신한다. 목록 작업은 실행 중 화면 코드나 기존 목록이 바뀌면 보류한다.
- [과거 변환 도구](../tools/legacy/README.md)는 운영 도구와 구분했다. 비상장 화면을 국내 실적 파일로 덮어쓰지 않는다.

## 실적 계산과 그래프

- [실적 계산](../assets/scripts/earnings-series.js)은 카드·표가 쓸 연간·분기·배당 데이터를 만든다. 해외는 화면의 환산 함수를 주입하고 주당배당금은 달러 그대로 둔다. 국내 금융사의 매출 예외, 해외 결산과 공시 지연, 비상장의 누적 제외를 각각 유지한다.
- [그래프](../assets/scripts/earnings-charts.js)는 축과 눈금, 막대와 선, 글자 배치, 비상장 글자 대비를 처리한다. 각 HTML은 글꼴·색상 설정과 금액 표기, 시장별 조작을 담당한다. 공통 파일을 고치면 세 HTML에서 같은 버전을 사용한다.
- `node tools/check_earnings.js`로 결측·0·적자·분할·누적과 축을 확인하고 실제 종목으로 저장본을 비교한다. 배경 무늬에 난수가 있어 이미지 바이트를 비교할 때는 시험 환경에서만 난수를 고정한다.

## 자동 수집 결과 게시

1. [실행 경로](workflows.md)에서 작업을 찾는다. 수집기가 생성한 결과만 골라 커밋한다. [허용 경로](../config/collectors.json)에 워크플로 파일명에서 확장자를 뺀 ID와 출력 파일·디렉터리를 등록한다.
2. 수집 단계가 성공하고 전용 로컬 커밋이 한 개 있을 때만 해당 ID로 [게시 도구](../tools/publish_data.py)를 호출한다. 이 도구는 원격 main에 쓰므로 개인용 점검에 실행하지 않는다. 카드 목록은 별도 `tools/publish_catalog.sh`가 맡는다. 검토용 브랜치는 이 절차에 포함하지 않는다.
3. 원격 main의 새 변경을 비교한다. 다른 파일은 최신 사본에 합친다. 동일 결과는 재게시하지 않는다. 기준점은 시장별, 손익 흐름 목록과 보류 목록은 종목별로 이전 값과 양쪽 변경을 대조한다. 지역별 누적 매출은 `tools/sync_flow_index.py`가 검증된 종목에서 갱신한다. 게시 단계에서 SEC를 다시 호출하지 않는다.
4. 같은 값의 충돌, 수집 코드 변경, 경로 이탈, 비정상 삭제, 깨진 JSON이나 PNG 형식, 주가 최종일 후퇴 등은 게시를 중단한다. 실적과 주요 목록의 종목 수가 10% 넘게 줄면 검토를 위해 보류한다. 미국 실적 정리 시 파일 하나의 삭제만 해당 목록도 바뀌고 참조가 사라졌을 때 허용한다. 보류를 곧바로 수치 오류로 해석하지 않는다.
   - [게시 도구](../tools/publish_data.py)의 `CHECKS_ONLY`는 독립 점검 도구 두 파일, `INDEPENDENT`는 작업별로 대조한 경로만 담는다. `*_probe.py` 전체나 모든 테스트에 적용하지 않는다. 예를 들어 `market_refresh.py`는 국내 실적과 독립이지만 미국 일봉의 예약 종목 판단에 필요하다. `INPUTS`는 작업 중 실적 정정표나 기업행위 등 기준 파일이 바뀌면 이전 계산 결과를 보류한다. 담당 워크플로와 공통 코드, 미확인 Python 변경, 동일 데이터 경합 검사는 유지한다.
   - [미국 일봉 동기화](../tools/refresh_chart_base.py)는 같은 코드 판정에 더해 종목 목록·시가총액·차트·월봉 기준도 확인한다. 일지와 탭 화면·로고 등 명시된 경로만 별도로 허용한다. [임시 Git 동시 게시 시험](../tools/test_publish_data.py)은 워크플로와 정적 의존성, 실제 경합을 검사한다. 동적 호출이나 새 설정 파일을 추가할 때도 입력과 예외를 직접 검토한다.
   - [현금 수집](../collect_cash.py)은 OpenDART 상태 013에서만 다음 구분이나 기간으로 넘어간다. 호출 실패·소진, 과거 기간 반환, 같은 기간의 연결→별도 전환은 기존 값과 확인일을 보존한다. `python3 -I tools/test_cash_recovery.py`로 외부 호출 없이 시험할 수 있다.
5. 검사한 커밋만 일반 푸시한다. 다른 작업이 먼저 올라가면 원래 수집 결과를 기준으로 다시 검토하며 최대 5회 시도한다. 최종 실패 시 Actions에 실패가 표시된다. 로그에서 경로를 찾고 최신 main과 원자료를 검토한 다음 새 실행을 시작한다. 이전 실행의 결과를 임의로 덮어쓰지 않는다.
6. 워크플로 설정만 바꿀 때 13F·경제지표·시장 이벤트·손익 흐름·운용사 로고는 다시 수집하지 않는다. 기존 수집 코드 변경 트리거와 예약·수동 실행은 유지한다.

### 여러 작업이 겹칠 때

1. 작업마다 별도 브랜치와 작업 폴더를 두고 기준 SHA와 변경 대상 경로를 남긴다. 다른 작업자의 미커밋 변경은 건드리지 않는다. 자동 생성 자료는 수집기가 게시한다.
2. 리베이스와 푸시 전에 저장소에서 `python3 -I tools/check_parallel.py`를 실행한다. [이 도구](../tools/check_parallel.py)는 원격 main을 가져와 공통 조상 이후 양쪽 경로를 비교한다. 로컬 커밋·스테이징·미커밋·무시되지 않은 새 파일과 파일/디렉터리 충돌을 포함한다. 원격에 쓰거나 작업 파일을 합치지 않는다.
3. 종료 2는 미해결 병합 또는 경로 경합이다. 원격·내 변경을 각각 기준과 비교하고 양쪽 의도를 보존해 통합한다. 종료 1은 원격 조회 오류를 해결하거나, 경합이 없고 main만 앞선 경우 작업을 보존해 최신 main 위에 통합한다. 어느 쪽이든 재검사한다.
4. 종료 0도 다른 컴퓨터의 미게시 작업이나 다른 파일 간 의미상 충돌까지 판정하지 못한다. 최신 기준에서 관련 검사와 경로 대조를 마치고 일반 푸시한다. 그 사이 main이 바뀌어 거절되면 같은 절차를 반복한다. GitHub API에서도 이전 SHA를 조건으로 사용하고 강제 갱신하지 않는다.

- 병합 전에는 각 PR의 [작업 일지](worklog/)를 읽는다. 동시에 열린 PR은 서로 다른 이름의 파일로 남긴다. 폴더 목록은 병합 결과를 바로 보여 준다. 기존 일지와 다른 작업의 항목은 보존한다.
- 수익률과 월봉은 기준 커밋, 작업 결과, 최신 main의 세 버전을 종목별로 대조한다. 두 파일에 걸쳐 같은 종목의 변경이 다르면 자동 병합하지 않는다. 양쪽 원본과 기준일을 확인한다.
- 수집 후 동기화가 실행되는 동안 원천이 바뀌면 최신 main 사본에서 다시 검증한다. 기존 공시 조회 시각은 `filings_checked`, 종목별 일봉·수익률 기준일은 `market_dates`에서 확인한다. `returns_only`와 `chart_only`는 비교할 반대편 자료가 없는 범위다. 두 날짜의 차이만으로 수치 오류를 판정하지 않는다.
- 외부 색인의 `checks.behind_counterpart`는 반대편보다 기준일이 늦게 갱신되는 종목 수다. `success: null`은 전체 성공을 확정할 수 없다는 의미다. GitHub 실행 성공, 변경 없음, main 게시, Pages 전파를 구분한다. 전파 대기 중에는 같은 변경을 재게시하지 않는다.

### 읽기 전용 검증

```sh
python3 -I tools/check_project.py
python3 -I tools/validate_data.py
node tools/check_earnings.js
```

전체 JSON 검사는 구문과 중복 키·비유한 값을 확인하고, 지원하는 자료 유형의 종목·기간·목록 참조를 검사한다. 목록에서 빠진 빈 과거 차트는 따로 보고한다. 새 차트가 비어 있으면 게시할 수 없다. 개별 수치의 진위는 공시·거래소·독립 가격 자료로 다시 검산한다. 브라우저 자동 검사에 포함되지 않는 실제 iPad Safari 저장, 배경 제거 모델, 영상 인코딩은 별도 점검 대상이다.
