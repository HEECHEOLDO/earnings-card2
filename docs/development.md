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
STUB_CHART=0 node tools/site_check.js
STUB_CHART=0 RATIO=169 node tools/site_check.js 'index?code=005930'
node tools/build_catalog.js --check
```

- 기본 프로젝트 검사는 파이썬과 자바스크립트 구문, 공통 리소스 경로·버전, 메뉴 생성 결과, 자동화 실행 파일, `tools/test_*.py`를 확인한다. 워크플로를 변경했다면 `python3 -I tools/check_project.py --write-map`으로 안내서를 갱신한다. 자동화 목록은 직접 실행한 경로 위주다. 변수로 고르는 스크립트와 간접 호출은 원본을 확인한다.
- 회귀 검사는 로컬 저장 파일을 읽고 차트 라이브러리 응답을 대체한다. 누락·지연 응답과 이미지 복원을 다룬다. 실제 그래프는 `STUB_CHART=0`을 사용한다. 문제가 있거나 외부 라이브러리가 없어 확인하지 못하면 화면 검사는 실패한다. 날짜와 영문 경고는 실제 내용을 확인한다.
- 비율은 `45`, `11`, `75`, `169`를 확인한다. `SHOT`에 저장소 외부 폴더를 지정하면 보이는 미리보기 그림을 저장한다. PNG의 실제 해상도와 영상·CSV는 해당 저장 기능으로 별도 확인한다.
- 목록의 `--check`는 시각을 제외한 기존 JSON과 재생성 결과만 비교한다. 수집 자료가 달라지면 정상적으로 차이가 생긴다. 검토 후 `node tools/build_catalog.js`로 목록을 갱신한다. 목록 작업은 실행 중 화면 코드나 기존 목록이 바뀌면 보류한다.
- [과거 변환 도구](../tools/legacy/README.md)는 운영 도구와 구분했다. 비상장 화면을 국내 실적 파일로 덮어쓰지 않는다.

## 변경 범위와 남은 위험

- 기존 50개 자동화 중 36개가 예약 실행된다. 구조 검사 한 개를 추가했으며 수집 주기는 유지했다. 기존 29개 파일에서 충돌 시 한쪽 내용을 우선하는 `-X theirs`가 확인됐다. 카드 목록 한 곳을 먼저 분리했다. 남은 작업은 종목 파일 단독 작성, 여러 수집기의 공유 JSON, 단순 산출물로 나누어 각각 병합 규칙을 시험한다. 같은 파일의 키 단위 병합은 `tools/merge_anchor.py`처럼 담당 영역이 명확한 경우에만 적용한다.
- 세 실적 화면은 로딩·주요 지표·스타일·이미지 편집을 공유한다. 그래프와 일부 화면 상태는 시장별 코드가 남아 있다. 다음 분리 후보는 기간 선택과 그래프 축·라벨 배치다. 동일 종목의 연간·분기·배당 결과를 먼저 저장하고 비교한다.
- 표본 점검과 모든 종목의 검증은 범위가 다르다. 실제 iPad Safari의 파일 저장, 외부 배경 제거 모델과 영상 인코딩은 해당 환경에서 확인한다.
