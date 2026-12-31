# 돈굴돈굴 작업 일지

먼저 [공통 작업 규칙](AGENTS.md)을 읽고 최근 기록과 관련 작업의 남은 일을 확인한다. 새 항목은 아래 기록 맨 위에 추가한다. 병합 전 작업은 열린 PR과 해당 브랜치에서 확인한다.

### 2026-12-30 · Codex · 정기 응답으로 장기 공시 이력 보존

- 기업 분석의 연도·분기 추이에 필요한 이력을 data/metadata/history 하위에 누적한다. 기존 DART 비교열과 SEC 단일 CIK의 원본 10-K·10-Q 자료를 사용하며 기존 카드와 10개 기간 출력은 유지한다. 보조 자료는 프로세스별 8 MiB까지, 다음에 같은 요청이 있을 때 이미 게시한 건을 건너뛴다. 사업·발행주식·자기주식은 기존 data_api 색인에서 변경된 공시만 보존한다. 워크플로·금융 API 호출 예산·키 변경 없음.
- [OpenDART](https://opendart.fss.or.kr/disclosureinfo/fnltt/dwld/main.do) 공개 목록은 확인했지만 표본 4건은 정상 ZIP이 아니므로 자동 다운로드하지 않는다. 12월 30일 DART 요청 시도 25,969건, 공식 키별 잔여 미확인. 별도 개별 호출 없음. [SEC 공식 설명](https://www.sec.gov/search-filings/edgar-application-programming-interfaces)과 기간 정의는 docs/DATA_API.md 참고.
- 삼성전자 저장값으로 구성한 동일 응답 전후 기존 필드 동일·전년 동기 별도 확인. 격리된 원천 시험 18개 및 장기 이력 시험 3개, 프로젝트 54개 워크플로, JSON 18,523개, 실적 계산 통과. 사업·주식 오프라인 리허설 6,125건, 83건은 기간·필드 조건 등으로 제외, 재실행 동일. index·us·unlisted·flow·holders 문제 0, index·us 4비율 문제 0. 기존 빈 차트 103160 유지. 비상장 후보 목록과 환율 자동 변경은 그대로 합쳤다.
- 수동 실행하지 않음. 첫 정기 응답 및 게시 전까지 신규 수치·기간 보유를 보장하지 않는다. 단일 연결 대상이 불명확한 기업이나 정기 응답에 없는 과거 기간은 비워 둔다. 복구는 git revert ca1783b4e. 기게시된 원본·이력 파일은 지우지 않는다.

### 2026-12-30 · Codex · 지역별 매출과 수주잔고 근거

- 기존 돈의 흐름 입력을 그대로 두고 이미 받은 원화 XBRL과 매출·수주상황 원문에서 별도 필드만 추출한다. 별도 네트워크 요청, 수동 수집, 과거 자료 덮어쓰기, 워크플로 변경은 없다. 이전 동시 게시 보호 로직도 유지했다. 세 회사 합계와 원문 링크는 config/reviewed_orders.json, 단위와 적용 조건은 docs/DATA_API.md에 있다.
- 2026년 3분기 [HD한국조선해양](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261116000939)·[HD현대중공업](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261116001044)·[삼성중공업](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261116001822)에서 사업별 합계 및 기납품액 차감 검산. [현대로템](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261116001138)은 해당 표 전체 합계가 없어 제외했다. 같은 공개 표를 전후 파서에 넣어 기존 필드 및 요청 수 일치, 검산 가능 3건만 새로 인식함을 확인했다.
- 수주·지역 단위시험, 프로젝트, 실적 계산, JSON 18,522개 검사 통과. 지역 축은 조건별 모의시험이며 실제 정기 수집 응답과 게시 결과는 미확인이다. 모든 보고서에 별도 원문 요청을 보내지 않으므로 원문 재사용 기회가 없거나 표 구조가 다르면 수집되지 않는다.
- 복구는 `git revert 2584fe0ce`. 기존 수집물은 건드리지 않는다.

### 2026-12-30 · Codex · 공시 추가 원천 항목

- 기업 분석에 쓸 자산·계약, 포괄손익 및 현금 수취·지출 항목이 부족했다. 기존 fnlttSinglAcntAll 응답을 재사용해 원천 필드 25개를 선택적으로 기록한다. 411a24d11의 분리 구조를 유지했다. 기존 자료, 워크플로, 호출 횟수, 수집 예산, 카드 화면은 그대로다. 추가 호출 가능량이 확인되지 않아 백필하지 않는다.
- IFRS 공식 2024-03-27 분류표에서 25개 태그의 금액형 및 기간 일치 확인. 표준 태그, 표시 통화, 기간, 문서가 맞을 때만 허용하고 중복 값이 충돌하면 해당 항목을 제외한다. 계약부채로 수주잔고를 추정하지 않는다. docs/DATA_API.md에 키와 의미를 기록했다.
- 같은 격리 시험에서 적용 전 새 항목 2개 시험 실패, 적용 후 18개 시험 통과. 프로젝트·실적 계산·18,522개 JSON 검사 통과. 기존 미사용 차트 103160 유지. 수동 수집·운영 API 호출 없음. 기존 자료를 재생성하지 않았다. 실제 새 항목의 기업별 수록 여부와 자동 게시는 다음 성공 응답 이후 확인 가능하다.
- 복구 시 `git revert 6c6976061`. 이미 산출된 확장 항목이 있다면 진행 중인 수집물의 입력 검증 호환성을 유지하고 이전 데이터를 삭제하지 않는다.

### 2026-12-30 · Codex · 돈굴돈굴 공통 로고

- 카드 제작 화면과 기업 분석 사이트의 브랜드를 맞추기 위해 상단 제목 앞에 배경이 투명한 PNG를 배치했다. 요청에 맞춰 첫 적용안보다 표시 폭을 15% 줄였다. 메뉴 생성기와 공통 스타일, 생성된 16개 화면, 카드 목록의 아이콘에 적용했다. 저장 카드의 그림·서명, 원천 자료, 수집기는 그대로 유지했다.
- 최신 인포그래픽 5종(3801bc208)의 스크립트 버전을 유지해 병합했다. 변경 전과 병합 후 흐름·인포그래픽 검사 문제 0. 공통 메뉴 재생성 차이 0, 프로젝트 검사와 JSON 18,522개 검사 통과(기존 미사용 빈 차트 103160). 16탭 검사 문제 0, 기존 guru 영문 티커 주의 1. 실적·흐름·인포그래픽 4비율 및 chicken 4비율 겹침 검사 문제 0.
- 상단 17개 화면 320·390·768·1440px에서 제목 넘침 및 이미지 디코딩 확인. 검색·최근·즐겨찾기·추천·키보드 시나리오는 랜덤 추천 028 대기 시간 초과가 두 번 있어 재실행했고 최신 통합본에서 통과했다. 로컬 Chromium으로 검사했으며 외부 글꼴은 차단했다. 실제 iPhone과 모든 저장 카드 조합은 미검사다.
- 복구 시 `git revert 747a96ac6`으로 이 작업만 되돌린다.

### 2026-12-30 · Codex · 전 탭 검색과 인포그래픽 탐색 개선

- 기업·브랜드와 관련 카드를 찾으려면 탭을 옮겨 다녀야 했다. 카드 탭 15개와 상태 화면에 통합 검색을 넣었다. 초성·별칭·종목코드 검색, 최근 사용과 지우기, 분류, 키보드 이동을 지원한다. 목록은 열 때만 읽으며 탭별 기존 입력창을 유지한다. 공통 메뉴 생성기, 검색 스크립트, 카드 목록과 생성기, 회귀 검사도 갱신했다.
- 인포그래픽 028번, 폭 390px, 4:5 기준 [전](https://raw.githubusercontent.com/HEECHEOLDO/earnings-card2/preview-save-1230/before.png) · [후](https://raw.githubusercontent.com/HEECHEOLDO/earnings-card2/preview-save-1230/after.png) · [검색](https://raw.githubusercontent.com/HEECHEOLDO/earnings-card2/preview-save-1230/search.png). 기존 선택기에 여섯 장씩 보는 모아보기, 주제·신규·최근·즐겨찾기 필터, 랜덤 추천을 더했다. 기존 번호를 보존하고 184~399번을 추가했다. 기업 재무 선택지 399개와 기타 유형 165개를 찾을 수 있다. 기존 수집 자료를 열 때 계산하며 수집기·원자료·워크플로 변경은 없다.
- 시안 대비 202장 계산값 일치. KOSPI200의 독립 일봉 부족, 2026-05-22 SOX 저장값 12876.91과 [Nasdaq](https://api.nasdaq.com/api/quote/SOX/historical?assetclass=index&fromdate=2026-05-22&todate=2026-05-23)·[Yahoo](https://finance.yahoo.com/quote/%5ESOX/history/) 12202.54 차이, 02-18 RUT와 [Yahoo](https://finance.yahoo.com/quote/%5ERUT/history/) 차이로 관련 14장을 제외했다. 대신 월말 종가 기준 전월 대비 등락률로 비교한 14장으로 구성했다. 2026년 1~11월 11개 지수 월별 표시 수익률과 14쌍의 월별 우위가 저장 일봉 및 Yahoo 대조에서 일치했다. 지수 원본과 수집 경로 후속 점검이 남았다.
- 통과 · check_project.py(249개 시험), validate_data.py(JSON 18,522개, 기존 미사용 빈 차트 103160), check_earnings.js, check_finance_cards.js(399장), site_check.js 15탭 문제 0(기존 guru 티커 영어 주의 1), line_sweep.js 216장 × 4비율 문제 0, 대표 PNG 7장 육안 확인, git diff --check. check_site_search.js 16화면과 기존 입력창 6곳, 한글 조합·Esc·기록·저장·단축키 이동 통과. 첫 모아보기 선택 대기 시간 초과 후 해당 구간과 전체 재실행 통과. 모아보기 폭 320·390·820·1440px 가로 넘침 없음.
- 한계 · 로컬 Chromium 모의 화면으로 검사했다. 실물 iOS 기기와 모든 조합의 개별 PNG는 확인하지 못했다. 기존 자료 재사용 범위여서 전체 공시 원문 재대조와 수동 수집 실행은 하지 않았다. 복구는 git revert 2c5422320 후 카드 목록과 화면 재검사.

### 2026-12-29 · Codex · [동시 게시 충돌과 종목별 지연 점검](docs/worklog/20261229-market-freshness.md)

- `fix/market-freshness-1229` · 수익률과 월봉을 종목별로 대조하고 상태표와 색인을 최신 원천에서 다시 만든다. PR #5·#6과 모의 병합 및 검사 243개 통과. 정기 실행과 Pages는 병합 후 확인한다. 구현 복구는 `git revert 21c27d9f0`. 상세 검증과 미확인 범위는 위 기록을 참고한다.

## 작성 양식

[병렬 작업 일지 모음](docs/worklog/)에서 병합된 PR별 기록을 함께 확인한다. 같은 줄의 충돌을 피하려면 동시에 진행하는 PR마다 이 폴더에 고유한 파일을 두고 아래 양식을 따른다. 병합하면 목록에 자동으로 포함된다.

- 제목에 작업명과 작업자, 본문에 브랜치 또는 PR을 적는다.
- 목적과 변경 파일, 수정 전후 차이를 요약한다.
- 검증 방법과 결과, 미실행 항목과 이유를 구분한다.
- 미완료 사항과 다음 단계, 문제가 생겼을 때 되돌릴 범위를 적는다.

## 기록

### 2026-12-31 · Claude · 비상장 로고 70개·검색 드롭다운·상태 점검 보정

- 사용자 요청(아침): 로고 없는 회사 로고 다 찾기, 돈의 흐름 반영 확인, 상태 줄 개선, 검색 드롭다운의 긴 설명이 회사 이름을 깨뜨림, 우지커피 추가.
- 로고: 비상장 575곳 중 로고 없음 108 → 38. ① find_unlisted_logos.py LIST에 90곳 위키 문서·홈페이지 주소 추가 후 logos_unlisted 실행 → 62개 중 눈으로 보고 23개 틀려서 삭제(니콘에 미쓰비시, 미래엔에 교육부, 젤리피쉬에 CJ 등)·NO_AUTO에 넣음(1e51f19341). 밀레·빌리프랩은 바로잡음. ② 시험 실행으로 홈페이지 로고 그림·위키 공용·영어 위키·앱스토어 공식 앱 아이콘(판매자 이름 확인)을 받아 직접 원형으로 만듦 31개(f412f34945, 54e998df15, a21525359f). 흰 글자 로고(JM솔루션·템퍼·정샘물)는 어두운 원, 켈로그는 브랜드 빨강 원.
- 남은 38곳: 갤럭시코퍼레이션·쿠쿠전자·위메프·지코바·피자나라(리치빔)·파라타항공·프레시지·휘닉스평창·한성자동차·코오롱모터스 등. 홈페이지가 막히거나(403) 로고가 그림 파일이 아니라서 못 받음. 틀린 그림이 잡힌 곳은 NO_AUTO라 자동으로 다시 받지 않음 — 직접 넣을 땐 logo_in_unlisted/{코드}.png.
- 돈의 흐름: 새 108곳 중 96곳 반영(밤사이 정기 수집). 안 나온 12곳은 설계대로 — 최근 감사보고서가 2024년 이전(520일 넘음) 10곳, 순이익이 두 출처에서 달라 보류 2곳(오뚜기라면 365.0 vs 237.8억, 하이트진로음료 79.1 vs 59.7억), 현대케피코는 흐름 파일 없음.
- 검색 드롭다운(21f6b3f0c1): flow·infographic의 .co-sug·#suggest, earnings.css #suggest — 설명 칸은 한 줄 말줄임(flex 1 1 0, ellipsis), 이름 칸은 줄이지 않음. 390px에서 흐름·비상장 검색 그림 확인.
- 상태 점검(b8d70efbcf): market_refresh.krx_wait를 session_review에도 적용 — 수익률·일봉이 함께 확정 종가 직전 거래일에 멈춘 33곳이 '거래 여부 확인 필요'로 나오던 것. collect_unlisted '예약 실행 빠짐'은 밤에 나눠 돌린 수동 실행이 같은 동시 실행 묶음을 차지해서 생김 → 수동으로 한 번 더 돌려 정상(52864468643). 미국 일봉 708곳 늦음은 12-30 22:10·23:40 UTC 예약 실행이 GitHub에서 빠진 것(다른 실행이 수동으로 다시 돌림).
- 우지커피: 운영사 우지컴퍼니가 DART에 없음(외부감사 대상 아님) → 추가 불가.
- 검증: test_market_refresh 통과, check_project 통과, 새 로고는 모두 그림으로 확인.
- 복구: 로고는 해당 커밋 revert. 드롭다운 `git revert 21f6b3f0c1`, 상태 점검 `git revert b8d70efbcf`.

### 2026-12-31 · Claude · 익숙한 비상장사 108곳 대량 추가

- 사용자 요청("사람들이 알만하고 익숙한 비상장 기업 몇백개 더", 자러 가며 "준비 다되면 알아서 반영"). 후보 약 700개 이름 → 기존 목록 대조 → 상장사·뜻 없는 이름 제외 → DART `--find`로 회사코드 확인 → 127곳을 audit_list에 추가(067b0008b6, 7d0c93844a).
- 수집: 110곳 한 번에 돌렸다가 작업 시간 60분을 넘겨 게시 전에 끊김(52772620047). 23곳씩 나눠 차례로 실행 — 같은 동시 실행 묶음이라 한꺼번에 넣으면 대기 중인 실행이 취소된다. 한 묶음은 '동시 변경으로 게시 보류'로 실패해 다시 돌림. 최종 108곳 게시(data/unlisted 575곳).
- 제외 19곳: 감사보고서 없음(동원홈푸드·파고다·아메바컬쳐·백미당아이앤씨), 자료가 2022년 이전에 끊김(레스모아·더페이스샵·입생로랑·발렌시아가·보테가베네타·렌즈미·놀이의발견·대명소노·켄싱턴월드·씨네큐·눔코리아·커피베이·가장맛있는족발·만석닭강정), 옛 회사코드(위메프 이전). e511f13321 등.
- 표기 수정: 삼양라운드스퀘어 '불닭' → '삼양식품 최대주주 회사'(삼양식품은 상장사, 지분법으로 연결 안 됨 — 2025 매출 3,367억).
- 로고: logos_unlisted(only=108곳)가 11개를 찾음. 눈으로 확인해 밀레코리아(CC 표시 그림)·빌리프랩(엔하이픈 로고) 2개 삭제(cc1dc12aef). 남은 9개: ABC마트·스킨푸드·애터미·에어로케이·로얄캐닌·언더아머·레노버·레고랜드·파나소닉. logos_unlisted는 예약 실행이 없지만, 전체 실행 때 두 곳이 다시 받아지는지 확인할 것.
- 확인: 한성자동차 2년 연속 적자(뉴스스페이스)·레고랜드 적자 지속(아시아경제)과 저장값 방향 일치. 대부분 회사는 DART 한 곳 기준이며 수집기 '확인 필요' 표시가 있는 회사 30여 곳은 원문 대조를 하지 않았다.
- 검증: validate_data 문제 0(JSON 18,631개), check_project·check_earnings 통과, site_check 비상장·돈의흐름 문제 0. 비상장 카드 화면은 로고가 없는 회사에서 로고 파일 404가 나는데, 기존(반도호이스트크레인 등)과 같은 동작이다.
- 복구: audit_list의 '2026-12 추가 (9)', '(10)' 줄 삭제 + 해당 data/unlisted 파일 삭제 후 `collect_unlisted.py --index`.

### 2026-12-30 · Claude · 비상장 에임메드 추가 (건강관리)

- 사용자 요청: 건강검진·검사 분야 비상장사. KMI한국의학연구소·하나로의료재단·한국건강관리협회는 DART에 없음(재단·협회). 서울의과학연구소(01798704)·씨젠의료재단(02059143)·에임메드(00982281)를 audit_list에 넣고 수집 → 앞 두 곳은 '감사보고서 없음'이라 줄 삭제, 에임메드만 게시(f066519ad6 + 7470e70b3d, 2016–2025 별도).
- 교차 확인: 2025 매출 281.7억 = 캐치 282억 ✓. 로고는 logos_unlisted가 못 찾아 비워 둠.
- 검증: validate_data·site_check(비상장) 문제 0.
- 복구: audit_list의 에임메드 줄 삭제 + data/unlisted/00982281.json 삭제.

### 2026-12-30 · Claude · 인포그래픽 새 카드 5종 (영업이익률 묶음·저가 커피)

- main · 3801bc208f. 사용자가 시안 5장(4:5) 보고 "그래 해라".
- `infographic-data.js`: 공통 함수 `MARGINS(L, h1, note)` — 회사 묶음의 최근 연도 영업이익률 막대(적자는 분홍, 상장사는 data/{코드}.json·logo/kr, 비상장은 data/unlisted·logo/unlisted, 4번째 0이면 로고 안 받음, 최근 연도보다 오래된 회사는 출처 줄에 표시). 카드 `coffee`(10곳), `pizza`(5곳), `media`(7곳, 한국경제는 '24년), `games`(상장 9곳 연결+스마일게이트), `cheapcoffee`(메가·컴포즈·매머드·텐퍼센트 매출 선). EMOJI 추가, ?v=1230d.
- 숫자 확인: 컴포즈커피 2025 매출 3,004억·영업이익률 13%(전년 매출 897억) — 뉴스스페이스 "매출 3000억 컴포즈커피, 영업이익률 48%→13%"와 일치.
- 검증: 5장 × 4비율 그림 확인, site_check 문제 0(피자 로고 없는 두 곳 404 제거), check_project 통과.
- 남은 일: 피자나라치킨공주·고피자 로고 없음. 저가 커피는 회사마다 자료 시작 연도가 다름(컴포즈·텐퍼센트 '22, 매머드 '23).
- 복구: `git revert 3801bc208f`.

### 2026-12-30 · Claude · 인포그래픽 새 카드 3종 (비상장 감사보고서 묶음)

- main · 94aa1b37e3. 사용자가 시안(4:5·1:1) 보고 "3개 넣어라".
- `infographic-data.js` CARDS에 추가(EMOJI도): `chicken` 치킨 본사 영업이익률(bhc·BBQ·교촌·굽네·처갓집·60계·멕시카나·네네, 교촌은 상장사 연결), `hybelabels` 하이브 레이블 5곳 매출 합 대비 비중('22~'25, stackcols), `labelrace` 소속사 6곳 연간 매출 선('19~'25, 눈금을 해마다 1월 1일 자리로 직접 지정). 모두 data/unlisted·data/339770.json을 읽어 자동 갱신. 버전 ?v=1230c(flow·infographic).
- 기준 표시: 출처 줄에 연결·별도 섞임(교촌, 스타쉽·갤럭시 연결, 갤럭시는 '24년부터 연결)과 빌리프랩 등 자료 없음을 적음. bars의 회색 설명 줄(sub)은 사이트 전체에서 꺼져 있어 그대로 둠.
- 함께: audit_list.txt에 01614545 더블랙레이블이 두 번 있어 나중 줄 삭제.
- 검증: 3장 × 4비율 그림 확인(1:1은 원래 바닥 줄 없음), site_check 3장 문제 0(주의는 DART), check_project·check_earnings 통과.
- 복구: `git revert 94aa1b37e3`.

### 2026-12-30 · Claude · 주가 탭 상태 경고 점검 · 코스트코 일봉 멈춤 해결

- main · 6b4b4f6a06. 사용자가 주가 탭 상태 줄(국내 일봉 늦음 31·비교 기준일 누락 10·거래 확인 1·미국 COST 늦음)을 보내며 "체크하고 개선해".
- 원인 확인:
  - 국내 '일봉 늦음' 31곳 중 29곳은 과거 기업행위 때문에 거래소 정규장 종가로만 잇는 종목(`collect_anchor.write_chart` → `extend_confirmed_days`). 12-29 확정 종가가 아직 네이버 임시값이라 12-28에서 멈춘 것 — 정상 대기. 네이버 일봉 대조로 이 중 5곳(009310·079970·183490·312610·210120)은 거래정지, 나머지는 12-29 거래 있음.
  - 남은 진짜 경고: 범양건영 002410은 12-28부터 정리매매(뉴시스, 1월 8일 상장폐지 예정)로 하루 −95%라 ±30% 검사에 걸려 12-24에 멈춤. 210120은 거래정지. 080420 모다이노칩은 12-18 뒤 시세 없음(원인 미확인).
  - '비교 기준일 누락' 10곳은 수년 전 거래가 끝난 종목(빈 차트, 수익률 기준일 2009~2023).
  - COST: 12-22부터 나스닥 API가 깃허브 실행기에 응답하지 않는데, COST는 나스닥 전용(NASDAQ_ONLY)이라 12-21에서 멈춰 있었다.
- 수정:
  - `collect_chart_us.extend_known`(COST만, `EXTEND_ONLY`): 나스닥 실패 시 야후→CNBC 일별에서 기존 마지막 5거래일 중 3일 이상이 0.2% 안에서 같을 때만 그 뒤 거래일을 잇는다. 특별배당($30)으로 과거값이 바뀌면 겹치는 날이 안 맞아 잇지 않는다.
  - `market_refresh.audit`: `krx_wait`(확정 종가 직전 거래일에서 멈춘 기업행위 보류 종목)와 `ended`(빈 차트·수익률 180일 넘음)를 경고에서 분리. `classify`는 그대로.
- 검증: COST 12-22~12-29 종가 5일을 CNBC로 이음, financialcontent 과거 시세와 8일 모두 일치(12-29 1,056.83). 시험 추가(test_stock_sessions 6개·test_market_refresh 11개) 통과, check_project 통과. collect_chart_us(COST) 수동 실행 후 게시 c6187437b8, 상태 점검 재실행 bfd0be0ad5 → 주가 경고가 국내 일봉 2곳(002410·210120)+거래 확인 1곳(080420), 미국 0으로 줄었다.
- 남은 일: 범양건영 정리매매 시세 처리(상장폐지 후 config/delisted_kr.json 기록 여부), 080420 원인 확인, 스팩 3곳 수익률이 일봉보다 하루 늦음(0197V0·0209J0·468760). 나스닥 API 차단이 계속되면 SPCX도 같은 문제가 생길 수 있다(상장일 검사 때문에 이번엔 제외).
- 복구: `git revert 6b4b4f6a06`.

### 2026-12-30 · Claude · 익숙한 비상장사 12곳 추가 · KRSA 로고 목록 수정

- 사용자 요청("비상장 기업 중에 추가할만한거 추가해"). 기존 목록에 없는 이름을 대조한 뒤 DART 회사코드를 `find`로 확인하고 audit_list에 추가(347730e314). 스캐터랩(02019075)은 새 회사코드에 감사보고서가 없어 줄을 뺐다. 삼진식품·피스피스스튜디오는 이제 상장사라 제외. 호식이두마리치킨·반올림피자·서울우유·바나프레소·포토이즘·하루필름은 DART에서 못 찾음, 테라로사(학산)는 같은 이름 회사가 많아 보류.
- 수집 성공 12곳: 멕시카나(2016–25), 리치빔·피자나라치킨공주(2016–25), 고피자(2021–25), 더리터(2021–25), 프레시지(2018–25, 확인 필요 1), 오늘식탁·오늘회(2021–23, 2023 매출 0.3억), 쿠캣(2020–24), 엘케이벤쳐스·인생네컷(2022–25), 더블랙레이블(2021–25), 피네이션(2018–25), 갤럭시코퍼레이션(2020–25, 확인 필요 1), KOZ(2022–25).
- 교차 확인: 갤럭시 2025 매출 2,989억 = 유니콘팩토리 2,988억 ✓, 리치빔 2025 매출 875.2억·영업이익 191.3억 = 캐치 875억·191억 ✓. 프레시지 2023 영업손실 −999억은 다른 출처를 못 찾음(확인 필요).
- 로고: logos_unlisted가 피네이션을 찾음. 멕시카나·쿠캣·더블랙레이블은 공식 홈페이지, KOZ는 위키데이터에서 받아 원형 제작(4180f2edad). 나머지(고피자·더리터·피자나라·인생네컷·갤럭시·프레시지·오늘회·반도호이스트)는 출처를 못 찾아 비워 둠.
- 고침: 앞서 KRSA.png를 지울 때 data/logos.json을 안 고쳐 `validate_data`가 실패했다 → `tools/logo_index.py --write`(46874dc924). 앞으로 로고를 지우면 이것도 같이 할 것.
- 검증: validate_data 문제 0(JSON 18,520개), check_project 통과, site_check 비상장·돈의흐름 문제 0.
- 복구: `git revert 4180f2edad 347730e314` 후 data/unlisted의 12개 코드 파일 삭제.

### 2026-12-30 · Claude · 포트폴리오 붐비는 도넛 조각 합치기

- main · d17d9b9d42 (사용자 승인 "개선해", 4:5 전·후 시안). guru.html `autoRows`: 기본 개수 레이아웃이 `cleanLayout`을 통과 못 하면 가장 작은 조각부터 '기타'로 합쳐(최대 3개, 이름 4개 미만으로는 안 줄임) 깔끔한 개수를 고른다. 첫 그리기 때 한 번만(`A.fewerTried`).
- 바뀐 카드 7곳: 바이킹(MSCI), 엔비디아(시놉시스), 아이칸(IFF), MIT(세레브라스), 리루(크록스), 테마섹(아마존), 아마존(아스테라랩스)이 '기타'로. 나머지 86곳 그대로.
- 검증: 93곳 이름표 비교 — 간격 들쭉날쭉·작아짐 5곳→1곳(브룩필드: 이름 4개라 그대로, '브룩필드비즈니스' 22pt). `site_check guru·viking·brookfield·temasek` 문제 0, `check_project` 통과.
- 복구: `git revert d17d9b9d42`.

### 2026-12-30 · Claude · 포트폴리오 전체 점검 · 로고 2개 · 반도호이스트크레인 추가

- 포트폴리오 93곳 × 4비율(372장) 점검: 스크립트 오류·빈 카드·글자 겹침·빠진 이름표 0. 기준 분기 3분기가 아닌 3곳은 SEC 제출 목록으로 확인 — 노르웨이 3분기는 보유종목 비공개(정보표가 빈 줄 하나, isConfidentialOmitted), 오크트리 3분기는 13F-NT, 사이언은 2025-09 이후 제출 없음. 수집 로그의 '노르웨이 정보표를 못 찾음'은 정상.
- 로고: `logos_us`(only=KRSA SPUU) 실행. SPUU는 Direxion 로고로 확인 후 유지. KRSA(Korsana Biosciences)는 예전 회사 Cyclerion 로고가 받아져서 삭제(8e61292cc9). logos_us는 예약 실행이 없어 다시 생기지 않지만, 전체 실행 때는 KRSA 결과를 확인할 것.
- 비상장: 반도호이스트크레인(00453503)을 audit_list에 추가(877fc0f80e), 수집 성공 — 연결, 2015–2018·2023–2025. 2019–2022는 비어 있음(감사보고서 표 미확인). 실적은 DART 감사보고서 한 곳만 확인(뉴스 교차 확인 자료 못 찾음). 같은 이름의 신설 법인 02015334는 감사보고서가 없어 목록에서 뺐다. 로고는 공식 홈페이지(bandohoist.com)에 로고 그림이 없어 비워 둠.
- 쌍용리프트는 DART에 회사가 없다(종업원 17명 규모의 도매업 법인, 외부감사 대상 아님) → 추가 불가.
- 복구: `git revert 877fc0f80e` + `data/unlisted/00453503.json` 삭제. KRSA는 되살릴 필요 없음.

### 2026-12-29 · Codex · 한글 사전 포함 규칙 재검증

- main · `965d1ede9`. 앞선 [Pages 빌드](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/52508282506)는 성공했으나 하위 경로를 지정하자 사전 요청은 계속 404였다. [Jekyll 필터](https://github.com/jekyll/jekyll/blob/v3.10.0/lib/jekyll/entry_filter.rb)의 항목명 비교에 맞춰 `_config.yml`에 파일명만 지정했다.
- YAML 해석과 저장소 전체 파일명 대조로 `data/flow/_seg_ko.json` 한 개만 일치함을 확인했다. 화면·사전·금융 자료는 변경하지 않아 아래 32장 검사 결과를 유지한다. 배포 후 실제 주소와 바이트를 재확인한다. 이전 전체 경로 방식으로 복구하려면 `git revert 965d1ede9`, 포함 설정을 없애려면 이어서 `git revert f09123e0c`.

### 2026-12-29 · Codex · 돈의 흐름 한글 사업명 사전의 Pages 누락 복구

- main · `f09123e0c`. [직전 배포](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/52507353468)의 18개 파일은 원본과 일치했다. 별도로 검사한 내부 보류 목록은 GitHub 원본에서만 확인했다. 같은 유형의 파일을 찾다가 돈의 흐름의 사업명 사전 요청도 404임을 확인했다.
- `_config.yml`에 `data/flow/_seg_ko.json`만 명시했다. 밑줄로 시작하는 내부 보류 목록과 사용 기록은 계속 제외한다. 사전 원본, 숫자, UI와 디자인은 그대로다.
- GitHub Raw에서는 정상인 사전 1,122개 항목을 확인했다. Chromium에서 같은 자료로 404와 200 응답을 비교해 코스트코 Non-Foods → 비식품 등 7곳 중 5곳에서 문구 차이를 확인했다. 미국 8개 기업 4비율 32장 모두 문제 0. 프로젝트 247건, JSON 18,504개·참조 16,242개, 실적 회귀 검사 통과.
- 실물 기기 및 사전 전체 문구의 언어 검수는 미실행. 반영 후 실제 요청 주소와 사전 원본의 일치 여부를 확인한다. 복구는 `git revert f09123e0c`.
- 앞선 손익 흐름 수집의 집계는 국내·비상장 79건 중 60건 처리, 검증 보류 18건 포함 미갱신 19건, 미국 18건 처리다. 중복된 기존 실패 기록 한 건은 실행 로그만으로 종목을 확정하지 않았다.

### 2026-12-29 · Codex · 손익 흐름 목록 순서에 의한 중복 배포 방지

- main · `691ac8f57` · [수집 실행](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/52506350038)에서 미국 수집이 `ec8f82639`로 기업 3,996개와 보류 39개의 목록 순서만 게시했다. 직전 Pages 배포가 취소되고 [후속 배포](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/52506577938)가 성공했다. 공개 파일 16개가 해당 커밋과 일치했다.
- tools/publish_data.py에서 손익 흐름 목록 3종의 JSON 객체 키 순서와 공백만 달라졌다면 제외한다. 종목·수치·배열 순서·날짜 변경은 기존 검증을 거친다. tools/test_publish_data.py에 네 가지 회귀 시험을 추가했다. 운영 데이터와 화면은 직접 수정하지 않았다.
- 실제 미국 게시 후보를 재현해 수정 전 게시 필요, 수정 후 변경 없음 확인. 국내 `a87609290`의 5개 파일은 보존되고 커밋 검증 통과. 순서를 바꿔도 국내 변경을 덮어쓰지 않았다. 프로젝트 247건, JSON 18,504개, 참조 16,242개, 실적 회귀와 Chromium 손익 흐름·상태 화면 통과. 세 PR 통합 직후 카드 탭 16개 오류 0, 포트폴리오 영문 티커 경고 1건.
- 국내·미국 작업 모두 성공. 국내 손익 흐름의 당일 DART 사용 기록은 2,457회에서 3,715회로 증가했다. 새 수치 18건은 검증 보류로 종전 파일 유지. 왓챠는 같은 기간 실적과 대조되지 않아 목록에서 보류. 새 동기화 작업은 예약·수동 실행이 대상이므로 이번 push에서는 건너뛰었다.
- 금융 수집 수동 실행과 실물 기기 시험은 하지 않았다. 다음 해당 예약 실행에서 실제 중복 게시 생략과 종가·상태표·색인 갱신을 확인한다. 복구는 `git revert 691ac8f57`로 자동 수집과 앞선 개선을 보존한다.

### 2026-12-29 · Codex · 국내 종가·손익 흐름·동시 게시 개선 통합

- main · [#5](https://github.com/HEECHEOLDO/earnings-card2/pull/5) `917fb6029`, [#6](https://github.com/HEECHEOLDO/earnings-card2/pull/6) `3b7d73d1e`, [#7](https://github.com/HEECHEOLDO/earnings-card2/pull/7) `634636d6f`. 손익 흐름 수집의 중복 시작을 피하려고 세 병합을 한 번에 게시한다. 기존 데이터 파일과 사이트 화면은 그대로 둔다.
- [국내 정규장 종가 검증](docs/worklog/pr-5.md), [DART 호출 예산](docs/worklog/pr-6.md), [종목별 지연과 게시 충돌 처리](docs/worklog/20261229-market-freshness.md)를 통합했다. 집계 파일의 독립된 변경은 함께 보존하고 같은 종목의 상이한 변경은 보류한다.
- 병합본 프로젝트 243건, JSON 18,504개 및 참조 16,242개, 실적 계산·눈금·비상장 검색 통과. 미사용 빈 차트 103160 한 건 유지. 세 PR의 GitHub 검사 통과. 브라우저 42개 시나리오와 주요 4개 탭 네 비율을 검사한 사본과 코드·데이터 동일. 최신 상태표 선게시 모의 시험에서 재생성된 후보 검사 통과.
- 수동 수집과 실기기 확인은 하지 않았다. 게시 후 main·Pages 및 자동 실행 결과를 확인하고, 정규장 종가와 수익률은 다음 해당 수집에서 실제 반영 여부를 구분한다. 복구는 해당 병합만 `git revert -m 1 <병합 커밋>`으로 되돌린다. 전체 복구 순서는 #7 → #6 → #5이며 이후 수집 자료는 보존한다.

### 2026-12-29 · Claude · 포트폴리오 도넛 이름표 거리 보정

- main · 9ce9589d0d. 사용자 지적: 타이거 글로벌 카드에서 엔비디아 이름표만 도넛과 떨어져 보임. 원인은 이름표 상자의 가장 가까운 모서리로 거리를 맞추는데, 12시 근처 가운데 맞춤 이름표는 아랫줄(비중)이 짧아 그 모서리가 빈칸이었다.
- 수정(guru.html): `boxAt`이 이름·비중 줄 폭을 따로 저장, `textGap`으로 실제 두 글줄까지 거리를 재서 `boxOnRing`·`onDonut`·`cleanLayout`에 사용. 상자 겹침 검사(`hits`)는 그대로. 전·후 시안(4:5·1:1) 승인 후 반영.
- 검증: 타이거·버크셔·알티미터 이름표의 글자 거리가 모두 26으로 같음(이전 상자 기준 30, 엔비디아 실제 글자 약 38). `site_check guru, ?f=tiger, altimeter, nps` 문제 0(주의는 기존 티커 영문). `check_project.py` 통과. 16:9·7:5 비율은 막대 목록형이라 영향 없음을 그림으로 확인.
- 복구: `git revert 9ce9589d0d`.

### 2026-12-28 · Codex · 한·미 5대 지수 선 그래프 A안과 가로 막대 수정안

- main · 122452881. 주가 탭의 선 끝에 몰리던 지수명과 등락률을 위쪽 다섯 칸으로 옮기고 종목별 색과 같은 축을 쓴다. 선 그래프에서 한국과 미국의 최종 거래일이 다르면 하단에 시장별 날짜를 표시한다. 막대는 등락률순으로 공통 제목과 바탕, 같은 0% 위치를 쓴다. price.js와 이를 불러오는 price.html·moves.html 버전 변경. tools/line_sweep.js에 price-lines 검사 추가. 수집기·데이터·계산식 변경 없음.
- [전후 시안](https://raw.githubusercontent.com/HEECHEOLDO/earnings-card2/preview-index-bars-1224/1228-line/lines.jpg) 중 A와 가로 막대 수정안 승인. 저장된 국내 12월 28일·미국 12월 24일 자료에서 기간별 종가 검산 5×8건, 선·막대 × 8기간 × 4비율 64건 표시값 일치. Chromium 모의 화면 320·390·768·1440px 넘침 없음. 1년 PNG 8장 다운로드 해상도와 배치 확인.
- check_project.py 216건 통과, validate_data.py JSON 18,500개·참조 16,239개 문제 0(기존 미사용 빈 차트 103160 유지). Playwright 기본 브라우저가 없어 설치된 Chromium으로 site_check.js price moves 및 line_sweep.js price-lines·price-bars를 4:5·1:1·7:5·16:9에서 실행해 문제 0. 실제 iPhone Safari는 기기 미보유로 미실행. 표시 변경이므로 외부 시세는 재수집하지 않았다.
- 게시 후 Pages의 JS와 HTML 버전 확인 필요. 복구는 git revert 122452881로 위 네 파일만 되돌린다.

### 2026-12-28 · Codex · DART 수집 후 무관한 파일 변경으로 게시가 막히는 오류 수정

- main · 55d0c21ec. [수동 실행](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/52161975271)과 [정기 실행](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/52172422795) 모두 수집 단계는 통과했으나 6b6e55483에서 바뀐 Python 파일 4개로 게시가 중단됐다. tools/publish_data.py에서 국내 실적 작업에 한해 add_tab.py, flow_audit.py, tools/test_tabs.py, tools/test_flow_audit_columns.py만 충돌 대상에서 제외했다. tools/test_publish_data.py에서 실행 파일·공통 모듈의 의존성과 워크플로를 확인하고 docs/development.md에 범위를 기록했다.
- 임시 Git 저장소에서 시작점 31d82d45e와 당시 main 27637e5ed 간 변경 391개에 [후속 실행](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/52209468638)의 4f5fdfa38 파일 137개를 적용했다. 수정 전 동일한 네 경로에서 중단, 수정 후 양쪽 변경 보존 및 게시 전 검사 통과. 실패한 실행의 로컬 결과는 확보할 수 없어 후속 자료를 사용했다. 별도 시험에서 실적 집계 코드 변경과 동일 데이터 충돌은 계속 차단했다.
- 게시 검사 40건 포함 프로젝트 검사 216건 통과. validate_data.py JSON 18,480개 문제 0, check_earnings.js 통과. Chromium 국내 실적·스크리닝 전후 문제 0, 삼성전자 실적 4개 비율 문제 0. 카드·데이터·수집 산식·호출 예산 변경 없음.
- 후속 실행은 일일 한도 020 응답으로 1,806개가 남은 상태에서 일부 게시됐다. 추가 호출을 피하려고 수동 수집은 하지 않았다. 다음 정기 실행에서 실제 게시와 남은 수집량 확인 필요. 복구는 git revert 55d0c21ec.

### 2026-12-28 · Codex · 실적 목록을 받기 전에 검색해도 결과 갱신

- main · f064410bd. 직전 [배포](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/52179575848)에서 검색 목록을 받기 전에 해외 탭에 입력하니 목록 도착 후에도 결과가 없었다. 국내·비상장에도 재현. earnings-common.js에서 검색에 초점이 있고 목록이 열려 있을 때만 입력을 다시 처리한다. allsearch.js는 메뉴가 있으면 DOMContentLoaded 전에도 선택 시장을 표시한다. index·us·unlisted.html 캐시 버전과 tools/check_earnings.js 테스트 환경 갱신.
- Chromium에서 목록 응답을 지연하고 먼저 입력한 뒤 응답을 풀었다. 애플(AAPL)·삼성전자·요아정 결과 각각 0→1, 전체 요아정 1→1. Esc로 닫은 네 경우 모두 닫힘 유지. 여섯 화면 폭과 시장 간 이동·불러오기·Enter 통과. check_project.py 213건, validate_data.py 18,480개, check_earnings.js, site_check.js 실적 3탭 문제 0. 카드 그리기·수집·데이터 변경이 없어 방금 확인한 PNG 72개는 재생성하지 않았다. 실기기 미보유로 아이폰 직접 검사는 생략. 배포 후 운영 검색 재확인. 복구는 git revert f064410bd.

### 2026-12-28 · Codex · 실적 전체 검색 기본값·회사명 줄바꿈 수정과 패션 9사

- main · 6b6e55483. add_tab.py, allsearch.js, assets/styles/earnings.css, index·us·unlisted.html에서 실적 첫 진입을 전체로, 국내 전용은 ?all=0으로 구분한다. 전체 선택은 다른 시장으로 이동해도 유지한다. 불러오기 버튼에도 전체 검색 순위를 적용했다. 모바일에서 이름이 설명 때문에 눌리면 설명을 아래로 보내고, 중복 어구는 표시에서만 뺐다. 요아정은 390px에서 2줄→1줄, 320px에서 3줄→1줄. tools/test_tabs.py와 tools/check_earnings.js에 새 기본값·하위 탭·중복 표시 검사를 넣었다.
- audit_list.txt에 기존 유니클로 등과 겹치지 않는 운영사 9곳을 등록했다. data/unlisted 445→454곳, data/flow 비상장 394→403곳, 기존 색인 항목 동일. data/rank_unlisted.json 자동 재집계로 데카트론 2025 매출 성장 18위 확인. logo/unlisted와 ul-title.js, 이를 부르는 실적·flow·infographic 페이지 버전을 갱신했다. 폴햄과 커버낫은 다른 브랜드가 있는 에이션패션·비케이브 법인명으로 표시한다.
- [DART 기업개황](https://dart.fss.or.kr/dsae001/main.do)과 각 공식 사이트의 사업자번호·주소 또는 브랜드 목록, 공시 주석으로 확인했다. 최신 별도 감사보고서와 브랜드 근거는 다음과 같다.
  - [에이션패션](http://ationfashion.co.kr/) · [00156169](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260930000242) · 2017~2026년 6월 결산
  - [비케이브](https://www.bcave.co.kr/) · [01461509](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260403001129) · 2019~2025년 12월 결산
  - [룰루레몬](https://www.lululemon.co.kr/ko-kr/home) · [01568237](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260513000391) · 2021~2026년 1월 결산
  - [데카트론](https://www.decathlon.co.kr/) · [00838944](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260410002281) · 2020~2025년 12월 결산
  - [리바이스](https://levi.co.kr/) · [00191560](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260225004487) · 2016~2025년 11월 결산
  - [랄프로렌](https://www.ralphlauren.co.kr/) · [01489754](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260710000043) · 2020~2026년 3월 결산
  - [푸마](https://kr.puma.com/) · [01471250](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260406002425) · 2019~2025년 12월 결산
  - [뉴에라](https://www.neweracapkorea.com/) · [01642256](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260407000136) · 2021~2025년 12월 결산
  - [디스이즈네버댓](https://thisisneverthat.com/) · [01554456](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260402002797) · 2020~2025년 12월 결산
- 공시 57건 손익계산서의 당기·전기 114열 산술 검산, 인접 공시 비교 144개, 64개 연도분 매출·영업이익·순이익 192값을 원→억원 한 자리로 대조, 두 탭 최신 27값 일치. 일부 최초 연도는 이듬해 전기 비교 정보이며 미감사일 수 있다. 같은 공시를 별도 방식으로 대조한 것으로 재무 공급원 두 곳의 독립 검증은 아니다.
- flow_audit.py와 tools/test_flow_audit_columns.py에서 비상장 연간 판관비 금액 차이가 표시 단위의 절반(500만 원) 이상이면 세부 배분을 보류한다. 비케이브·푸마·제이케이앤디의 양수 합이 공시 총액보다 568,908,249원·18,047,031원·13,489,724원 컸다. 원문에서 마일리지·대손 관련 환입과 주석 반올림 확인. 같은 자료 재생 후 세 곳만 세부 생략, 총액 그대로. 수동 Actions·인증키 호출·기존 회사 자료 재수집 없음.
- check_project.py 기존 국내 기본값 단언 실패 후 새 동작으로 수정해 213건 통과. validate_data.py JSON 18,480개·참조 16,239개 문제 0(기존 미사용 빈 차트 103160 유지). check_earnings, check_finance_cards 183장, site_check 6탭, line_sweep 두 탭 9사 × 4비율 문제 0. 비케이브 영업이익 라벨 거리 경고는 4비율 PNG로 겹침 없음 확인. 72건 PNG 저장 비율·크기 통과. Chromium 320~1280px 6폭, 320px 전체 검색 5,006건 가로 넘침 0, 검색 104+44건 통과. 실물 아이폰은 미보유로 미검사. 배포와 후속 자동 수집 유지 확인 필요. 복구는 git revert 6b6e55483으로 후속 자동 갱신을 보존해 조정한다.

### 2026-12-27 · Codex · 요아정 등 6곳 돈의 흐름과 비상장 실적 연결

- main · 2cd3a27fb. 아래 30446b8fd 기록의 여섯 법인과 같은 DART 2025년 별도 감사보고서 본문과 주석을 사용했다. data/flow/ 회사 파일 6개와 index.json에 추가해 비상장 388→394곳, 전체 3,980→3,986곳. 기존 목록 항목 유지. 기존 연간 실적과 매출·영업이익·순이익 18개 모두 일치했다. 같은 공시를 재검산한 것으로 독립된 두 재무 공급원 확인은 아니다.
- flow_audit.py에서 당기·전기가 각 두 칸인 비교표의 당기 대시에 전기 금액이 들어가던 문제와 숫자 주석 처리 수정. 요아정 판관비 세부 합계 차이 98,634,936원→0원. tools/test_flow_audit_columns.py 수정 전 2건 실패, 수정 후 3건 통과. 매머드커피·텐퍼센트커피는 환입 등으로 세부 비용 배분을 생략하고 총액만 표시. 디저트39는 천 원 단위 주석과 매출 471원·비용 94원 차이, 별도 매출원가 추정 없음.
- infographic-data.js와 flow.html·infographic.html 버전 변경. 연간 자료 누적 선택 시 분기 오표기 제거. 요거프레소 매출·비용 세부 항목에 억 단위 반올림 차이를 더하지 않도록 해 기타 매출 7.4→7.3억, 기타 판관비 3.4→3.3억을 브라우저에서 확인.
- check_project.py 212건, validate_data.py JSON 18,462개·참조 16,221개 통과(기존 미사용 빈 103160 유지). check_earnings.js와 check_finance_cards.js 183장 통과. flow_verify.py 전후 기존 경고 외 추가 없음. site_check.js 3탭, line_sweep.js 두 탭 6곳 × 4:5·1:1·7:5·16:9 총 48건 문제 0. Chromium 390px 직링크·검색과 로고 확인. 기기 미보유로 실기기 미검사. 수동 Actions·키 사용 없음. 전체 재수집은 범위 밖으로 제외하고 배포 및 다음 자동 갱신 때 목록 유지 확인. 복구는 git revert 2cd3a27fb로 후속 자동 갱신 자료를 보존해 조정한다.

### 2026-12-27 · Codex · 비상장 디저트·카페 6곳과 공시·검색 처리

- main · 30446b8fd. audit_list.txt에 6개 법인을 등록해 기존 감사보고서 정기 갱신 대상에 포함했다. 비상장 439→445곳. data/unlisted/의 회사 파일 6개와 index.json, logo/unlisted/ 공식 아이콘 6개, ul-title.js와 공용 파일을 부르는 HTML 5개의 버전 갱신. 여러 사업을 하는 법인의 수치도 법인 전체 별도 실적이다.
- 각 브랜드 공식 홈페이지와 [DART 기업개황](https://dart.fss.or.kr/dsae001/main.do)의 법인명·사업자번호 또는 홈페이지를 대조했다. [요아정](https://yoajung.co.kr/) [공시](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260331004058) 2024~25, [그릭데이](https://www.greekday.co.kr/) [스위트바이오](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260408003007) 2022~25, [요거프레소](https://www.yogerpresso.co.kr/) [현진홀딩스](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260407003062) 2017~25, [디저트39](https://dessert39.com/) [에스엠씨인터내셔널](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260408003182) 2021~25, [매머드커피](https://mmthcoffee.com/) [매머드커피랩](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260410001408) 2023~25, [텐퍼센트커피](https://www.tenpercentcoffee.com/) [공시](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260402002974) 2022~25. 매머드커피랩 정정 전후 손익 3항목 동일.
- DART 최종 보고서 21건의 공개 손익계산서로 collect_audit.collect_one을 오프라인 실행했다. 원 단위 매출(영업수익)·영업이익·순이익을 억원 소수 한 자리로 변환한 27개 연도분 81값 대조, 당기·전기 42열 영업이익과 순이익 산술 검산, 후속 보고서 비교 45값 일치. 가장 오래된 한 해씩은 reports의 전기 표시로 구분하며 요아정 2024년 등 미감사 비교 수치가 포함된다. 동일 공시 재검산이므로 독립 재무 공급원 두 곳 대조로 세지 않았다.
- collect_audit.py에서 계정명 끝에 붙은 숫자 꺾쇠 주석만 구분해 현진홀딩스 원문 0/8→8/8 인식. 나머지 13건 동일. 두 수집기의 --index 재실행 시 변동 0, 기존 439곳 목록 동일. allsearch.js·unlisted.html에서 띄어쓰기 차이로 ‘요거트아이스크림의정석’ 전체 검색 0→1. tools/test_audit_recovery.py·check_earnings.js 회귀 검사 추가.
- check_project.py 209건, validate_data.py JSON 18,456개·참조 16,215개 통과(기존 미사용 빈 103160 유지). check_earnings.js 통과. Chromium 390px 두 검색 52건·로고 6개 및 기본 PNG 확인. site_check.js 5탭 문제 0, line_sweep.js 비상장 6곳 × 4:5·1:1·7:5·16:9 문제 0. 실제 휴대폰과 다음 정기 실행은 미확인. 수동 Actions 실행·OpenDART 키 호출 없음. 다음 정기 수집 및 별도 메타데이터 갱신 때 신규 6곳 유지 확인. 복구는 git revert 30446b8fd 후 후속 수집 자료가 있으면 보존해 조정한다.

### 2026-12-26 · Codex · 현금·미국 일봉 게시 중단과 현금 수집 실패 처리

- main · [현금·순현금](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51885337117)과 [해외 주가 추이](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51889844968)는 각각 러너에서 1개와 113개 파일을 커밋했지만 수집 중 다른 Python 파일이 바뀌어 게시가 중단됐다. 해외 일봉 1,688개 중 이력 조회 1,674개, 실패·보류 14개. 이 두 실행의 결과는 main에 올라가지 않았다.
- tools/publish_data.py와 tools/test_publish_data.py. 두 작업에 한정해 collect_audit.py·collect_fx_kr.py 및 해당 단위 검사 2개의 변경을 구분한다. 그 밖의 Python 코드·공통 설정·해당 워크플로 변경, 같은 데이터 충돌은 계속 차단한다. 보류 시 관련 경로를 표시한다. 임시 Git 원격에서 동일 변경 조합의 게시 중단 2건을 재현한 뒤 수정 후 두 건 모두 통과. 공통·동기화 파일 혼합 시 중단, 실행 의존성·다른 작업의 기존 차단 규칙까지 5건 통과. 전체 수집기에 적용한 예외가 아니다.
- collect_cash.py·tools/test_cash_recovery.py 및 docs/development.md. OpenDART 조회 실패 후 별도나 과거 자료를 선택하거나 확인일을 앞당길 수 있었다. 정상 미조회(013)만 다음 순서로 진행한다. 실패·보고서 불일치·같은 기간 연결→별도 변경·기간 후퇴 시 보존한다. 재시도도 남은 호출 예산 이내로 제한하고 정상 직렬화 후 파일 교체. 산식·워크플로·기존 예산·키 변경 없음. 실제 저장 행과 모의 응답 상태로 오프라인 비교, 수정 전 실패한 6개 조건과 추가 검사를 포함한 8개 테스트 통과. 실제 API 재수집은 하지 않았다.
- 수정 전 저장본 2026-12-25 기준 현금 자료 2,462개사(연결 1,996·별도 466)와 전기말 2,441개 행에서 날짜·금액 범위·자산 및 부채 상한 검사 통과. 보유한 OpenDART 추출 자료 중 같은 종목·회계기간·재무제표 구분·통화의 509개사 현금및현금성자산은 0.05억 원 이내 일치. 동일 공시 내 대조이며 1,953개사는 금액 원문 대조 미실시. 열람 가능한 10개 저장본의 같은 기준 인접 행 22,158쌍에서 기간 후퇴·동일 기간 연결→별도 건수 0. 과거 데이터 오류로 단정하지 않았다.
- 최종 check_project.py 208건, check_earnings.js, check_finance_cards.js 183장, validate_data.py JSON 18,334개·참조 16,209개 통과(미사용 빈 103160 유지). 현금 관련 cashtop·netcash·cashco·cashmap 선택지와 표본 14개 × 네 비율 문제 0. [앞선 화면 배포](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51896008359) 운영 파일 8개 일치, Chromium 390px 운영 화면에서 175~183번과 세 실적 탭 확인. 실기기 미확인.
- [기존 정기 수집](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51889702258)이 끝날 때까지 수집기 반영을 미뤘다. 기존 코드에서 ebf16829d 게시 성공. 2,871회 호출, 2,462개사 중 299개사의 확인일 갱신. 보고기간·금액 변경 0건, 검산 어긋남 185건은 신규 수치 미채택. 갱신 후 동일 기준 공시 추출 509건 일치, 11개 저장본 24,620쌍의 기간·연결 후퇴 0건.
- 실제 수정본의 정기 실행과 재수집 결과는 별도 확인이 필요하다. 실패분 수동 재실행·자동 생성 파일 편집은 하지 않았다. 복구는 현금 처리 git revert ee1a2962a, 게시 정책 git revert acb0ad29d를 각각 사용하고 docs/development.md의 해당 설명을 맞춘다.

### 2026-12-26 · Codex · 기업 재무 175~183번, 실적 차트 로딩 복구

- main · [승인 시안](https://github.com/HEECHEOLDO/earnings-card2/tree/preview-cards-1226) 21·25·26·34·40·43·45·46·67 순서로 9장 추가. 기존 ID 고정, ‘신규’ 검색 21→30장. infographic.html, assets/scripts/infographic-stories*.js, tools/check_finance_cards.js, [출처와 산식](docs/finance-sources.html). 175번은 10년 최고 표현 제외, 177·179·183번은 독립 확인한 2023~2025년 사용. 181번은 2015-12-30 수정주가가 서로 다른 네이버 제외(131,786원과 131,600원). 12/24 하나은행 고시 조회 1,340.20원과 저장 1,339.50원의 시점 차이 미확정으로 환산 4장 포함 30장 보류. 환율·원본 수동 수정 없음.
- [저장본](https://github.com/HEECHEOLDO/earnings-card2/tree/ef20d1de6/data)과 네이버 확정 연간 영업이익 23건·배당 20건 비교. Yahoo의 양년 말 종가로 4사 연간수익률 검산, 과거 매수가 5개 대조. 미국 5사 13개 연간 배당은 SEC 10-K와 일치, 별도 배당 내역과 주당 차이 최대 0.0017달러(건별 소수 셋째 자리 반올림). 코스피는 네이버·Yahoo 2거래일 대조, 정규장 2,879종목 재집계 955 상승·1,650 하락·274 보합. 038060 가격 기준 변경은 수정주가로 확인했다.
- 수집 기간이 지나면 과거 주봉·분기 등이 빠지는 상황을 모의 재현하고, 보관 범위 밖에서만 검증 시점의 GitHub 원본으로 보완했다. 보관 URL 10개 대조, 결측·단위·사분면 중복·기간 경계·보관 원본 실패 검사. 외부 금융 API 호출 추가 없음.
- index.html·us.html·unlisted.html의 Chart.js 외부 주소를 차단하면 표 0행과 PNG 비활성 재현. 공식 npm 무결성 및 [동일 버전](https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js) 바이트 확인 후 assets/vendor/chart.js-4.4.1에 MIT 허가문과 함께 탑재. tools/site_check.js·line_sweep.js·check_reliability.js 모의 차트 제거, docs/development.md 갱신. 차단 상태에서도 000660·AAPL·00100090 표 11·10·10행, PNG 활성화. 같은 난수로 배경 질감을 고정한 정상 CDN 대비 세 PNG의 SHA-256 모두 일치.
- check_project.py 통과(화면 21, Python 242, JS 56), validate_data.py JSON 18,334·참조 16,209 문제 0(기존 미사용 빈 103160), check_earnings.js·check_finance_cards.js 183장·check_reliability.js 42건 통과. site_check.js 16탭 문제 0, guru 영문 티커 주의 1. 세 실적 화면과 인포그래픽 13장(154·156·171·174·175~183)의 4:5·1:1·7:5·16:9 검사 문제 0, 추가 9장 PNG 육안 확인, 176번 네 비율 저장. Chromium 320·390·768·1440px 검색·실패 재시도 확인. 실기기 Safari와 미래 정기 수집은 미검증. AI 목록은 정기 갱신 대상.
- 복구는 실적 로딩 git revert 7a72c8d5b, 특집 카드 git revert 89fb89304. 자동 수집·기존 자료 및 별도 종가 PR #5 변경 없음.

### 2026-12-26 · Codex · 기업 재무 154~174번, 검색과 수집 자료 보존

- main · [검색 전](https://raw.githubusercontent.com/HEECHEOLDO/earnings-card2/preview-cards-1226/search-before.png) · [검색 후](https://raw.githubusercontent.com/HEECHEOLDO/earnings-card2/preview-cards-1226/search-after.png) · [시안 목록](https://github.com/HEECHEOLDO/earnings-card2/tree/preview-cards-1226). 사용자 요청에 따라 이전 153개 번호와 보관함을 유지하고 신규 21장을 추가했다. 원 시안 번호 순서는 01·02·05·07·09·11·12·13·15·16·17·19·23·24·37·38·39·47·50·64·65. 155·167·173번은 독립 확인된 2023~2025년으로 범위를 제한했다. 168~170번은 세전 가정 계산이다.
- infographic.html, infographic-data.js, assets/scripts/infographic-{finance,stories}*.js, docs/finance-sources.html 및 공용 스크립트를 쓰는 flow.html의 버전. ‘신규’, 회사명·코드·카드 번호·주제를 조합 검색한다. ‘순이익 메타’ 0→21개. 한글 조합 중 Enter 오선택과 일시적 JSON·이미지 실패가 캐시에 남아 재선택해도 실패하는 문제를 수정했다. 사용 자료의 날짜는 카드에 명시했다. 기간을 임의로 다음 해로 옮기지 않는다.
- 저장된 [국내 실적](https://github.com/HEECHEOLDO/earnings-card2/tree/c628e7b56/data)과 [네이버 연간 예시](https://m.stock.naver.com/api/stock/005930/finance/annual)의 확정 열 11개사 57값 대조, 2025년 분기합 33값 검산. [삼성전자 IR](https://images.samsung.com/is/content/samsung/assets/global/ir/docs/2025_2Q_conference_eng.pdf)·[SK하이닉스 1분기](https://news.skhynix.com/en/sk-hynix-announces-1q25-financial-results/)·[2분기](https://news.skhynix.com/en/sk-hynix-announces-2q25-financial-results/)와 [네이버 분기 예시](https://m.stock.naver.com/api/stock/005930/finance/quarter)로 반올림 정밀도에 맞춰 16값 확인. 미국 6사 [SEC 공시](https://www.sec.gov/edgar/search/) 27값, [애플](https://www.sec.gov/Archives/edgar/data/320193/000032019325000079/aapl-20250927.htm)·[아마존](https://www.sec.gov/Archives/edgar/data/1018724/000101872426000004/amzn-20251231.htm) 4항목 원문·분기합 확인. 동일 공시 재가공은 독립 공급원 두 곳으로 세지 않았다.
- audit_list.txt와 collect_audit.py. 감사보고서 단독 --index 실행 시 두 목록에 겹친 당근·빗썸의 표시·검색 정보가 바뀌던 것을 정기 수집의 최종 우선순위와 통일했다. [동서식품](https://www.dongsuh.co.kr/)·[맥도날드](https://www.mcdonalds.co.kr/kor/menu/list.do)·[배스킨라빈스](https://www.baskinrobbins.co.kr/menu/list.php?category=A)·[정식품](https://www.vegemil.co.kr/)·[팔도](https://www.paldofood.co.kr/)·[넥슨](https://sa.nexon.com/)·[굽네](https://www.goobne.co.kr/) 공식 페이지에서 제품·서비스 검색어 28개를 추가했다. 두 --index 재생성 후 추가 변경 0, API 0회. 비상장 439곳 중 7곳의 brand와 index만 변경, 재무 값 동일.
- collect_fx_kr.py. 저장된 60일 자료의 한 페이지 실패 시 40일만 남고 1쪽 실패 시 최신일 12/24→11/26 후퇴 재현. 실패·비정상·날짜 누락·역순 시 교체를 중단하고 정상인 경우에만 원자적으로 교체한다. 각 페이지 실패 후 기존 파일 바이트 일치. 직전 저장 이력 25개에서 실제 날짜 후퇴는 발견하지 못했다. 워크플로, 수집 산식·예산 변경 없음.
- 검증한 도구는 check_project.py(195건), validate_data.py(JSON 18,334개·참조 16,209개, 기존 미사용 빈 차트 103160), check_earnings.js, check_finance_cards.js(174장), check_reliability.js(42건), site_check.js(전후 16탭 문제 0, guru 영문 티커 주의 1). line_sweep.js에 ONLYOPT 지정 검사를 추가해 4:5·1:1·7:5·16:9별 신규 21장과 비상장 연간 7장씩 문제 0. PNG 눈 점검, 168번 네 비율 실제 다운로드, Chromium 320·390·768·1440px 검색, 최초 실패 후 재선택, 제품명 28개 검색 통과. tools/test_fx_kr.py와 test_audit_recovery.py에 회귀 검사 추가.
- 미실행·한계. 실기기 Safari, 정기 수집의 다음 실행은 미확인. 수동 수집 없음. 시안 60장 중 39장 보류. 12/24 [하나은행 고시 조회](https://m.stock.naver.com/front-api/marketIndex/prices?category=exchange&reutersCode=FX_USDKRW&page=1&pageSize=20) 1,340.20원과 저장본 1,339.50원 차이는 고시 시점 미확인으로 환산 신규 4장 제외. 유한양행·LG전자 2023년 및 카카오·LG화학 2024년 일부 실적은 재작성 여부 검토, 그 외 장기 원자료·공시 보강 및 나머지 비율 검사 필요. 153360 음수 배당·12/24 임시 시세와 PR #5는 변경하지 않았다. AI 목록은 기존 정기 생성 대상이다.
- 복구는 화면과 검색을 git revert 189b47083, 비상장·환율 보존을 git revert 5fd8c1fcc로 각각 되돌린다. 자동 생성 자료는 후속 정기 변경을 보존하고 목록에서 다시 생성한다.

### 2026-12-24 · Codex · 한·미 5대 지수 기간 수익률 가로 막대

- main · 주가 추이에서 매번 5개 지수를 조합하지 않아도 되도록 코스피·코스닥·S&P 500·나스닥 종합·다우존스를 한 번에 고르고 기존 선과 승인된 가로 막대를 전환한다. price.html?indices=5&chart=bar&span=1y로 바로 열 수 있다. price.js와 이를 부르는 price.html·moves.html 버전, AI 목록 원본 config/tabs.json, 전용 검사 tools/line_sweep.js를 변경했다. 목록 출력물은 다음 정기 생성 때 갱신된다.
- 기존 data/chart/idx의 각 지수별 기간 시작 종가 대비 마지막 종가 등락률을 내림차순으로 표시한다. 배당·환산 제외, 시장별 실제 기간은 편집 화면에서 확인한다. 5개 자료가 부족하면 막대 저장을 막는다. 수집·원자료·산식 변경 없음. 기존 선 그래프에서도 001570 1년의 ‘− 0.0%’를 재현하고 동일 자료로 ‘0.0%’ 확인.
- 로컬 Chromium에서 선→막대→선 전환 8개 기간, 별도 종가 검산 40건 일치(2026-12-23 종가 기준). RATIO=45·11·75·169 각각 node tools/line_sweep.js price-bars 8장씩 문제 0. 막대와 글자 겹침·빈 화면·정렬·테두리, 320·390·768·1440px 가로 넘침, 빠른 전환 및 SPX 누락 시 저장 차단 확인. 1년 PNG 4종 실제 다운로드 해상도와 미리보기 눈 점검. site_check.js price moves 및 기본 price 표본 3종목 × 4비율 문제 0.
- 프로젝트 검사와 JSON 17,127개·참조 16,206개 검사 통과(기존 미사용 빈 차트 103160 유지). 실기기 Safari와 제공처 원시세 재대조는 미실행, 저장된 종가를 사용한 표시 변경이다. 배포 후 Pages와 원격 검사 확인. 복구는 git revert 8bd75fa4으로 위 변경만 되돌린다.

### 2026-12-24 · Codex · 원격 코드 검사에서 불필요한 시스템 설치 제거

- main · [코드 검사 실행](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51586373347)에서 프로젝트·데이터·실적 검사는 통과했다. 12:37:46 UTC부터 apt 글꼴 설치가 지연되어 12:46:50 작업이 취소됐고 브라우저 검사는 시작하지 못했다.
- .github/workflows/project_check.yml에서 기존 Chrome 또는 Chromium을 25초 안에 기동할 수 있으면 tools/check_reliability.js가 해당 실행 파일로 검사한다. 없거나 기동 실패 시 Playwright 브라우저를 설치한다. 전체 OS 패키지 설치를 매번 반복하지 않는다. 테스트 자체의 실패는 숨기지 않는다. 기존 main 코드 푸시·PR·수동 트리거, 읽기 권한, 10분 제한, 수집 일정은 유지한다.
- 로컬 Playwright 1.47.2와 /usr/bin/chromium에서 실행 환경의 브라우저 우선 선택 및 전체 42건 통과. 미설치·기동 오류·정상·검사 실패 전파를 모의 시험했다. 대체 설치 다운로드 자체는 미실행이다. actionlint(외부 shellcheck·pyflakes 제외), 프로젝트 191개, 실적, JSON 17,127개, diff 검사 통과. 375·390·820·1440px 모의 화면에서 추천 카드 바로가기·테마 전환도 통과했다. 푸시 후 원격 검사와 배포 결과를 확인한다. 복구는 git revert 8aa68a3d로 브라우저 선택만 되돌린다.

### 2026-12-24 · Codex · 비교 탭 연간 실적 6종 개선과 신규 비교 3종

- main · [승인 시안](https://github.com/HEECHEOLDO/earnings-card2/tree/ad758d17c00096ce94065386cb7d98bd2108041b). vs.html의 추천 비교에서 기존 6종과 신규 3종을 고른다. assets/scripts/vs-annual.js는 기업별 색을 고정하고 엔터 4사 막대와 숫자를 영업이익률로 통일한다. 순위 교차, 연도별 영업이익 격차, 매출 배수를 추가했다. 직접 선택·분기·최근 4분기·기타 비교는 기존 방식을 유지한다.
- 기존 12월 결산 JSON의 최근 공통 연도와 연속 5개년을 사용한다. 시총은 mcap.json의 실제 기준일로 표시한다. 예시 2021~2025년 연간 실적과 2026-12-24 시총을 사용했고 분기 재작성 자료를 합산해 연간값을 덮지 않는다. 화면에서 계산하고 추가 API 호출이나 원천 파일 변경은 없다.
- 로컬 Chromium에서 기존 및 변경 후 vs·rank 문제 0. line_sweep 9종 × 4비율 36장 문제 0. 390px에서 각 카드 PNG 확인, 라면 매출 배수 실제 다운로드 4비율 해상도와 기존 분기·최근 4분기 전환 통과. 공통 연도 이전·결측·0·중간 연도 누락·지연·시총 누락 점검. 프로젝트 191개 시험, 실적 계산, JSON 17,127개·참조 16,206개(미사용 빈 차트 103160 유지), diff 검사 통과.
- tools/check_reliability.js에 비교 탭 직접 열기·비율·자료 누락·다른 카드로 복구 검사를 추가했고 전체 42개 통과. 실제 iPhone과 인스타그램 업로드, 새 연도 공시 도착은 미검증이다. AI용 목록은 다음 정기 생성에서 확인한다. 복구는 git revert 85eecccd로 비교 탭과 추가 검사를 함께 되돌린다.

### 2026-12-24 · Codex · 지연된 시총 순위 예약의 중복 수신 방지

- main · [지킴이 기록](https://github.com/HEECHEOLDO/earnings-card2/commit/34e7081b)에 따라 [보충 실행](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51564637904)이 12월 23일 금융위 순위를 95ea55b5로 게시했다. 이후 [늦게 시작한 예약](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51584085866)이 같은 자료 요청 중 연결 시간 초과로 실패했다. 외부 지연 자체의 원인은 미확인이다.
- collect_rank.py는 정기 실행에서 직전 평일, 출처, 단위, 국내 두 시장과 합산 각 50곳의 순서·코드·금액·중복을 점검해 완전할 때만 현재 요청을 생략한다. 수동 정정, 과거 연말 보완과 누락 시 오류 보고를 유지한다. 예약·키·산식·자료는 변경하지 않았다.
- 252ba890의 실제 rank.json과 동일한 시각·시간 초과 모의 시험에서 5회 요청 후 종료 1에서 0회 요청·종료 0으로 바뀌었다. 파일은 바이트 동일. tools/test_kr_market_v3.py 포함 프로젝트 191개 시험, JSON 17,127개·참조 16,206개(미사용 빈 차트 103160 유지), 실적 검사, 로컬 Chromium rank·vs 화면과 diff 통과. 화면 변경 없음. 운영 수집은 수동 실행하지 않아 다음 해당 정기 실행의 생략 여부는 미확인이다. 복구는 git revert 4831ef59로 후속 자료를 보존한다.

### 2026-12-24 · Codex · 국내 일봉 마감 검사와 수익률 차이 분류

- 브랜치 `fix/kr-session-cutoff-1224` · 기준 `f44b9eeb`. [12월 24일 실행](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51495954190)이 마감 전 13:42 KST에 [당일 일봉 2,662개](https://github.com/HEECHEOLDO/earnings-card2/commit/427f5c0f)를 게시했다. 삼성전자 파일만 보면 마감 후 수집도 생략한다. 종목별 최종 종가가 틀렸는지는 미확정이다.
- `kr_session.py`, `collect_anchor.py`, `collect_anchor_extra.py`에서 서울 시각 15:40 전에는 직전 평일까지 조회하고 요청 기간 밖·날짜 충돌 자료와 이전 캐시를 배제한다. `collect_anchor_kr.yml`은 마감 후 조회 표시, 최소 1,500종목, 일봉·기준점 일치율 98% 이상을 확인하고 예비 수집을 생략한다. 상장 초기 종목은 일봉만 본다. `krx_close.py`는 공식 원자료 확인 후 차트 저장이 끝나야 임시본을 만들며, 해당 기준일의 저장 보류·가격 불일치 종목을 제외한다.
- 예약은 그대로다. 평일 한국시간 16:40, 19:40, 21:10, 22:40, 23:50에 국내 기준점을 확인한다. 공식 종가 재확인은 유지한다. 재수집이 필요하면 예전 생략 조건보다 실제 호출량이 늘 수 있다. 신규 API는 없다. 금융 자료 목록은 매일 00:25, 15:25에 갱신한다.
- `tools/data_manifest.py`, `docs/DATA_API.md`에 기준일별 수익률 검산과 공식 종가 대기·가격 기준 대조·동일 종가 재검토를 추가했다. 임시 복사본에서 133개 자료군, 17,114개 파일 집계. 국내 3,089개 중 2,597개 비교, 492개 비교 불가, 533개 반올림 범위 일치, 2,052개 경고선 이내 차이, 12개 부호 반전 또는 10%p 초과. 12개 모두 12/23 임시 종가로 판정 보류. 실제 가격·수익률·기존 카드 변경 없음.
- `tools/test_kr_session.py` 등 프로젝트 테스트 190개, JSON 17,127개·참조 16,208개 문제 0, 실적 계산, actionlint(셸·Python 외부 린터 제외), diff 검사 통과. 미사용 빈 차트 103160 유지. 같은 삼성전자 자료로 12/23까지 요청했을 때 두 수집기의 마지막 행이 12/24에서 12/23으로 바뀌었고 마감 후 생략은 해제됐다. Chromium 모의 검사 16탭 문제 0, 영문 종목 기호 주의 1, 주가·매수 비교·수익률 4비율 12건 문제 0, 장애 시나리오 40건 통과. 외부 글꼴·차트 라이브러리를 제한한 환경이고 실제 기기는 미검증이다.
- 운영 영향을 피하려고 수동 수집하지 않았다. 병합 후 정기 실행에서 마감 후 게시·실제 호출량·공식 원자료 교체·수익률 재분류·Pages를 확인해야 한다. 15:40은 일반장 기준이며 특별장·휴장 여부 및 공식 확정을 보증하지 않는다. 복구는 `git revert f7a62f20`으로 코드만 되돌리고 후속 자동 수집 자료는 보존한다.

### 2026-12-24 · Codex · 금융 연동 배포 및 하이골드3호 공시 재확인

- 사용자 승인으로 [PR #3](https://github.com/HEECHEOLDO/earnings-card2/pull/3)을 `29e8176e`로 병합했다. 실행 중이던 [현금](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51502534609)·[국내 주가](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51495954190) 작업이 끝난 뒤 직전 `427f5c0f`와 대조했다. 기존 데이터와 HTML·JS·CSS 차이 없음. 지수 게시 분리, 시총 누락 차단, 재무자료·공시 이력·호출 기록 연동의 상세 변경은 아래 두 항목 참조.
- [운영 검사](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51511432871)와 [Pages 배포](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51511430682) 성공. 병합본 JSON 17,091개·참조 16,208개와 실적 계산 검사 통과. 미사용 빈 차트 103160 유지. Chromium 모의 화면 16탭 문제 0, 영문 종목 기호 주의 1. 실기기는 미검증. 배포 후 Pages 파일 12개 및 GitHub Raw 파일 4개가 HTTP 200이고 해당 커밋과 바이트 단위로 일치했다. [설명서](docs/DATA_API.md)의 Python 예제로 main에서 005930 자료를 읽고 지문을 확인했다.
- 병합 후 [자동 실행된 경제 지표 수집](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51511432997) 성공. `6df47db9`에 경제 지표가 게시됐으며 전달 단계와 `source-v1-collect_econ-1` 산출물 1개 생성을 확인했다. 별도 집계의 실제 반영은 아직 확인하지 않았다.
- 153360의 2016년 제6기 배당은 [원사업보고서](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20170331004970)와 [2017년 정정 보고서의 전기 열](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20180611000498)에 −213원·−10.54%, [2018년 정정 보고서의 전전기 열](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20190905000359)에 +213원·+10.54%로 기재됐다. 같은 회사의 공시로 독립된 복수 출처가 아니다. 수집된 음수는 당시 기재와 일치하지만 실제 배당으로 해석할 근거는 부족하다.
- 2016년 연결 주석 14와 현금흐름표를 대조했다. 당기 귀속액 8,049,899,932원 + 기초 미지급 2,099,433,970원 − 기말 미지급 4,963,967,867원 = 지급액 5,185,366,035원. [9월 정정](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20160920800493)을 반영한 2016년 분배기준일 12건의 공시 총액 합계는 5,185,372,145원이다. 지급액과 6,110원 차이가 남아 원본 유지 및 표시 보류. [12월 말 결정](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20161230800563)은 분배기준일이 2017년이라 제외했다.
- 수동 수집과 키 변경은 하지 않았다. 실제 정규장 12월 23일분 확정, 국내 시총 순위 갱신, 분리한 지수 작업과 원천자료 5종의 첫 정기 게시 여부는 후속 확인 대상이다. 미확보 원자료를 추정하지 않는다. 문제 발생 시 `29e8176e` 병합의 첫 부모를 기준으로 코드 변경을 되돌리고 이후 자동 수집 내역과 공시 이력은 보존한다.

### 2026-12-24 · Codex · 주가 게시 충돌 재현과 시총 순위 안전 점검

- `feat/data-api-kr` · PR #3. 운영 395a3e2f를 병합하며 Claude의 와이즈앱 기록과 기존 연동 기록을 모두 보존했다. 사이트 화면·수집 산식·예산·기존 예약 시각은 유지했다.
- [국내 주가 게시 중단](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51473221962)의 SOX 동시 변경을 3ce00e13·50561c99 원본으로 임시 Git에서 재현했다. 이전에는 국내 게시가 중단됐고 수정 후에는 양쪽 파일을 보존했다. 두 주가 작업에서 지수 게시를 분리해 `collect_indices.yml`이 같은 실행 그룹에서 최신 main을 받아 처리한다. `config/collectors.json`에 지수 12종·코인 7종 담당을 나눴다. 새 예약은 없다.
- 모바일 폭 390px에서 시총 대체 응답의 코스닥만 빼도 전체가 최신 날짜로 표시됐다. `tools/validate_data.py`가 두 시장의 보통주 50개·시총·종목·중복을 검사한다. 이전에 통과한 결손 자료를 차단하고 원격 역할의 기존 정상 파일을 보존했다. 운영 이력 7개 통과. 자동 게시 밖에서 브라우저가 직접 받는 비정상 응답은 이번 보호 범위 밖이다.
- `tools/app_icons.py`는 none 표시를 강제 갱신에서도 존중한다. 제외 앱 모의 검색 1회에서 0회. `tools/data_manifest.py`와 [연동 설명서](docs/DATA_API.md)에 국내·미국 순위 기준일을 구분했다. 국내 현재 12월 4일, 미국 23일, 화면은 23일 네이버 시총을 사용하고 수신 실패 시 4일로 돌아감을 확인했다.
- 로컬 검사 통과. 프로젝트 단위 시험 181개, actionlint 53개 워크플로, 셸 158개, JSON 17,091개와 참조 16,208개, 실적 계산·눈금, 17,079개 파일 지문과 공시 참조 5,456건 검증. Chromium 16탭 문제 0(영문 티커 주의 1), 장애 시험 40개 및 앱 카드 3종 4비율 48개 조합 문제 0. 미사용 빈 차트 103160 유지. 운영 Pages 파일 8개는 395a3e2f와 동일했다.
- 미실행 및 남은 일. 수동 수집·키 사용·운영 반영을 하지 않았다. 병합 후 실제 지수 작업 실행·게시와 운영 배포 확인 필요. 시총 V3 정기 실행, 153360 음수 배당 원공시, 12월 23일 임시 종가 확정은 별도 확인 대상이다. 새 러너의 실제 소요 시간은 미측정. 실기기와 전 종목 공시 원문 대조는 하지 않았다.
- 복구는 추가 변경 73183895, 05da22ec 순서로 되돌린다. 이미 새 자동 수집이 반영됐다면 최신 관측 이력과 데이터는 보존하고 코드만 되돌린 뒤 목록을 재검증한다.

### 2026-12-24 · Codex · 금융 원천자료 확장 및 읽기 전용 연동 1차

- 브랜치 `feat/data-api-kr` · 기준 a4d68bf1. 워크플로 범위가 커서 PR 검토 대상으로 분리했다. 사용자 화면, 기존 데이터 파일, 필수 호출 예산과 일정은 유지했다. 관세청 중복 확인 1회를 재사용하고 평문 전송과 응답 일부 출력을 막았다. DART 키 일부와 인증 오류 본문도 출력하지 않는다.
- [연동 설명서](docs/DATA_API.md), [조사·계측 보고서](docs/DATA_AUDIT.md), [manifest](data/metadata/manifest.json), 공시 원본 포인터 및 SHA-256 목록을 추가했다. 28개 기존 작업에 main 전용 계수·확장 필드 전달을 더하고, 별도 data_api.yml이 15:25·00:25 KST에 검증하고 변경분만 게시하도록 했다. 기존 자료 17,078개와 참조 색인을 열었다. 신규 금융 원천 5종은 아직 수집 전이다.
- 시험 172개, YAML 52개·셸 158개, JSON 17,091개(기존 미사용 빈 차트 103160), 실적 계산, 변경 전후 16탭 문제 0·영문 티커 주의 1, 브라우저 장애 시험 40개, 파일 지문 17,079개와 공시 참조 5,442개 원본 대조 통과. 임시 Git 경로 위반·충돌과 정상 게시 확인. 보관 원가로 구성한 응답 및 임시 ZIP에서 금액 보존 확인. 같은 프로세스의 재무제표 두 요청이 한 번으로 줄고 기존 현금 분석기에 독립 복사본 전달. 원시 인증 응답 보관본이 없어 전체 공급자 원문 비교는 미실시했다. 화면 변경이 없어 추가 그림·비율 순회 생략.
- 신규 수동 수집·운영 배포·실제 산출물 업로드는 하지 않았다. 7일·30일은 확인 가능한 실행의 부분 계수다. 실행 강제 취소·미계측 작업, 작업 간 정정 확인 캐시, 실시간 중앙 예산 예약, 과거 누락분의 장기 보충, 정정 및 효력 시각은 미완료다. 첫 실수집과 권리 확인 전 선택 호출은 0회 유지. 병합 후 사용량·보류 항목·페이지 배포를 점검한다.
- 복구는 411a24d1의 코드·워크플로·안내서 변경을 되돌리고 이미 쌓인 자료는 보존한다. 데이터 변경과 충돌하면 자동 복구하지 않는다. 병합 전에는 PR을 닫으면 운영 영향이 없다.

### 2026-12-28 · Claude · 와이즈앱 뷰티/건강 앱(26년 11월) 건너뜀 (정기 작업)

- main 직접. 글 21762의 그림 5장은 업종별 사용자 수(3개년 11월)와 뷰티·비대면 진료 앱 연령대 비중뿐이라 사용자 TOP15·사용시간 순위가 없다. latest.json·apps.json 변경 없음, seen.json 21762 → skip.
- 점검: `site_check.js` appusers·apptime·apppercap 문제 0.
- 복구: 이 날 'wiseapp' 커밋을 `git revert`.

### 2026-12-24 · Claude · 와이즈앱 업무용 AI 앱(26년 9월) 추가 (정기 작업)

- main 직접. 글 21101(오픈애즈 contsId=21101)의 '주요 업무용 AI 앱 사용자 TOP15'(만 명) 15개를 `data/wiseapp/latest.json` items.ai 에 넣었다. 사용시간 순위는 없어(총 실행횟수 표만 있음) latest 는 entertain 그대로. seen.json 21101 → done.
- 검산: 본문 숫자 10개(챗GPT 2,470 … 캔바 120)와 성장률 표의 사용자 수(익시오 58·제미나이 노트북 54·슬랙 53 등) 모두 일치, 내림차순 확인.
- apps.json 에 한글 이름 15개 추가(기존 영문 로고 5개 재사용). '앱 아이콘 받기' 2회 실행: 그록은 개발사를 X Corp 로 고쳐 받음. 에이닷은 앱스토어에서 '에이닷올'이 골라져 표의 아이콘과 달라 로고를 지우고 none + 검색어 제거.
- 점검: `site_check.js` appusers·apptime·apppercap 문제 0.
- 남은 일: `tools/app_icons.py` 가 `none: true` 를 건너뛰지 않는다(에이닷·제타 로고가 다시 받아짐) — 고칠지 사용자 확인 필요.
- 복구: 이 날 'wiseapp'·'에이닷' 커밋을 `git revert`.

### 2026-12-24 · Codex · 공개 전 정규장 요청과 대기열의 이전 자료 사용 방지

- fix/actions-retry-1224, 기준 55b8dfe4. GitHub main에서 12월 21일 UTC부터 점검 시점까지 실패한 19건의 단계·로그를 읽었다. 게시 충돌 4건, 실행 중 코드 변경 4건, MKTX 최종일 후퇴·INFQ 연도 누락 방어 6건, 정규장 공개 전 요청 2건, Pages 503 두 건, 목록 검사 1건이었다. MKTX·INFQ와 목록 검사는 기존 후속 수정 및 [해외 차트](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51320099996)·[해외 실적](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51448075784)·[프로젝트](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51342759039) 성공 확인. Pages 설정은 [배포 성공](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51463150079) 후 홈과 주가·흐름·수익률 HTML 동일, 개발 안내·작업 일지·실행 경로 문서 HTTP 200 확인.
- [금융위 주식시세](https://www.data.go.kr/data/15094808/openapi.do)의 다음 영업일 오후 1시 이후 제공 기준을 krx_close.py에서 확인한다. [03:56 빈 응답](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51412638876)과 [05:34 시간 초과](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51428318643)의 같은 날짜 조건을 재현했다. 수정 후 공개 전 요청 0회, 이전 일자는 계속 조회. 주말과 확인된 휴장일은 건너뛰며 미등록 휴일·공개 지연은 여전히 외부 응답을 확인한다. 공개 후 전체 수신 실패는 오류로 유지한다.
- [국내 종가](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51365284921)와 [흐름](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51209058243)의 동시 변경을 확인했다. collect_anchor_kr·collect_flow·collect_chart_us·collect_prices는 main 예약·수동 작업이 대기한 뒤 시작할 때 최신 main을 받는다. push와 타 브랜치는 기존 커밋을 따른다. [미국 일봉과 연간 작업의 충돌](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50970072136)에 대비해 tools/refresh_chart_base.py가 sync_nc 직전 새 월봉·수익률을 대조한다. 기존 종목과 기준 월봉을 보존하고 새 종목의 일봉·주봉이 같은 검사에서 통과해 안전하게 전진할 때만 두 파일의 새 기준을 사용한다. 게시 단계의 원본 보호와 충돌 검사는 유지한다.
- tools/test_action_timing.py·test_collection_quality.py·test_market_recovery.py·test_publish_data.py 및 docs/workflows.md 갱신. 임시 Git 원격에서 정상 전진, 중복, 로컬 수정·한쪽 파일 불일치·월봉·종목·차트·코드 변경 보류 확인. 보관본 7d688c5c 전후의 두 파일로 구버전 2개가 0개로 줄고 로컬 차트 보존. 55b8dfe4에서 추가된 21개 월봉을 재검증하고, collect_chart_us.py에서 분리한 동일 검사를 보관 차트 1,699개에 적용해 일봉·주봉 변동 0개를 확인했다. 213cc835→d3f13ef1의 과거 조합은 당시 SOXL 검산이 맞지 않아 차단, 최신 조합은 통과했다.
- 프로젝트 시험 153개, 워크플로 51개·셸 155개, 데이터 JSON 17,073개, 실적 검사와 브라우저 장애 시험 40개 통과. 주가·흐름·수익률·그때 샀다면 대표 화면 4비율 확인. 주가 첫 로딩 1:1·7:5·16:9는 15초를 넘긴 뒤 흐름 탭 다음에 같은 제한으로 재검사해 통과했다. 초기 로딩 시간 초과 원인은 미확정이다.
- 실제 외부 공급처 장애와 향후 정기 실행은 재현하지 않았다. 수동 수집, 키·알림·수집 일정·권한·자동 생성 자료·수익률 산식 변경 없음. 같은 자료의 실제 충돌이나 실행 중 수집 코드 변경은 중단될 수 있다. 복구는 git revert 11aa867e로 하고 이후 데이터와 기록은 보존한다.

### 2026-12-24 · Codex · Pages 문서 배포의 저장소 정보 의존 제거

- fix/actions-retry-1224, 기준 df3b4fb7. [실패 1](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51093211272)과 [실패 2](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51112466495)는 Jekyll 문서 처리 중 저장소 정보 API가 503을 반환했다. _config.yml에 제목과 설명, 기존 주소를 지정하고 Primer의 저장소 부가 정보 조회도 비활성화한다. Jekyll 자체와 기존 문서 경로는 유지한다.
- metadata 2.16.1의 제목·설명 기본 처리 및 Primer 0.6.0 템플릿 확인. 설정 구문과 로컬 메타데이터 시험 통과, 정적 HTML·JS·데이터는 변경하지 않았다. GitHub 서비스 장애 자체는 재현하지 못했다. 배포 후 실제 홈페이지와 문서 확인 예정. 복구는 git revert 605ae258.

### 2026-12-23 · Codex · 정규장 재수집과 국내 실적 공시 대조

- 브랜치 fix/kr-market-v3-1223, 기준 4e29b906. [재현 조건·근거·70개사 공시](docs/recovery-20261223.md). krx_close.py는 예비 수집에서 공식 파일만 고쳐 일봉·주봉·기준점이 뒤처지던 경로를 보완했다. 가격·일자·수정 기준을 확인한 부분만 동기화한다. collect_rank.py와 함께 수신 실패를 정상 변경 없음과 분리하고 포털 오류 코드를 선별했다.
- collect.py는 비교 분기와 누적을 구분하고 연결·별도 혼합 차감은 같은 범위의 후속 공시가 기존 누적과 일치하지 않으면 보류한다. check_health.py와 config/reviewed_sales.json은 근거가 있는 매출 차이만 안내로 구분한다. config/delisted_kr.json은 정리매매가 끝난 238500·474490의 마지막 거래일을 확인해 지연 표시를 정정한다. 기존 주가·수익률·실적 원본 수정 없음.
- tools/test_market_recovery.py 추가. 모의 1,501종목에서 공식 1,005원·차트 1,010원이던 현상이 수정 후 같은 1,005원으로 일치했다. 하이트진로홀딩스 보관 시세 10건도 공식값과 일치했다. 3,046개사 중 합계 차이 70곳의 매출과 공시 번호를 대조하고 420가지 변형을 모두 검출했다. V3 명세와 응답 재구성 종가 2,880건·순위 150행이 일치했다.
- check_project.py 146개 시험, validate_data.py JSON 17,071개, check_earnings.js, git diff --check 통과. 미사용 빈 차트 103160은 유지했다. site_check.js에서 국내 실적·순위·주가·수익률 대표 카드 4비율 16개 조합 문제 0개. 모의 관리 화면 320·390·768·1280px에서 공시 대조 70개·상장폐지 8개 안내와 가로 넘침 없음을 확인했다.
- 미실행은 실기기와 인증된 정기 수집이다. 키와 일정·워크플로는 바꾸지 않았고 수동 수집을 실행하지 않았다. V3 이전 HTTP 400의 상세 원인, 임시 12거래일과 국내 순위의 실제 수신, 정기 점검 파일 자동 반영은 이후 실행에서 확인한다. 153360의 과거 음수 배당은 공시값을 보존하고 검토 상태로 남겼다. 푸시 후 Pages와 GitHub 검사를 확인한다. 복구는 git revert 42344223로 하고 후속 자동 수집 내역과 일지는 보존한다.

### 2026-12-23 · Codex · 국내 주식시세 V3 전환과 순위 미리보기 보호

- 브랜치 fix/kr-market-v3-1223, 기준 2c14b826. [수집 기록, 가격 대조, 남은 확인](docs/market-v3-20261223.md). 국내 종가와 순위 요청에서 HTTP 400을 확인했다. krx_close.py와 collect_rank.py는 공식 V3 주소와 응답 검사를 공유한다. 불완전한 순위, 날짜 후퇴와 갱신일만 바뀌는 저장을 차단하고 미국 항목을 보존한다. check_health.py는 순위 파일 수정일 대신 국내 기준일을 읽는다. 같은 파일로 점검했을 때 정상에서 19일 지연으로 바뀌었다.
- rank.html의 1:1 미리보기는 수신 지연 시 제목만 나오는데 저장할 수 있었다. 같은 지연 조건에서 저장과 미리보기용 PNG 생성을 보류하고 자료가 오면 자동 복원한다. 3배 저장과 1배 미리보기를 분리했다. tools/check_reliability.js에 누락·연도 재선택 시험을 추가했다. tools/site_check.js는 연간수익률에 실제 종목을 선택하고, 제목과 가로로 분리된 기간을 겹침으로 세지 않는다. 겹침과 비겹침을 각각 재현했다.
- tools/test_kr_market_v3.py의 수정 전 재현은 6개 시험 중 하위 검사 포함 실패 10건·오류 1건, 수정 후 보강한 7개 모두 통과했다. 12월 4일 응답 재구성에서 종가 2,880개와 순위 150행 일치. check_project.py 137개 시험, validate_data.py JSON 17,071개, check_earnings.js, git diff --check 통과. 사용하지 않는 기존 빈 차트 103160은 보존했다.
- 확인한 화면은 연간수익률·주가·시총 순위의 대표 카드 4비율이다. 주가 1:1은 병행 검사 중 시간 초과 후 단독 3회 통과했다. 순위 PNG는 실제 다운로드 후 크기와 표시를 확인했다. 관리 화면은 모의 점검 결과로 320·390·768·1280px 가로 넘침이 없었다. 브라우저 장애 검사 40건 중 병행 실행에서 미국 실적·종목 검색 2건이 15초를 넘겼고, 같은 제한의 부분 재실행 8건에서 둘 다 통과했다. 순위 비율 전환 후 4:5의 그리기 기록이 비어 새로 연 동일 화면에서 재검사해 22개 글자와 3240×4050 저장을 확인했다.
- 실기기, 인증된 V3 응답과 향후 자동 게시 결과는 미검증이다. 수동 실행·키·자동 생성 자료·워크플로 변경 없음. 다음 정기 실행에서 12거래일의 임시본 교체와 순위 기준일, 관리 화면 업데이트를 따로 확인한다. 푸시 뒤 Pages 배포를 확인한다. 복구는 git revert 05cf6a2a로 진행하고 일지는 유지한다.

### 2026-12-23 · Codex · 승인된 인포그래픽 개선과 원화 정수 표기

- 사용자 승인에 따라 review/krw-next23의 e8464b70과 7966c687을 함께 반영한다. 아래 검토 기록의 디자인 대기는 해제됐다. 미리보기와 저장 분리, 배당 6종 여백 조정, 기업 재무 9장 추가, 즐겨찾기·기기별 저장 순서·최대 10장 묶음 저장을 포함한다.
- 원화 환산 실적만 표시 단계에서 정수로 반올림한다. 1억~10억 원 미만은 아마존과 메타의 1분 이익이 모두 2억 원으로 보이던 문제를 막기 위해 억·만 단위를 나눴다. 환율·이익률·국내 원화 원자료는 유지했다. 19시 30분 수집한 달러당 1,339.4원으로 028번 매출 540조·269조, 순이익 177조·81조 원을 검산했다. 145번의 분당 순이익도 원자료에서 별도 검산했다.
- 재검사에서 인포그래픽 화면 문제 0, 네 비율별 12장 문제 0. 기업 재무 153×4개 결과와 1분 카드 3종 최종 재검사에서 잘림·겹침 0. 환산 대상 93장의 소수점 금액 0, 다른 60장의 문구와 전체 비율 문구 동일. 320·390·768·1200px 보관함 및 ZIP 4장 확인. AI 목록은 별도 생성·비교 후 catalog.txt와 catalog.json의 153개 링크를 확인했다. 신규 9개와 제목 6개, 갱신 시각만 변경됐다.
- 프로젝트 130개 시험, 데이터 JSON 17,071개, 실적·투자·기업 재무와 git diff --check 통과. 단위 표시 보완 뒤 기업 재무와 실적 검사를 다시 실행했다. 기기 실측과 이후 정기 수집은 미확인이다. 실제 Pages는 푸시 후 배포 작업, 파일 및 390px 화면에서 확인한다. 원자료·키·워크플로 변경 없음.
- 복구는 7966c687, e8464b70 순서로 git revert 한다. 기록은 유지하고 복구 사유를 추가한다.

### 2026-12-23 · Codex · 비율 변경과 배당 카드, 원화 실적 및 보관함 검토본

- 대상은 f57d54a3 기준 로컬 review/krw-next23의 e8464b70. 공개된 [전후 시안](https://github.com/HEECHEOLDO/earnings-card2/tree/preview-krw-1223)은 그림 및 근거만 담은 별도 브랜치 b461380c다. 운영 반영과 Pages 확인은 사용자 승인 대기 중이다.
- card-ratio.js와 infographic-data.js에서 저장용 3배 PNG가 실패하면 원본까지 사라지는 현상을 재현했다. 인포그래픽과 돈의 흐름은 저장 버튼 대신 같은 그리기 함수를 1배로 호출하고 미리보기가 실패하면 원본과 재시도 단추를 표시한다. 공통 스크립트 참조 15개 화면의 버전을 맞췄다. infographic-draw2.js에서 배당 카드 6종의 제목 아래 여백을 줄였다. 4:5 연수 막대의 빈 공간은 각각 103→42, 109→48px이고 6종의 글자와 수치 목록은 동일하다.
- 기업 재무 144→153장. 큰 외화 실적은 최신 수집 매매기준율로 환산하고 시점 표시. 139번 목표는 1천억 원으로 제안. 기존 100달러 예시는 유지. 인포그래픽 보관함은 기기별 즐겨찾기, 저장 빈도와 기본 카드 최대 10장 ZIP을 지원한다. docs/finance-sources.html에 기준 기록.
- check_project.py 130개 시험 및 프로젝트 검사 통과. validate_data.py JSON 17,071개 문제 0, 미사용 빈 차트 103160 유지. check_earnings.js, check_finance_cards.js 153장, check_investment_cards.js 36장, check_reliability.js 38건, git diff --check 통과. site_check.js 공통 15탭 문제 0, guru 영문 티커 AAPL·GOOGL 주의 1. line_sweep.js 인포그래픽 4비율별 12장 문제 0. 기업 재무 612개 렌더링의 글자·이미지 경계와 겹침 검사 통과. 가로형을 작은 화면에서 보면 작은 글자 주의. 임시 브랜치 그림 10개와 출처표 1개 비로그인 HTTP 200 및 원본 일치.
- Chromium 390px에서 고해상도 인코딩 실패를 모의한 전후 및 빠른 비율 전환 확인. 배당 6종 × 4비율 저장 크기 확인. 회사명 간격 재조정 후 막대 재검사에서 8초 제한 1회 초과, 제한을 60초로 늘린 뒤 8건 통과. 보관함 320·390·768·1200px, 7:5 ZIP 4장 무결성 통과. 실제 iPhone Safari의 장애 원인과 대용량 저장 한계는 확인하지 못했다.
- 저장 공시·발표와 재무표 40개 항목 대조. 028번은 하루 중 수집분이 바뀌는 모의시험에서 환율 1,339.4→1,400원에 따라 매출 표시와 1:1 이미지가 갱신되고 이익률은 유지됐다. 향후 실제 수집은 미실행. 수집 코드와 원자료는 수정하지 않았다. 하이골드오션3호 음수 배당, 연간·분기 차이 10개와 재분류 60개, 유안타제16호스팩 거래정지, 정규장 임시 시세 12거래일은 구분해 유지한다.
- 복구는 반영 시 e8464b70을 git revert로 되돌리고 이 기록에 사유를 추가한다. 운영 반영 전이라 현재 복구할 배포분은 없다.

### 2026-12-23 승인된 기업 재무 8장과 수집 상태 화면 반영 · Codex

- 사용자 승인 후 `review/insights-1223`에서 main cf89b996과 재대조했다. 최근 수익률 자동 수집과 겹치는 파일·열린 PR은 없다. 아래 검토본 6d13cf5d를 그대로 적용하고 ab16789b에서 사이트로 생성한 catalog.txt·catalog.json의 실적 한 컷 8개 링크를 추가했다. 기존 136개 항목과 다른 탭의 목록 내용을 유지했다. 수집기·원자료·워크플로는 바꾸지 않았다.
- 기업 8곳의 저장 자료 40개를 보관한 SEC·기업 발표와 재무표로 재대조했다. 변경 10장의 표시 수치 37개를 별도 계산해 네 비율 148개 모두 일치했다. 기존과 같은 글꼴과 저장 해상도로 144장 × 4비율 모두 그려 글자·이미지 경계와 상호 겹침, 4:5 여백 이탈 0건을 확인했다. 변경 40개 출력 시각 검토. 16:9를 390px 폭으로 줄이면 기준일이 작아지는 한계가 있어 승인한 크기를 유지했다.
- 프로젝트 시험 130개, JSON 17,071개·참조 16,204개, 실적·재무·투자 검사와 공백 검사 통과. 미사용 빈 차트 103160은 유지했다. site_check 16탭 문제 0·포트폴리오 영문 티커 주의 1, line_sweep 네 비율 각 6장 문제 0, 브라우저 오류 대응 시험 37개 통과. AI 목록 144개 주소·제목·중복 대조 통과.
- 배포 직전 기록이다. 배포 후 Pages와 공개 파일, 저장 동작은 별도 확인한다. 실기기와 미래 실적 자동 수집은 검사하지 않았다. 검토본의 주의 2개는 점검 당시 기록이다. 복구 시 목록 ab16789b와 기능 6d13cf5d만 순서대로 되돌리고 이후 자동 수집은 보존한다.

### 2026-12-23 기업 재무 실적 한 컷·수집 상태 검토본 · Codex

- 로컬 `review/insights-1223`에서 main cf89b996과 재대조했다. 관련 열린 PR 없음. 운영 배포 전 디자인 검토용으로 [별도 자료](https://github.com/HEECHEOLDO/earnings-card2/tree/preview-insights-1223)만 공개했다. 운영 코드·원자료·수집 일정은 유지했다.
- 6d13cf5d에서 infographic.html의 기업 재무 136장을 144장으로 확장했다. 금융 카드 두 스크립트에서 127·128번의 숫자를 유지한 채 비교 순서와 달력을 바꾸고 137~144번에 공통 결산연도·분기 선택을 추가했다. docs/finance-sources.html에 산식·사진 출처, tools/check_finance_cards.js에 결산·분기 갱신 및 누락 시험을 추가했다. status.html은 업데이트 목록 앞에 상태 집계·필터·검색·공시 요약을 넣었다.
- 8개사 40개 수치를 기존 SEC·회사 발표 저장본과 재무표에 단위·정밀도를 맞춰 대조했다. 재무표는 같은 공시 기반이다. 프로젝트 130개 시험, 실적, 투자 36개, 재무 144장, 공백 검사 통과. 데이터 JSON 17,071개·참조 16,204개 문제 0개, 미사용 빈 차트 103160 한 개는 유지했다.
- Chromium에서 site_check infographic 문제 0개. 네 비율 576개 캔버스와 line_sweep의 대상 지정만 확장한 외부 사본으로 바뀐 10장 4비율 저장 경로 검사에서 빈 화면·겹침 문제 0개. 기본 PNG 육안 확인. 상태 화면 320·390·768·1200px 검색·필터·초기화 및 지연·실패 등 9개 시나리오 통과. PDF 14쪽 렌더링과 공개 파일 9개 비로그인 응답·바이트 확인.
- 14시 49분의 주의 2건은 당시 점검 결과이며 이후 정정 미포함. 실기기·다음 정기 갱신 및 운영 Pages는 미검증이다. 디자인 승인 후 최신 main에서 다시 대조해야 한다. 검토본 복구는 `git revert 6d13cf5d`, 자료 철회는 임시 브랜치에서 57abba3c만 되돌린다.

### 2026-12-23 비상장 실적 복구와 종가·손익 흐름 누락 방지 · Codex

- 로컬 `review/remaining-20261223`에서 최신 main be45afd5와 대조했다. 열린 PR 없음. 기존 검토 커밋 1bc915e0에 이어 작업했고 main·Pages·키·일정은 그대로다. [원문·기간·계산법·한계](docs/regular-close-20261223.md).
- 70afdda4는 비상장 8개사 자료와 collect_audit.py, 실적 공통 JS와 비상장 표·CSV, 캐시 버전, 검증 도구를 수정했다. DART 17건으로 재구성해 파일 전체 비교 통과. 첫 결산 5건은 실제 기간을 표시하고 매출 성장률 기초에서 제외했다. 누락 검사는 8건 모두 자동 차단하며 유지했다. 정정 후 같은 접수번호로 모의 수집한 8건의 연도·금액·출처 유지. 빈 당기 칸에서 전기 100만원이 당기로 들어가는 모의 오류를 수정했고 보관 원문 49건의 기존 파싱 결과는 유지했다.
- 556371b3은 krx_close.py에서 대규모 누락을 보류하고 검토표 재대조 도구를 추가했다. 258거래일 소급 검사 보류 0건. cac186b6은 tools/publish_data.py에서 손익 흐름 게시 후보 코드를 남긴다. 임시 Git 원격에서 충돌·실패 및 원본 보존을 시험했다.
- 프로젝트 시험 130개, JSON 17,071개·참조 16,204개 문제 0. 실적 계산, 기업 재무 136장·투자 36개, 공백 검사 통과. Chromium 16탭 문제 0·기존 영문 티커 주의 1. 첫 결산 추가 후 비상장 탭 재검사, 8개사 4비율 32장 충돌·빈 화면 0, CSV 8개·매출 CAGR 일치. 첫 화면 시험에서 잘못 지정한 기간 선택자를 수정해 기본 전체 기간으로 재실행했다.
- 실기기와 실제 정기 실행·배포는 미검증이다. 수동 실행하지 않았다. 정규장 12거래일 임시본, 574건 공식 대기·132건 추가 확인. 하이골드오션3호 배당·24개사 주봉·과거 실패한 77개 파일의 전체 목록은 근거 부족으로 유지했다. 복구는 해당 변경만 `git revert cac186b6`, `git revert 556371b3`, `git revert 70afdda4` 순으로 선택한다.

### 2026-12-23 정규장 가격·연간 수익률·배당 공시 재검증 · Codex

- 로컬 검토본. main fa4a2033에서 시작해 환율 파일만 추가된 be45afd5까지 대조했다. [기준과 공시 원문](docs/regular-close-20261223.md) · [706개사 대조표](docs/regular-close-20261223.csv). 자동 실행을 수동으로 시작하지 않았고 키·일정·디자인은 유지했다.
- krx_close.py는 시간외 변동에 따른 서로 다른 가격 비율을 수정배율로 오인하는 문제, 장중가·전일가 처리, 임시본 교체와 오류 종류 기록을 개선했다. collect_prices.py는 공식 기초·기말과 같은 단위의 월봉·차트가 있는 경우에 정규장 수익률을 대조한다. collect.py와 data/011280.json은 배당 결정과 차기 비교표로 확인한 2016년 시가배당률만 정정했다.
- 기초 가격 세 곳 일치 606개사 중 원문 재생에서 불일치 574건이 0건으로 줄었다. 기말까지 검증한 574개사의 일봉 복리와 가격 비율 일치. 수익률 60개 일치, 514개 차이, 132개 추가 확인. 12거래일 원본이 없어 수익률과 차트를 대량 변경하지 않았다. 기말 원본을 가정한 558건 모의시험에서 557건 일치, 053800은 10%p 초과로 보류했다. 새 정기 수집·배포는 확인 전이다.
- 프로젝트 127개 시험, JSON 17,071개·참조 16,204개, 실적·기업 재무 136장·투자 36개, 변경 공백 검사 통과. Chromium 모의 화면 16개 탭 문제 0, 기존 영문 티커 주의 1. 배당 정정 후 관련 탭 3개 재검사와 태림포장 전후 4비율, 주가 4비율 표본 문제 0. 실제 기기는 미실행했다.
- 비상장 8개사 전후 각 32장 비교는 운영본과 분리했다. 누락 방지 검사와 티맵모빌리티 가로형 2건 겹침 경고로 보류했다. 하이골드오션3호의 음수 배당, 과거 주봉 24개사, 손익 흐름 실패 당시 전체 파일 목록은 미확정이다. 손익 흐름 3,980개 파일을 확인하고 로그에서 수치 확인이 가능한 37개사를 대조했다.
- 복구할 때 수집기는 00983942, 태림포장 정정은 fd4130ff를 각각 되돌린다. 이후 자동 갱신 자료는 보존한다.

### 2026-12-23 국내 종가 누락과 연간 수익률 정정 · Codex

- main 4d87cf50 기준. [원문과 산식](docs/price-recovery-20261223.md) · [2,612개사 전후 대조표](docs/price-recovery-20261223.csv). 최근 자동 수집 2회에서 과거 가격 급변 때문에 최근 일봉까지 빠지는 현상을 재현했다. collect_anchor.py는 과거 보류 구간을 유지하면서 정규장 자료와 일치하는 새 일봉만 순차적으로 연장한다. krx_close.py는 임시 시장 파일에서 뒤늦게 복구된 종목만 보충한다.
- 26개사 12월 21·22일 일봉 52개와 주봉 26개 추가, 기준점 22개 정정, 임시 시장 두 파일 각 26개 보충. 선도전기·진코스텍의 잘못 환산된 일봉 335개와 주봉 899개 복원. 연간 수익률은 두 회사와 유진스팩10호만 수정했다. returns.html은 국내 로고 목록에 없는 파일 요청을 생략한다. 세 종목 4비율 재저장 시 문구·수치·크기가 같고 누락 요청이 없었다.
- tools/test_price_tail.py 6개 포함 프로젝트 시험 120개, 데이터 JSON 17,071개·참조 16,204개, 실적·재무 136장·투자 36개, 장애 재현 37개, 변경 공백 검사 통과. 미사용 빈 차트 103160은 유지했다. site_check 16개 탭 문제 0, 투자자 카드 영문 티커 주의 1. 주가 line_sweep 4비율 각 3장 문제 0. 실제 기기는 미실행했고 390px Chromium의 저장 캔버스로 주가·등락·연간 수익률 전후 각 220장 검사에서 빈 화면·겹침 0건이었다.
- 추가 실행에서 종목 선택 전 수익률·매수 화면의 대기 시간 초과는 선택 후 해소했다. 유진스팩10호 로고 404는 수정 후 사라졌다. 4대5 미리보기의 제목 겹침 자동 경고 2개는 제목 오른쪽 623px, 우측 문구 왼쪽 756px 이상으로 분리된 것을 좌표와 저장 이미지로 확인했다. 검사기나 디자인은 바꾸지 않았다.
- 기존 2,612개사 중 1,901개 일치, 차이 706개와 거래정지 중 일봉 미확보 5개 보류. 정규장 원본 12거래일 대기. 과거 가격 단절이 남은 24개사는 장기 순위를 소급 변경하지 않았다. 수집 수동 실행은 하지 않아 다음 정기 게시와 임시 자료의 공식 교체는 미검증이다. 국내 음수 배당 2개사와 실적 기준 차이는 기존 검토를 유지한다.
- 복구 시 191aa9b1을 되돌리되 후속 자동 갱신분은 보존한다. 이 일지 항목은 별도 커밋이다.

### 2026-12-23 국내 수익률·결산·배당·비상장 및 손익 흐름 점검 · Codex

- main 기준 0a8b95ce, 열린 PR과 같은 파일 변경 없음. [7단계 결과·공시 링크·가격 CSV](docs/quality-20261223.md). 비상장 탭은 한국경제신문 6개 연도, 비케이알과 투썸플레이스 각 1개 연도의 빈 금액을 원문과 다음 비교표에서 재생성했다. 기존 숫자나 기간을 삭제하지 않았다.
- collect_audit.py와 collect_unlisted.py에서 원화·연결 구분·비교표·접수번호를 대조하고 외화와 전기 오인 후보를 보류한다. tools/data_audit.py는 결산일 경과, 연도 공백, 30배 초과 하락, 공란과 0을 구분한다. --report 및 --json으로 전체 후보를 저장할 수 있다.
- 11개사 16개 연도 공시 쌍 재생, 390px Chromium 모의 화면에서 동일 종목 전후 각 44장 확인. 기존 행 제거가 필요한 8개사는 financial_issue 누락 경고로 제외했다. 이 중 티맵모빌리티 복구안 7대5·16대9는 선과 2,835 겹침도 확인했다. 적용 3개사 12장 별도 재검사와 비상장 site_check·line_sweep 4비율 문제 0. 실기기는 미실행했다.
- 프로젝트 114개 시험(신규 7개), JSON 17,071개와 참조 16,204개 문제 0, 실적·재무 카드 136장·투자 카드 36개, 변경 공백 검사 통과. 손익 흐름 3,980개 목록 대조 및 실패 로그에서 식별한 37개 운영 파일 일치. 당시 77개 전체 목록은 미확보했다.
- 국내 수익률 690건은 네이버와 Yahoo 종가를 대조했으나 기준 차이와 임시일이 있어 유지했다. 매출 변동 36쌍 중 1쌍 단위 보류. 분기 경과 131개사 중 후속 분기·반기 공시 22곳은 법인·표 확인 필요. 원문 근거가 부족한 연도는 채우지 않았다. 수집 수동 실행 없이 다음 자동 실행에서 실제 게시와 정규장 원본을 확인해야 한다.
- 복구는 a9e08ff4를 되돌리고 후속 자동 갱신분은 보존한다. 점검 근거 문서는 별도 커밋이다.

### 2026-12-23 국내 정규장·흐름·배당·수익률·실적 검증과 복구 상태 · Codex

- 검토 브랜치 `codex/collection-guard-1223`에 수집기와 자동화 변경을 분리했다. 작업 중 올라온 해외 주가·수익률 갱신 7d688c5c를 유지했다. 운영 화면 수정 7d450411은 [Pages](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51221924004) 성공 뒤 운영 파일 4개를 대조했다. 390px 모바일 모의 화면에서 반도체 8사 PNG 4비율 다운로드와 해상도를 확인했다.
- krx_close.py와 collect_anchor_kr.yml은 임시일 재시도, flow_cum.yml은 일반 수집과 공통 잠금을 적용했다. collect.py는 음수 주당배당금과 수익률을 보류한다. collect_prices.py는 종가 불일치 때 정규장 원본과 제2 공급자, 차트를 확인한다. data_checks.py와 tools/data_audit.py의 회계연도 기준을 통일했다. tools/watchdog.py·check_health.py·health.yml은 실행 조회 실패와 미실행, 실패 후 성공을 구분한다. 기존 일정과 키는 그대로다.
- [공시와 종가 근거](docs/collection-review-20261223.md). 10사의 1~3분기 30개와 연매출 10개는 공시와 일치한다. 4분기 9개 일치, 롤링스톤은 범위가 달라 보류. 468760은 12월 22일 기존 -0.47%에서 +0.24%로 원문 재생 검증했다. 1개 종목만 달라진 결과를 별도 보관하고 자동 생성 파일은 커밋에서 제외했다.
- 프로젝트 시험 107개(신규 7개 포함), 7d688c5c 기준 JSON 17,071개·참조 16,204개, 실적·재무 136장·투자 36개, git diff --check 통과. 화면 변경 검증 때 장애 모의 37개 통과. 실기기·실시간 수집은 미실행했다. 수동 실행 없이 병합 후 정기 작업으로 12거래일의 정규장 원본 도착과 차트 재반영, 흐름 파일 77개 보류분, 수익률 게시와 상태 갱신을 확인해야 한다.
- 복구는 일반 병합 시 3d47db39만 되돌린다. 압축 병합이면 해당 병합 커밋을 되돌린다. 후속 자동 수집 자료는 보존하고 별도로 대조한다.

### 2026-12-23 반도체 시총 카드 복구와 국내 배당 표시 검증 · Codex

- 사용자 승인 재무 카드 배포는 f304662e 직후 시장 이벤트 갱신 2c8a8a8a에 포함됐다. [Pages 성공](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51219760990) 및 운영 페이지에서 기업 재무 010번 PNG 4비율 다운로드 확인. 390px 모바일 모의 환경이며 실물 기기는 미검사.
- 12월 22일 미국 시총표에서 LRCX가 상위 60개에서 빠진 뒤 chipcaps가 그려지지 않았다. 고정 8사·빅테크 7사는 같은 파일의 종목 자료를 함께 확인한다. 한쪽 순위에서 사라져도 유지하며 값이 다르거나 두 곳에 모두 없으면 보류한다. 2,249.5억 달러는 같은 기준일 stocks와 us_only의 값이며 두 독립 출처로 세지 않았다.
- 국내 2016년 153360 음수 주당배당금과 011280·153360 음수 배당수익률은 실적 표시에서 보류한다. 결측과 실제 0, 적자 기업의 음수 배당성향을 구별한다. 153360 미보유 로고의 404를 재현하고 목록으로 누락 요청을 방지했다. 원자료와 키는 유지했다.
- 격리한 화면 변경본에서 프로젝트 100개 시험, JSON 17,070개·참조 16,203개, 실적·투자 36개·재무 136장 검사 통과. site_check의 로고 오류 1건은 동일 종목 재실행에서 해소했다. 반도체 영문 티커는 표시 유지. line_sweep 국내 실적 각 비율 6장, 시총 비교 각 비율 2장 문제 0. 011280·153360 연간·배당 16개 렌더링 검사와 축소 이미지 육안 확인. 실물 기기와 모든 회사의 수치는 미검증.
- main 코드 7d450411만 되돌리면 된다. 자동 수집 중 코드 충돌을 피하도록 수집기와 워크플로는 별도 검토한다.

### 2026-12-23 기업 재무 가로형·정사각형 배치와 수집 점검 · Codex

- main d4f9076c 기반 로컬 변경 cecd29bf. 기업 재무 136장만 가로 저장에서 왼쪽에 제목과 기준일, 오른쪽에 차트를 배치한다. 7:5에서 차트와 글자 10%, 16:9에서 35% 확대. 짧은 제목은 열 너비에 맞춰 별도 조정한다. 1:1은 기준일만 복원했다. 4:5 배치, 수치, 다른 카드 유지. infographic-data.js의 가로 지원 목록, assets/scripts/infographic-finance-draw.js 및 공유 파일을 읽는 infographic.html, flow.html 버전 갱신.
- 010번 같은 자료 전후 저장본은 preview-finance-1223의 65830dbc mobile/layout-{11,75,169}.jpg. 익명 다운로드 후 원본 대조 통과. 4:5 010번은 전후 PNG 완전 일치. 136장×4비율의 2배 프레임과 3배 렌더링에서 빈 그림, 글자·굵은 선, 사진·로고·막대와 글자 위치, 가장자리 검사 이상 0. 136장 모두 4:5 측정 좌표와 표시값 유지, 정사각형 기준일 확인. 본문 글자와 수치 변화 0. 4비율 line_sweep 각 6장 문제 0, 제목 보완 후 가로형 재검사. site_check 인포그래픽·돈의 흐름 및 개별 카드 통과. 브라우저 모의 폭 320·390·768·1440px 검색·이동·저장 확인. 실기기와 사용자 임의 편집, 544장 개별 육안 검사는 미실시.
- 프로젝트 시험 100개, 실적·기업 재무 계산, JSON 17,070개와 참조 16,203개 통과. 기존 비활성 빈 차트 103160 제외. 수집·데이터 변경 없음. 수동 실행 없음. 수집 점검은 아래 기준 시점의 저장본과 Actions 로그에 한정한다.
- 국내 흐름 작업 51209058243의 KR 작업은 77파일 로컬 커밋 후 동시 수정으로 게시 중단. 누적 작업 51209250747이 07348849로 갱신한 경로와 로그의 8개가 겹친다. 동시 실행 그룹 통합과 보류된 자료 재검사 권장. 기존 흐름 3,980개 코드·기간 일치. 51085158576은 12월 7일 자료 요청 URLError 이후 정규장 종가 신규 0일, 7~22일의 12거래일이 임시 자료다. 정규장 원자료 재시도와 대체값 표시를 분리할 것.
- 국내 연매출 차이 95건 중 25건은 결산월을 맞추면 해소, 60건은 재분류 포함, 10건은 원문 대조 필요. 2016년 153360의 음수 주당배당금과 음수 수익률, 011280 음수 배당수익률을 확인했다. 모의 음수가 수집기를 통과하며 실적 화면용 배열에도 남는다. 배당성향과 구별해 원문 확인 전 격리 권장. 468760은 2025-12-30 종가가 네이버 2,130원, 보관 정규장과 Yahoo 2,115원으로 달라 조정 기준 확인 필요. 2026-12-22는 두 공급자 2,120원. 임의 교정하지 않았다.
- 전후 시안 승인 완료. 최신 main 40b23c30의 수집·목록 갱신 보존. 게시 뒤 Pages 확인 예정. 배포 시 복구는 코드 커밋 cecd29bf만 git revert하고 후속 수집 이력은 유지한다.

### 2026-12-23 기업 재무 인포그래픽 136장 · Codex

- 사용자 승인 시안 374db64b를 main의 인포그래픽에 연결했다. 실적 데이터와 수집 흐름은 그대로 두고 재무 목록·그림은 assets/scripts/infographic-finance*.js로 분리했다. 기존 인포그래픽 종류 165개에 기업 재무 한 종류와 선택지 136개를 추가했다. 한꺼번에 그림을 불러오지 않고 선택한 카드만 그린다. 추천 12장부터 13개 주제 선택, 이전·다음, 회사·티커·번호 검색, 제목 편집, PNG 저장과 개별 주소를 제공한다. AI 목록은 생성 결과 중 기업 재무 항목만 가져왔다. 돈의 흐름은 공유 스크립트 버전만 올렸다.
- 승인본의 단색 바탕과 두 줄 제목, 작은 햄버거, 차트 아래 설명 생략을 유지했다. 큰 출력에서 배경 질감 때문에 10번 4:5 PNG가 9.9MiB였던 것을 단색으로 598KiB까지 줄였다. 사진 2개는 투명 PNG로 축소하고 출처와 이용 조건을 적었다. [자료·이용 조건](docs/finance-sources.html)과 [최초 대조표](docs/finance-check-20261223.csv)를 참고한다.
- 주기적으로 바뀌는 77장은 기업별 자료에서 전년도와 함께 확인되는 최신 공통 연도를 사용한다. 특정 사건·연도·분기에 맞춘 59장은 기간을 고정하고 같은 기간의 정정 자료만 다시 계산한다. 기존 수집 자료로 계산한 136장의 제목과 본문 표시값 모두 승인본과 일치했다. 10번 단독 조회에서 발견한 순위 함수 참조 오류를 고치고 단독 열기·저장을 재검사했다.
- 단색 카드에서 8×8 표본이 선·글자를 놓치는 문제는 빈 화면 후보에만 본문 48줄을 재검사해 보완했다. 같은 544개 프레임에서 빈 화면 판정 90→0, 글자 개수 동일, 겹침 0. 제목만 있는 카드와 가는 막대가 있는 카드의 회귀 검사도 통과했다.
- 프로젝트 100개 시험, JSON 17,070개와 참조 16,203개(미사용 103160은 별도), 실적·투자·기업 재무 계산, 결측·중복·통화·기간·신규 연도 모의 검사 통과. 병렬 검사 중 수집 장애 모의 호출 횟수가 한 번 11회로 나와 단독 및 프로젝트 전체 재실행에서 12회로 통과했다. 수집 코드는 수정하지 않았다.
- Chromium에서 변경 전 인포그래픽, 변경 후 기본·001·010·128·돈의 흐름 화면 문제 0. 휴대폰·태블릿·데스크톱 폭 320·390·768·1440px 가로 넘침 0. 주제·카드 선택과 검색·이동·제목 복원 및 010번 4비율 PNG 저장 확인. 최종본 line_sweep은 각 비율 4장씩, 별도 CardRatio 프레임과 동일 검사기로 136장×4비율 전수 점검했다. 배경 변경 전의 가로·정사각 고해상도 일괄 저장 검사는 중복이라 중단했다.
- 공통 장애·동작 시험 37개 중 36개는 첫 실행 통과, us.html은 병렬 검사 중 15초 초과 후 동일 조건 단독 재실행 통과. 모바일·태블릿은 브라우저 모의 환경이다. 실물 기기와 다음 결산 자료의 실제 유입은 미검증이다. 77장의 결산 갱신은 자료가 모두 갖춰진 뒤 확인한다. 별도 수집·예약·키 변경은 하지 않았다.
- 열린 PR 없음. 검사 중 도착한 연간 수익률 수집 4706c159의 두 파일을 그대로 받아 데이터 검증과 재무 시안 대조를 다시 통과했다. 복구는 코드 4d3f6a8e만 git revert하고 후속 수집 내역은 보존한다.

### 2026-12-22 시세·수익률 연결 및 자동 게시·화면 검증 보강 · Codex

- 사용자 승인으로 main 직접 반영. 작업 중 연간 수익률 정기 수집 `e9c74595`의 79종목 변경과 겹쳐 해당 두 파일은 최신 main 그대로 유지했다. COST 연장분이 검토본과 동일하다. 열린 PR 0개. 코드 `68dccd39`, 데이터 `da7801ae`. [변경 근거와 확장 절차](docs/data-review.md)를 참고한다.
- 시세 자료의 종목·통화·월봉 기준일·종가 연결과 같은 해 연장 수익률을 검사한다. 변경되지 않은 짝 파일도 Git 게시 후보에서 대조한다. 국내 작업의 미국 차트 쓰기를 막았다. 수집 경로와 화면 영향을 조회하는 `tools/trace_data.py`를 추가했다.
- 일반 공급처 장애에도 거래소 전용 조회를 분리했다. COST 기준일 종가 962.08 → 989.11 USD, 12월 18일 21.26% → 21일 20.04%로 갱신. SPCX 21일 151.77 USD 추가. 원문을 오프라인에서 재생하고 동기화 결과가 COST 한 종목만 바꾸는지 확인했다. IP·MSCI의 조정 기준, SPCX 6월 16일 차이는 미확정이다.
- 주가·등락에서 MSFT 선택 후 늦은 AAPL 342.01이 덮어쓰던 경우 458.76 유지. 월간 대체 자료의 하루 등락 계산 차단. 미국 장기 순위는 일봉과 집계일이 다른 556개에 실제 집계일을 쓰고 역전 1개(CCZ)는 장기 순위를 보류한다. 매수·연간 수익률에서 배당 반영 범위와 가격 기준일을 구분한다.
- SEC 티커는 체크아웃 시각 대신 조회 성공 여부로 선택한다. 보관 10,438행과 원본 10,314행 대조, 13F 숫자는 유지했다. 로고 목록 국내 +173/−6, 미국 +86/−3, 스크리닝 대상 국내 116개 누락 해소. PNG 8,050개 검사. 국내 로고 월요일 10:17 KST 및 미국 수동 작업에서 목록을 함께 검사한다. 수집 일정 변경 없음.
- 프로젝트 검사 100개 통과. HTML 21개, Python 223개, JS 48개(인라인 포함), 워크플로 51개·작업 53개. JSON 17,064개와 참조 16,201개 구조 문제 0, 미사용 103160은 구문만 검사. 해외 월봉 618개 및 같은 해 연장 597건 일치. 임시 Git에서 충돌·한쪽만 변경·잘못된 목록 게시 차단 및 실제 후보 2종 검증. 게시 권한 단독 5,167개, 공동 11,892개, 미지정 5개는 문서에 구분.
- 실적·투자 카드 계산 통과. Chromium 16개 탭 문제 0, 13F 영문 티커 경고 1개. 최신 자동 수집분으로 16개 탭과 장애 검사 재실행. 장애 대응 37개 통과. 주가 4비율 각 2개 검사, 주가·등락 1년/3년·수익률·매수 5사례 4비율 이미지 확인. 4:5 수익률 제목 영역과 등락 전환 전 텍스트 중복 경고는 실제 그림에서 겹치지 않았다.
- 기존 키 선택 코드와 연간 수집 워크플로 동일성 확인. 키와 Secrets 변경 없음. 후속 작업은 다음 정기 실행의 실제 게시 및 운영 파일 확인이다. 실기기, 전체 원천·휴장·기업행동, 로고별 상표 대조, 실제 정기 수집 결과는 배포 전 확인 불가. 원본 보호를 위해 수동 수집하지 않았다.
- 복구 시 데이터 `da7801ae`와 코드 `68dccd39` 순으로 해당 변경만 되돌린다. 후속 수집분과 기존 키 설정을 보존한다.

### 2026-12-22 국내외 실적 결산월·계정 검산과 CSV 저장 복구 · Codex

- 사용자 승인으로 main 직접 반영. 원본 `72518c0e` 이후 `bd955018`까지 수집된 환율·해외 주가 등은 그대로 유지했다. 수정 경로 중복 및 열린 PR 없음. [변경 수치와 공시 근거](docs/earnings-review-20261222.md).
- `collect_us.py`, `data_checks.py`, 미국 14종목, `us.html`, `vs.html`에서 결산 전환기와 비교 열을 분리하고 타사 재무제표와 대체 손익을 제외했다. 기존 차이 39건 중 수치 15건 교정, 대체 손익 7건 제거, 17건 유지. 확정되지 않은 영업이익은 선 그래프와 CSV에서 0으로 만들지 않는다.
- `collect.py`와 국내 두 종목 데이터를 정리했다. 현대약품은 11월 결산으로 정정했으며 순이익 2.6억 원 차이는 미확정이다. 기존 국내 237건 금액 유지. 별도로 아시아종묘의 9월 연간과 12월 단기 결산을 분리하고 2026년 분기 위치를 복구했다. DART 일부 요청이 503으로 실패해 9월 재무상태 금액은 비우고 12월 원래 값은 전환기 자료로 보존했다.
- `card-ratio.js`에서 미리보기 중 PNG만 가로챈다. 호출 HTML과 템플릿의 버전 갱신. 국내·미국·비상장 탭에서 1:1 전환 직후 CSV 클릭 시 기존에는 PNG가 내려왔고 수정 후 세 탭 모두 CSV 본문과 정사각형 미리보기를 확인했다.
- 프로젝트 테스트 89개, JSON 17,064개와 참조 16,201개(미사용 빈 차트 103160 별도), 실적·투자 카드 계산, 장애 대응 35건, diff 검사 통과. 로컬 Chromium 16탭 문제 0, 투자자 영문 티커 주의 1. 최신 수집 후 16탭 재검사 문제 0, 미국 표본 4비율 추가 검사 12장 문제 0. 미국 14·국내 2종목 연간·분기 × 4비율 128개 확인. 수정 전 11종목 88개와 대조. 별도 선 그래프·결산 표기 회귀 각 16개 확인.
- SEC 보관 자료 25종목 재현. 미국 43개 연간 합계 검산 중 37개 동일, 6개는 반올림 차이 0.1백만 달러. 교정된 16종목의 반복 저장은 통과. 기존 데이터에서 첫 전환은 보호 검사 12종목 보류(대체 손익 결측 8, FDX·FERG·154030 분기 이동 3, SCI 100배 초과 1). 이전 기간 값과 공시를 별도로 확인했으며 보호 규칙은 유지했다.
- 최초 전환 12건은 기존 보호 검사에서 계속 보류된다. 공시 대조를 마친 검토본과 16개 파일이 동일하고, SEC 25종목 재현 결과도 직전과 동일했다. 아시아종묘 2026년 금액 보존·분기 재배치와 단기 결산 분리를 재검산했다. 16개 파일에서 각 최신 분기를 제거한 음성 시험은 16건 모두 차단했다. 정기 자동 게시의 보호 검사에는 예외를 추가하지 않았다.
- [실제 수집 및 게시](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50991433558/job/157422694661)에서 1,686종목 중 1,672건 성공, 14건 실패 후 정규장 종가 2건 추가. [예비 실행](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51000760285)은 건너뛰었다. bd955018의 일봉 목록 1,698종목 중 1,674종목은 12/21까지 확인했다. 나머지는 대상 밖 21, AES 수집 종료, MKTX·SPCX 최신일 미도달. 수집 대상이나 차트 목록에 없는 10개는 별도 검토. 실행 실패 합계와 중복 집계하지 않는다.
- `sync_nc.py`를 수집 전 자료와 게시 일봉으로 임시 폴더에서 재현했다. 536건 갱신, 기준가 차이로 COST·IP·MSCI 3건 보류, 게시된 월봉·수익률 데이터와 일치. 미국 수익률 연결식 540건 일치, 59건 미대조. 과거 월봉 9,752건 일치, 15건은 반올림 범위. 국내 2,612건은 12/22 같은 날 일봉이 아직 없다.
- `2c24c387`의 [프로젝트 검사](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51002338560)와 [Pages 배포](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51002336362) 성공. 운영 HTML 15개·공통 JS 1개·실적 JSON 16개 모두 커밋과 바이트 단위 일치. 미확정 실적, 아시아종묘 9월 재무상태표와 다음 정기 수집 확인 필요. 실기기 미검사. 수동 실행하지 않았다. 코드는 `git revert 3866a8db`로 복구하되, 이후 자동 수집이 겹치면 해당 변경만 분리해 복구한다.

### 2026-12-22 종가·수익률 검산 및 수집 중 누락 방지 · Codex

- 사용자 승인으로 main 직접 반영. 검토본 기준 `bcb65e23` 이후 `d3f13ef1`까지 수집된 미국 34개 추가와 해외 매수 기준가 등 유지. 열린 PR 0건. 화면 디자인과 워크플로 변경 없음. 복구 시 `git revert ced06990`을 사용하고 이후 수집분과 겹치면 최신 자료를 보존하면서 해당 종목만 병합한다.
- 2025-12-30 공공데이터포털 종가와 병합 공시, 네이버 일봉·Yahoo 종가를 종목별로 대조. 국내는 배당 제외, 원화. 빅텐츠 12/22 거래정지 중 [기준가](https://polling.finance.naver.com/api/realtime/domestic/stock/210120) 유지([정지 공시](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261008900935), 신규 체결 아님) 2,345 ÷ (1,154 × 2.5) − 1 = −18.72%, 솔루믹스 12/8 기준 6 ÷ (190 × 2.5) − 1 = −98.74%, 신한제12호스팩 11/17 기준 2,095 ÷ 2,100 − 1 = −0.24%. `data/returns.json` verified에 출처와 산식 입력값 기록. 앞 두 회사 차트와 매수 기준점도 수정. [빅텐츠 변경상장](https://m.stock.naver.com/api/stock/210120/disclosure/108125649), [솔루믹스 기준가](https://m.stock.naver.com/api/stock/238500/disclosure/1638870), [스팩 상장폐지](https://m.stock.naver.com/api/stock/474660/disclosure/180936335). 빅텐츠 2025-03-04 이전은 정규장 원자료가 없어 기존 수정주가를 거래 재개 전일 기준 2,325/1,991로 환산. 과거 모든 날짜를 거래소와 대조한 것은 아니다.
- `krx_close.py` 및 `fix_close.py`에서 차트로 만든 12/7~18 임시값을 거래소 확정 종가로 재사용하지 않게 함. 정상 응답 여부·날짜·중복·페이지 누락·종가 검사. `verified_actions.json`에 솔루믹스 병합 추가. 원문 기준일과 단위가 다른 컴투스는 미수정.
- [AES 합병 공시](https://www.sec.gov/Archives/edgar/data/874761/000114036126046489/ef20086798_8k.htm)와 [시세](https://query1.finance.yahoo.com/v8/finance/chart/AES?range=2y&interval=1d)로 상장 종료와 가격 확인. 9월 28일 $260으로 끝난 15행을 [기존 이력](https://github.com/HEECHEOLDO/earnings-card2/blob/463df373/data/chart/us/AES.json) 274행으로 복구. 최종 12월 1일 $15.04. 미국 종가를 연장할 때 `sync_nc.py`에서 기준 수익률을 사용해 반올림 누적 제거. AES +8.69→+8.70%, SOXL +7.77→+7.78%, SOXX +48.42→+48.43%. ETF 두 개는 Nasdaq·Yahoo의 기준일과 12/18 달러 종가 대조. 분배금 재투자 실적 전수 검증은 아님.
- [MKTX 일봉 후퇴](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50936457160), [INFQ 2024년 누락](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50936482229)으로 전체 게시 중단. `collect_chart_us.py`·`collect_us.py`·`collect_us_ifrs.py`에서 개별 누락 시 보류하고 최종 게시 검사는 유지. SEC companyfacts 9개사 재생 시 INFQ만 보류, 나머지 8개 통과. INFQ 합병 전후 10-K·10-Q 비교 범위와 기존 재무상태표는 추가 검토. [손익 흐름 실행](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50936467895)은 미국 게시 뒤 국내 동시 변경으로 보류, 충돌 정책 유지.
- [정기 실행](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50963384050/job/157331036770)에서 국내 자료를 게시했으나 해외 종가 조회가 시간 초과. `collect_prices.py`는 응답이 계속 없으면 대체 출처로 전환하고 완료한 40종목 단위로 저장. 심볼·통화·기준일·마감 여부를 확인하고 장중 국내 시세는 한국시간 15:40 전까지 보류. `tools/test_data_checks.py`의 병합 시험은 실제 실행 시각과 독립되도록 마감일 고정. Nasdaq 응답 지연과 빈 결과, 정상 대체 응답을 모의한 599종목 시험(1.8초)에서 갱신 0→599건. 별도 중간 중단 시험으로 완료 묶음 보존 확인. 실제 공급처 성능은 다음 정기 수집에서 확인해야 한다.
- `tools/test_collection_replay.py` 10건 포함 프로젝트 79건, JSON 17,056개·참조 16,193개(미사용 빈 차트 103160 별도), 변경 데이터 5파일 전후 검사, 실적 계산·투자 카드·diff 검사 통과. 미국 연결식 540건 일치, 59건 미대조. 월봉 대조 9,752건 일치, 15건 추가 확인. 장중에 이미 게시된 국내 12/22 기준 2,689건을 일괄 덮어쓰지 않았다. 국내 수익률 2,612건은 같은 날짜 일봉이 없어 마감 자료 수집 뒤 재대조가 필요하다. 이전 검토본의 실적 4,987건 중 연간·분기 합계 차이 276행도 재분류 여부 등 확인 필요.
- 로컬 Chromium·Chart.js·Noto Sans KR 모의 카드 16탭 문제 0, 주의 1(영문 티커). 11조건 × 4비율 PNG 44개 저장, 빈 그림·스크립트 오류 0. 4:5 수익률 제목 경고는 저장 그림에서 좌우 분리 확인. SOXL·신한제12호스팩 로고 누락. 실제 기기는 없어 미검사. 중복 수집을 피하기 위해 워크플로 수동 실행 없이 보관 응답과 모의 자료로 검증. Pages는 푸시 후 확인.

### 2026-12-22 목돈·환율·은퇴 인포그래픽 3종 시안 적용 · Codex

- 사용자 승인으로 main 직접 반영. 6730d829에서 시작했고 관련 변경이나 열린 PR은 없었다. `assets/scripts/infographic-studies.js`의 37·41·57번과 `infographic.html`의 캐시 버전만 변경했다. 카드 수와 제목, 자료·산식·기간, 공통 안전 영역은 유지했다.
- 37번은 다섯 요약 막대 대신 37개 적립 구간 전체와 월 납입액 중앙값을 표시한다. 41번은 156개월을 연도별로 배열해 손익이 바뀐 달을 색으로 표시한다. 57번은 두 인출 모의실험의 잔액 차이를 그래프 위에 표시한다. 기존 `data/infographic-studies.json`의 행을 재검산해 월 346,816원, 21+12=33개월, 70,195,095원(약 7,020만 원)을 확인했다.
- 로컬 Chromium과 Noto Sans KR로 기본 4:5 미리보기 PNG 3개가 승인본과 바이트 단위로 일치했다. `site_check.js infographic` 문제·주의·미확인 0건. `line_sweep.js`로 goalmonth·fxflip·retireorder 각각 4:5·1:1·7:5·16:9 검사 문제 0건. 실제 내려받기 12개 해상도와 글자·그림 배치를 확인했다.
- 프로젝트·데이터 검사(JSON 17,047개, 참조 16,184개, 기존 미사용 빈 차트 103160 제외), 실적 및 투자 카드 검사 통과. 실제 휴대폰 및 인스타그램 앱은 접근할 수 없어 브라우저로 검사했다. 데이터 수집 변경이 없어 수동 실행은 하지 않았다. 별도 미완료 작업은 없고 복구는 `git revert c2e52354`.

### 2026-12-22 국내 병합·감자 4건과 작은 화면의 편집기 잘림 수정 · Codex

- 사용자 승인으로 main 직접 반영. 083844ce의 최근 시장·비상장 수집과 열린 PR을 확인했다. 복구는 `git revert ac764549`. 이후 자동 수집이 같은 JSON을 변경했다면 최신 기준일과 타 종목을 보존해 충돌을 해결한다.
- `verified_actions.json`에 DART·네이버·Yahoo 근거를 추가했다. `data_checks.py`와 `collect_prices.py`는 재개일 종가가 병합 직전의 정확한 배수가 아닌 경우도 확인된 경계만 조정한다. 최근 병합부터 적용하며 검증한 월말 기준이 불분명하면 기존 값을 유지한다. 일봉과 월봉은 중복 보정을 시험했다.
- 배당 제외, 원화, 2026-12-21 정규장 기준. 전년 말 KRX 종가 × 공시 배수와 Yahoo 종가·한국투자증권 12/22 기준가·네이버 장전 전일 종가를 대조했다. 003060은 1,054/7,785로 +105.39 → −86.46%, 007460은 1,331/10,455로 +92.97 → −87.27%, 012170은 3,100/8,455로 +83.32 → −63.34%. 앞 두 종목 네이버 월봉 종가는 1,066원·1,345원으로 정규장과 구별했다. 아센디오는 [2025년 10대 1 감자](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20250113000362)도 확인해 2025년 +333.59 → −56.64% (1,691/3,900). [한국투자증권 코스피 마스터](https://new.real.download.dws.co.kr/common/master/kospi_code.mst.zip)는 일별 갱신 자료다.
- 보관한 원문으로 수집기 전후 재현. 세 종목의 20년 일봉 각 4,943행, 7개 기간씩 매수일·종가와 월말 경계 대조, 차트 저장 방어 검사 통과. `data/returns.json` 3,654개와 `data/anchor.json` 2,614개 중 각 세 종목, 해당 `data/chart/kr/` 세 파일만 변경했다. 2026년 연간값과 차트 일봉 재계산이 소수 둘째 자리까지 일치한다. `tools/test_data_checks.py` 10개, 프로젝트 검사(화면 21, Python 217, JS 48, 워크플로 51), 데이터 검사(JSON 17,047개·참조 16,184개, 미사용 빈 차트 103160 제외), 실적·투자 카드 검사 통과.
- `assets/styles/mobile-card.css`와 price·holders·moves·flow HTML에서 428px 미만 편집기만 조정했다. 같은 Chromium에서 6탭 × 14폭 재현, 페이지 가로 초과 16 → 0. 390px에서 카드 폭 372px 그대로, 320px에서 304px. 국내·해외 실적은 재현되지 않아 유지했다. 캔버스와 저장 크기, 인스타그램 안전 영역은 유지했다.
- 로컬 Chromium·Noto Sans KR·Chart.js로 카드 16탭 문제 0(투자자 탭의 AAPL·GOOGL 영어 표기 주의), 상태·AI 목록 확인. 최종 차트 반영 뒤 관련 4탭 재점검 문제 0. 세 종목 수익률과 편집기 네 곳에서 4비율 PNG 28개 저장 확인. 수익률 4:5 제목 영역 경고는 저장본에서 오른쪽 날짜·연평균과 제목이 분리된 것을 확인했다. 인포그래픽 37·41·57의 비교 시안은 로컬에서만 4비율 검사, 미게시.
- 최신 파일 일관성 점검에서 국내 수익률 3,089개 중 같은 날짜로 비교 가능 2,596개. 원천 종가·기업행위·기존 차트 기준이 다른 컴투스·빅텐츠·솔루믹스·신한제12호스팩 네 곳은 보류. 국내 실적 합 차이 10개·재분류 등 60개도 별도 검토 대상이다. 상태 화면의 12/21 검사 기록은 유지했다. [시장 이벤트 수집](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50918364257)은 공모주 56곳·대조 보류 14곳, 공모가 파일 변화 없음. 실제 모바일 기기와 모든 종목·설정 조합은 미검사. 다음 정기 수집의 후속 기준일 확인이 필요해 수동 실행하지 않았다.

### 2026-12-22 공모가·미국 결산, 인스타그램 안전 영역, 인포그래픽 24종과 전 탭 확인 · Codex

- 사용자 승인으로 main 직접 반영. 별도 작업 폴더에서 2037ef2c로 시작해 자동 수집 0474f18e를 통합했다. 열린 PR과 겹친 파일은 없었다. 복구는 코드 커밋 `5f7ec113`만 git revert 대상으로 삼고 후속 수집이 같은 파일을 바꿨다면 최신 종목·기준일을 보존해 병합한다.
- `collect_market.py`와 `data/market/ipo.json`에서 희망가가 재사용되던 47곳을 고쳤다. KRX KIND 표의 상장일·회사명·첫 종가를 맞춰 매번 다시 받고 기준일 역행, 누락, 중복, 열 변경 시 이전 파일을 유지한다. 기존 55곳과 950260 신규 1곳 모두 DART 확정 공시와 일치했다. 12월 21일 종가 56개가 다음 날 한국투자증권 기준가와 일치했다. 수정공모가 0인 3곳은 수익률에서 제외하고 미연결 14곳은 별도 보류했다. 비교 대상 53곳 중 7곳이 상승했다.
- `collect_us.py`는 연간 공시에서 실제 회계 기간을 구하고 다른 분기말·최근 12개월을 제외한다. SEC companyfacts 동일 원문으로 8개사 연간 80행·분기 80행을 수정 전후 재생했다. MSFT·NVDA 각 4개, AMZN 1개 연간 값만 변경했다. 각사 공시와 대조하고 해당 연도 자산 등식과 네 분기가 있는 경우 분기 합계를 확인했다. 전 미국 기업의 원문 재수집은 하지 않았다.
- `card-ratio.js`, `price.js`, `holders.js`, `infographic-draw.js`와 호출 HTML에 승인된 4:5 글자 여백을 적용했다. 주주 현황 하단 108px, 추이·등락 15px 등 이전 초과를 해소했다. 165종과 일반 14개 대표 화면에서 6,332개 텍스트 경계를 측정해 좌우 100px·상하 135px 밖 0개. 화면·이미지 크기 유지. 인포그래픽과 돈의 흐름 초기 경제지표 27개, 대주주 지분 5개 미제공 파일 요청은 목록으로 예방했다. 수집 자체가 막힌 관세청·FRED 자료는 미복구다.
- `assets/scripts/infographic-studies.js` 등으로 목돈·환율·업종·배분·기업·은퇴 24종을 추가했다. 검증 기간 고정, 관측 계산 12개·과거 모의 10개·가상 2개다. `python3 -I tools/studies/build.py`로 699행을 다시 계산해 비교한다. 출처·단위·기준은 `tools/studies/sources.csv`와 `data/infographic-studies.json`에 있다. 실시간 시세로 연장하지 않는다. AI용 목록 141→165종, 기존 수집분 미국 목록 1,497→1,502개 동기화.
- `tools/check_project.py` 통과(화면 21, Python 217, JS 48, 워크플로 51), `tools/validate_data.py` JSON 17,047개·참조 16,184개 문제 0개(미사용 빈 차트 103160 별도). 실적 계산, 기존 투자 36종, 수집 회귀 4건, 장애 검사 32건, git diff --check 통과. `site_check.js` 16화면 문제 0, 종목 기호 AAPL·GOOGL 주의 1. 경제지표 요청 수정 후 두 탭, 최신 국내 수집 통합 후 index·screen·infographic 및 데이터 검사 재통과.
- 로컬 Chromium·Noto Sans KR·Chart.js 모의 검사. 18화면 × 11폭, 주요 15탭 × 4비율과 버블 기본형 PNG 61개 저장. 삼성전자 수익률 제목 경고는 저장본에서 좌우 분리, 시총 입력란은 접힌 상태를 중복 검출했다. 인포그래픽 기본 165개 빈 카드·오류·누락 요청 0개, 검색과 목록 이름 일치. `line_sweep.js` 신규 24개 및 기존 13개 조건 각각 4비율 문제 0개. 실제 기기·전 종목·전 선택지·인스타 앱의 개별 UI는 미검사.
- 남은 일은 편집기 가로 초과(주주·추이·등락·흐름 320~390px, 국내·해외 실적 320px)와 국내 권리변동 후속 조치다. 이번 승인은 카드 안전선이며 편집기 배치는 유지했다. 13곳 검증 중 003060·007460·012170은 DART 15대1·15대1·5대1 반영 시 두 종가 경로 모두 저장 수익률과 부호가 반대다. 검증 범위라 원본 수익률은 보존했다. 210120은 기준일 차이, 238500은 자료 부족. 첫 재개일 시세가 단순 배수가 아닌 사례와 이미 조정된 월봉의 이중 보정 방지를 함께 시험한 뒤 별도 반영한다. 원격 수집을 수동 실행하지 않았다.

### 2026-12-22 PNG 첫 저장 누락과 해상도 파일명 정정 · Codex

- main 0e8d66f7에서 따로 검사했다. 연간 수익률에서 종목 선택 전 1대1로 바꾸면 빈 미리보기가 저장을 시도했다. 삼성전자 자료를 불러와 처음 저장하면 이미지가 미리보기에만 쓰였다. 포트폴리오에서 내역을 비운 경우와 그때 샀다면에서 종목을 하나만 남긴 경우도 재현했다. returns.html, guru.html, buy.html에서 기존 저장 요건을 충족할 때만 PNG 버튼을 활성화한다. 세 화면의 입력을 복구하면 첫 클릭에서 PNG 한 개가 저장된다.
- 위 세 탭과 index.html, us.html, unlisted.html은 저장 파일명에 실제 캔버스 크기를 사용한다. 여섯 탭 네 비율의 24건 중 파일명과 해상도 불일치 18건 → 0건. 그리는 방식과 금융 데이터는 그대로다. 배경 질감이 임의로 생성되어 이미지 바이트는 다르다. 동일 입력으로 축소한 전후 사진의 밝기 차이가 32단계 이상인 픽셀은 없었다.
- tools/check_reliability.js에 빈 입력과 첫 다운로드 시험 추가. 최초 단독 시험은 수정 전 버튼 상태에서 실패했고 첫 수정에서는 1대1 파일명이 3240x4050으로 남아 실패했다. 파일명 수정 후 전체 회귀 32건 통과. 프로젝트, 데이터(JSON 17,046개), 실적 계산, 투자 카드 36개, git diff --check 통과. Chromium site_check 16화면과 수정 6탭 문제 0, 포트폴리오 티커 주의 1. 별도 인포그래픽 line_sweep 4비율 각 16장 문제 0. 삼성전자 연간 수익률 4대5에서 자동 검사상 제목과 기간·연평균 두 경고는 실제 좌표와 PNG로 확인했다. 왼쪽 제목 끝 529px, 오른쪽 문구 시작 737px로 떨어져 있었다.
- 실기기와 모든 종목·옵션 조합은 미검사다. 휴대폰 폭 초과 네 화면은 디자인 승인 전이라 로컬 시안만 남겼다. 미국 5개 종목의 AI 목록 시차는 로컬 재생성으로 해소됐고 다음 정기 게시 확인이 필요하다. 데이터 원본과 수집기, 디자인, 신규 카드는 변경하지 않았다. 복구는 git revert cbf64cb5로 해당 변경만 되돌린다.

### 2026-12-22 날짜 시험에서 목록 응답 충돌 제거 · Codex

- e7d805a5의 [원격 검사](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50859516788/job/156977318279)에서 새 날짜 시험이 진행 중인 목록 화면을 교체한 직후 catalog.txt가 도착해 이미 없어진 요소에 쓰려 했다. 목록 자체의 검사는 유지하고 tools/check_reliability.js의 날짜 시험만 새 빈 페이지에서 실행한다. 사이트 코드와 금융 데이터는 그대로다.
- 같은 Chromium에서 catalog.txt를 250ms 지연하고 응답 후 예외까지 확인했다. 변경 전 두 시험 중 한 건 실패, 변경 후 세 차례 모두 두 건 통과. 전체 회귀 29건, 프로젝트·데이터·실적·투자 검사와 git diff --check 통과. site_check 16탭 문제 0, 티커 주의 1. 이번 변경은 시험 파일에만 한정되어 같은 사이트 파일의 직전 네 비율 결과(각 5장 문제 0)를 유지했고 비율별 그림과 실기기는 다시 검사하지 않았다.
- 복구는 git revert 438214cb. 자동 수집과 관련 없는 시험 파일이어도 원격 검사 결과를 확인한다. 모바일 시안과 공모가·결산 기간 검토는 별도다.

### 2026-12-22 인포그래픽 상단 개수와 검색 목록 일치 · Codex

- 앞선 보합·검사기 변경 b830cffb까지 포함한 main에서 검색과 AI 목록은 141종인데 상단은 146종으로 표시했다. 다른 탭 전용 항목과 자료 부족으로 목록에서 제외된 항목도 센 탓이다. infographic-data.js에서 검색과 같은 노출 기준으로 세고 경제 지표 색인이 늦게 도착하면 다시 센다. 공유 스크립트를 호출하는 인포그래픽·돈의 흐름 HTML의 버전을 올렸다.
- 같은 390px Chromium과 같은 자료·지표 색인 지연 조건에서 상단 146종 → 141종, 검색 141종과 돈의 흐름 3,969곳은 그대로였다. 실제 검색 항목 수를 비교하는 시험 추가 후 회귀 29건 통과. 프로젝트·데이터·실적·투자 검사와 git diff --check 통과. site_check 16탭 문제 0, 종목 기호 주의 1. line_sweep에서 증시 지도 옵션 3개와 공모주 2종을 4비율로 검사해 문제 0.
- 카드 그리기와 원자료, 배치는 변경하지 않았다. 실제 기기·전체 선택지 조합은 미검사다. 원천 수집과 모바일 폭 문제는 앞선 항목에서 분리한 검토 대상으로 남겼다. 복구는 git revert 667e3fea로 이 변경만 되돌린다.

### 2026-12-22 공모주 보합 판정 통일과 화면 검사 날짜 오독 수정 · Codex

- 최근 투자 카드 추가와 빛과전자·SPCX 정정 이후 기본 화면을 검사했다. 시총 자동 갱신 `cf73483c`까지 합쳤다. `infographic-data.js`의 공모주 성적표·공모주 1년은 정수로 반올림해 0이 되는 표기에서 +를 뺐다. 타임라인의 상승 집계는 현재가가 공모가를 넘은 경우로 통일했다. 두 HTML의 로딩 버전만 갱신했다. 같은 저장 입력에서 +0% → 0%, 타임라인 내부 요약 12곳 → 11곳. 이를 실제 투자 성과로 검증한 것은 아니다.
- `tools/site_check.js`가 시총 월 표시와 다음 순위 1을 합쳐 12월 1일로 읽거나 등락 순위의 급락일을 가장 늦은 날로 읽었다. 텍스트 경계와 두 자리 연도·달력 유효성을 검사한다. 기준일이 표시된 두 카드의 기본 비율에서 모두 12월 21일을 확인했다. 날짜가 빠진 1대1에는 기준일을 추정하지 않는다. `tools/check_reliability.js`에 날짜와 보합 입력 회귀 시험을 추가했다.
- 같은 입력·글꼴의 로컬 Chromium 전후 4화면×4비율 비교와 공모주 PNG 육안 확인. 회귀 시험 28건 중 수정 전 2건 실패 → 수정 후 0건. 프로젝트·데이터(17,041개, 참조 16,179개)·실적·투자 36장·게시·목록·탭 생성·git diff --check 통과. 최신 시총 수신 후 프로젝트·데이터·실적·투자와 site_check 16탭(문제 0, 티커 주의 1), line_sweep 두 카드 4비율(문제 0)을 다시 확인했다.
- 별도 원자료 문제. 저장 기준 2026-12-18의 55곳 중 47곳에서 [KRX KIND](https://kind.krx.co.kr/listinvstg/pubprcCmpStkprcByIssue.do?method=pubprcCmpStkprcByIssueMain)와 각사 발행조건확정 신고서가 일치하고 저장 공모가와 달랐다. 예를 들어 [멜콘](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260929000191)은 10,700원 → 확정액 12,300원. 공모가 재수집 및 캐시 정정은 별도 검토가 필요하다. 임시 종가 전량 검증은 정규장 원자료 부족으로 미완료. 이번 변경에서 금융 데이터·수집기·워크플로·디자인은 건드리지 않았다. 실제 기기와 모든 옵션은 시험하지 않았다. 좁은 화면 네 탭의 폭 초과는 시안 검토 대상이다.
- 복구는 `git revert 0d32590e`로 이 변경만 되돌린다. 이후 자동 수집을 보존한다.

### 2026-12-22 빛과전자 두 해의 1분기 공시 기간 정정 · Codex

- main `7a20d15f`에서 국내 실적·비교 카드가 읽는 `data/069540.json`만 기존 저장 검사로 재생성했다. 과거 자료의 2025·2026년 1분기 매출·영업이익·순이익이 [2025년 보고서](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20250513000653)의 전기·당기와 각각 같았다. [2026년 정정공시](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260605000645)의 전기·당기로 복구하고 연결 기준을 표시했다. 두 해 모두 1분기라 연간·누적·최근 분기·수집일과 수집 산식은 유지했다.
- 억원 단위로 2025년 (38.1, −23.7, −24.9) → (84.6, −22.6, −19.9), 2026년 (84.6, −22.6, −19.9) → (70.7, −17.2, −33.0). 두 해 모두 [반기](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260814002282) 누적에서 2분기 단독 차감, [3분기](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261116001755) 누적에서 2·3분기 차감 결과가 원 단위 일치했다. 2026년 [네이버증권](https://m.stock.naver.com/api/stock/069540/finance/quarter)도 억원 반올림 일치. 2025년 분기 매출 합 271.2 → 317.7억원으로 연간과 일치. 2026년 9개월 공시 매출 144.0억원은 분기별 반올림 합 144.1억원과 구별한다.
- 프로젝트·데이터 검사(JSON 17,041개, 참조 16,179개)·실적·투자 카드 검사와 git diff --check 통과. 로컬 Chromium에서 site_check 국내 실적·비교·스크리닝·돈의 흐름 문제 0건. 같은 빛과전자 최근 10분기와 오이솔루션 대비 8분기 매출을 4개 비율로 전후 비교했다. 저장 미리보기 대기 후 16:9 재검사 포함 최종 16장 빈 그림·글자 겹침 0건, PNG 육안 확인. 기존 공시 비교열 144개 매출과 영업이익도 재대조했다.
- 실물 기기와 다음 자동 수집은 미검증이다. 수동 실행 없이 다음 전체 수집 때 정정공시가 유지되는지 확인한다. 별개로 MSFT·NVDA의 결산일과 AMZN의 연간 순이익 기간 선택은 공통 산식 검토가 필요해 보류했다. 복구는 `git revert cb2a489c`로 하되 이후 신규 공시는 보존한다.

### 2026-12-22 스페이스X 정규장 일봉·주봉 검증 · Codex

- main `f3b79aaa`에서 점검 중 자동 현금 자료 `12ca22c1`을 병합했다. 최근 투자 인포그래픽 및 Claude의 비상장사 작업과 겹치지 않는다. 원본의 CNBC 일봉에 상장 전 3개, 주말 27개와 미국 휴장일 3개가 섞여 주가 추이·등락 순위의 기준과 수익률이 달라졌다.
- [Nasdaq SPCX](https://api.nasdaq.com/api/quote/SPCX/historical?assetclass=stocks&fromdate=2026-06-12&limit=9999)와 [Yahoo Finance](https://query1.finance.yahoo.com/v8/finance/chart/SPCX?range=1y&interval=1d&events=div%2Csplits)의 2026-06-12~12-18 거래일 132개가 일치했다. 기존 종가와 거래소 종가는 저장 반올림 기준 전부 일치했다. Yahoo와 6월 16일, 12월 8일 가격 차이는 유지·기록했다. 12월 8일 Nasdaq 값은 135.125달러다.
- `collect_chart_us.py`는 SPCX에 한해 나스닥 주식 이력을 사용한다. 다른 출처의 꼬리와 옛 ETF 기록이 다시 붙지 않도록 했다. 거래소 응답 실패 시 이전 파일을 보존한다. 기존 생성기로 저장한 `data/chart/us/SPCX.json`은 165일에서 132일로 바뀌었고 주봉 28개를 각 주의 마지막 거래일로 대조했다. 최근 종가는 12월 19일 154.59달러에서 12월 18일 154달러가 되었다. 수익률 산식·워크플로 변경 없음.
- `tools/test_stock_sessions.py` 3건, `check_project.py`, `validate_data.py`(JSON 17,041·참조 16,179개), `check_earnings.js`, `check_investment_cards.js`, `git diff --cached --check` 통과. `site_check.js` 기본 탭과 SPCX price·moves 전후 및 저장 비율 45·11·75·169에서 최종 문제 0건, PNG 육안 확인. 75·169 동시 검사 시간 초과 후 개별 재검사 통과. 등락 순위 날짜 주의는 순위에 오른 날짜다.
- 실기기와 다음 운영 수집은 미검증이다. 로컬 Chromium과 저장한 거래소 응답을 사용했다. 수동 워크플로 실행 없이 다음 정기 실행에서 거래소의 응답 여부를 확인한다. 복구는 `git revert ccbe46ce`로 하되 그 뒤 수집된 거래일은 보존한다.

### 2026-12-21 인포그래픽 투자 카드 36장과 검색·저장 검증 · Codex

- main `6de531cf`에서 시작해 승인받은 6개 묶음 36장을 인포그래픽에 추가했다. 기존 105장의 ID와 주소는 유지했다. Claude의 비상장사·로고 변경은 보존했다.
- `infographic.html`, `infographic-data.js`, `assets/scripts/infographic-invest*.js`에서 기존 검색·편집·저장 기능을 연결하고 계산과 그림을 분리했다. `flow.html`은 공유 JS 버전만 올렸다. 달력에 빈 첫 주가 생기며 11월 말 수치가 날짜와 겹친 문제와 360px에서 편집 영역이 40px 넘치던 문제를 해결했다.
- `tools/build_catalog.js`로 AI용 목록 141장과 연결 목록을 재생성했다. 기존 자동 수집분에 맞춰 비상장 439개와 돈의 흐름 3,969개가 포함되었다. 수집기·원본 자료·워크플로 변경 없음. 기준일, 단위와 계산은 [투자 카드 안내](docs/investment-cards.md)에 기록했다.
- `check_project.py` 통과(화면 21, Python 214, JS 47, 워크플로 51). `validate_data.py` JSON 17,041개·참조 16,179개 문제 0, 기존 미사용 빈 차트 103160은 유지했다. `check_earnings.js`와 `check_investment_cards.js` 실자료·결측·환율·낙폭·12개월 달력 통과. `git diff --cached --check` 통과.
- Chromium과 로컬 Noto Sans KR로 `site_check.js infographic flow` 문제 0, `line_sweep.js` 4개 비율 144건 문제 0. 시안 36장 글자·숫자 일치, 대표 PNG 9장 육안 확인, 360·390·768·1024·1440px 가로 넘침 0. 검색·제목 편집·초기화 통과. 글 전용 catalog는 공통 검사에서 그림 없음으로 표시돼 DOM 링크 36개와 JSON·텍스트 목록을 따로 확인했다.
- 실기기 Safari는 이 환경에 없어 미검증이다. 기존 저장 자료를 재사용해 모든 종목의 원천을 새로 독립 수집하지 않았다. 미국 과거 시총은 상장폐지 누락 가능성이 있는 표본이다. 남은 확인은 Pages 게시 결과와 공개 URL이다. 추가 기획은 배포 범위에서 제외했다.
- 복구는 `git revert 57552e41`로 해당 변경만 되돌린다. 이후 목록이 자동 갱신됐다면 최신 수집 내역을 유지한 채 목록을 다시 생성한다.

### 2026-12-21 국내 외화 공시 환산 및 누적 기간 구분 · Codex

- main `56b46b1b`에서 시작해 직전 원격 변경이 없음을 확인했다. Claude의 비상장사와 로고는 유지했다. 사용자가 검증을 통과한 수정만 반영하도록 요청했다. 이번 반영에 디자인 시안은 포함하지 않았다.
- `172d71ae`의 [공시별 근거](docs/earnings-check-20261221.md). collect.py, foreign_earnings.py, collect_flow.py, flow_cum.py, data_checks.py와 수집 결과를 수정했다. 외화 12곳의 통화와 결산월을 확인하고 원문에서 연간 55개·분기 101개를 원화로 환산했다. 돈의 흐름 11곳, 국내 목록과 스크리닝을 맞췄다. 검증되지 않은 부문별 상세는 비웠다. 스크리닝의 기존 시세는 유지했다.
- 국내 133곳은 DART 1~9월 누적과 분기 단독 합이 달랐다. 분기별 값은 유지하고 동일 공시에서 확인한 누적액을 추가했다. 실적 공통 계산, 국내·해외·비상장 실적 스크립트 참조, 비교 탭의 표시 기준을 갱신했다. 국내 206400을 스팩으로 오인한 검색과 점검 조건을 고쳤다.
- DART와 수집본을 대조하고 외화는 ECB XML로 환율을 재계산했다. 연간 매출 11곳은 네이버증권과 0.1% 또는 1억원 이내, SBI핀테크솔루션즈는 네이버 비교값이 없어서 공시와 ECB를 사용했다. 국내 3,046개 계산 검사 및 누적 133개 대조 통과. 프로젝트 검사 60건, 실적 JS 검사, 데이터 검사 JSON 17,041개·참조 16,178개, git diff --check 통과. 기존 미사용 빈 차트 103160은 그대로 뒀다.
- Chromium site_check 6개 탭, line_sweep 국내 실적·비교·돈의 흐름 각 4비율 표본 문제 0. 추가로 저장 그림 56장, 한화와 한화시스템 누적 비교, 돈의 흐름 분기·누적 표본, 국내 3개 종목의 360~1440px 5개 너비를 점검했다. 실물 기기와 모든 조합은 확인하지 않았다. 운영 수집은 중복 실행을 피하기 위해 수동 실행하지 않았다.
- 원문을 확보하지 못한 과거 연간 52개·분기 15개는 pending_native에 보존했다. 다음 수집에서 원문 확보와 환산·누적 보존을 확인한다. 주가와 연간수익률의 출처별 차이는 이번 수정에 포함하지 않았다. 복구는 `git revert 172d71ae`로 하되 이후 수집된 자료는 보존하며 병합한다.

### 2026-12-21 실적 분기·상태, 누락 로고, 가로형 연도 간격 · Codex

- main 기준 `2171f1af`. Claude의 비상장 추가·안테나 로고를 보존하고 기존 로고를 덮어쓰지 않았다. 원격 작업과 겹치는 변경은 없었다. 사용자 반영 지시와 같은 한화 카드 전후 비교 후 승인한 간격을 적용했다.
- `5252aaf3` 결산월 판정·누적 차감과 상장폐지 상태 구분. `f71a8909`는 3월 결산 14곳과 12월 결산 4곳의 표시 기간 60개 분기, 국내 목록과 스크리닝 3개 종목을 갱신했다. 연간·주가·수익률은 유지했다. 상태 자료는 기존 점검 시각과 공시 점검 결과를 보존하고 국내 실적과 국내 차트만 재산출했다. 기존 85건은 일반 검토 11건과 재분류 검토 61건으로 바뀌었고 상장폐지 6건은 정보로 구분했다.
- [분기 대조](docs/fiscal-check-20261221.md)에서 DART 당기·누적액과 직전 연도 비교표를 대조했다. 네이버증권 28개 분기는 비교한 항목 일치, 31개는 비교값 없음. 한화 2025년 4분기는 당기와 중단영업 재분류 기준 차이를 양쪽 모두 재현했다. 수집기 기준을 유지했다.
- `af73927f` [로고별 출처](docs/verified-logos-20261221.md). 실적 목록 4,982곳 중 누락 460곳을 조사해 국내 110곳·미국 6곳·비상장 14곳에 PNG를 추가했다. 일부는 대표 브랜드 또는 해상도가 낮은 공식 홈페이지 아이콘이다. 별도 식별이 어려운 국내 스팩 등 142곳, 명칭 대조 보류 11곳, 원본 미확인 177곳은 비워 뒀다.
- `525ad8d3` 실적 공통 차트 2개 그리기 경로에서 가로로 저장할 때만 연도 위치를 캔버스 좌표 기준 11px만큼 내렸다. 국내·해외·비상장 HTML의 스크립트 버전을 올렸다. 세로·정사각형은 그대로다.
- 검증은 `python3 -I tools/check_project.py` 53건, `node tools/check_earnings.js`, `python3 -I tools/validate_data.py` JSON 17,040개·참조 16,178개 오류 0, `git diff --check` 통과. 기존 미사용 빈 차트 103160은 유지했다. 실운영 수집은 수동 실행하지 않고 저장한 공시 원문으로 재현했다.
- Chromium과 로컬 Chart.js로 `tools/site_check.js` 카드 10개 탭 문제 0. rank 날짜 주의 1건은 연월 뒤의 순위 1을 일자로 인식한 경고다. 원자료와 카드 하단에서 12월 18일을 확인했다. 카드가 없는 status는 별도로 15개 상태 행과 공시 영역을 검증했다. 새 로고 130개가 실제 캔버스에 표시되는지 확인했다. `tools/line_sweep.js` 실적 3개 탭 × 4개 비율 기본 표본과 추가 분기 저장 22곳 × 4개 비율에서 빈 카드·겹침 0건. 수정 전 국내 72장 중 가로 36장에서 감지된 글자 영역 경고가 해소됐다. 전후 PNG도 확인했다.
- 남은 일은 위 미확인 로고, 전체 이력과 외화 단위·수익률 검토, 다음 정기 수집에서의 결과 확인이다. 모든 종목의 모든 옵션이나 실물 기기를 전수 검사하지 않았다. 복구는 범위에 맞게 `git revert 525ad8d3 f71a8909 af73927f 5252aaf3` 순서로 한다. 이후 갱신된 데이터는 최신 수집을 보존하며 병합한다.

### 익숙한 비상장사 8곳 추가 · Claude

- 사용자가 "반영해"로 승인했다. 대상은 잘 알려진 제품·서비스를 가진 비상장사 중 DART 감사보고서가 있고 아직 목록에 없는 곳이다. 추가 커밋 `4bba26e0f3`(audit_list.txt), 로고 `b799ad1b2f`. 기존 439곳과 다른 AI 작업(주주·수익률 수집)은 건드리지 않았다.
- 추가: 부릉(2017–25), 플레디스엔터테인먼트(2017–25), 쏘스뮤직(2022–25), 카버코리아·AHC(2016–25), 알볼로에프앤씨·피자알볼로(2017–25), 신전푸드시스·신전떡볶이(2018–24), 토스인슈어런스(2022–25), 토스플레이스(2023–25, 연결). '비상장 수집'(audit 입력) 실행 성공 후 자동 게시됐다.
- 로고: 플레디스·쏘스뮤직은 위키데이터 로고 파일, AHC·신전푸드시스는 공식 홈페이지(ahc.co.kr, sinjeon.co.kr) 로고, 토스 두 곳은 기존 토스 CI(01212921)를 복사. 부릉(vroong.com 403)·피자알볼로는 출처를 못 찾아 로고 없이 둔다(카드에서 색 원+이름). 이어서 기존 안테나(01595921) 로고를 공식 홈페이지(antenna.co.kr) 대표 그림의 노란 바탕·글자로 원형 제작해 넣었다.
- 검증: `check_project.py` 통과, `validate_data.py` 문제 0(JSON 17,040개), `site_check price?k=unlisted flow` 문제 0. 로고 6장 육안 확인. 토스인슈어런스를 뉴스(머니투데이)와 대조: 2024 순이익 36억·2022 순손실 62억 일치, 2023 순손실은 저장 −119.8억 vs 기사 132억으로 불일치 — 원문 재확인 필요.
- 남은 일: 신전푸드시스 2025 감사보고서 표를 못 읽음. 기존 네이버웹툰·토스뱅크도 `_audit_failed.json`에 '표를 못 읽음'으로 남아 있다. 2차 후보(디스이즈네버댓·블라인드·닥터나우·SK매직·할리스·뤼이드·서브웨이)는 DART에서 찾지 못했고, 아디다스코리아·잡코리아·난다는 2025 이후 감사보고서가 없다.
- 복구: `git revert b799ad1b2f 4bba26e0f3` 후 `data/unlisted/`의 8개 코드 파일과 index 항목을 지운다.

### 공시 기간·단위 및 거래 종료 검산 · Codex

- 로컬 main 기준 `05e56218`, 수정안 `5252aaf3`. Claude의 비상장 후보 조회 도구 2건과 겹치지 않았다. 원격 게시와 운영 데이터 변경은 하지 않았다.
- `collect.py`에서 28일을 말일로 보던 오류를 고치고 대상 사업연도와 전체 접수일을 대조한다. 3·6·9월 결산의 연도 경계는 전년 누적을 빼고, 자료가 없으면 차감하지 않는다. 매출 합계가 없는 금융사도 직접 공시한 3개월 이익을 우선한다. `config/delisted_kr.json`과 `check_health.py`는 상장폐지 공시가 있고 코드·이름·마지막 시세일이 맞는 6종목을 상태 안내에 별도로 표시한다.
- 기존 연간 매출 검토 96곳의 DART 당기 손익계산서를 확인했다. 원화 92곳 일치, 2곳은 기존 달러 환산식 재현. GRT·SBI핀테크솔루션즈와 추가 조사한 JTC는 외화 단위 재검토가 필요하다. 재분류 61곳의 144개 비교 분기 중 143개 매출 일치, 빛과전자 2025년 1분기 정정 비교표 차이 보류. 12월 결산 10곳의 40개 분기는 공시 단독액과 연간 차감식 재현. 3월 결산 14곳과 결산월 오분류 4곳(한화·한화생명·롯데손해보험·기도산업)의 공시로 73개 분기를 별도 검산했다. 검산안은 당기 공시 기준으로 차기 재분류 적용 전이다.
- 2026년 수익률 차이 66건은 저장 일봉 복리와 양 끝 가격으로 재검산했다. 네이버·야후 양쪽 종가가 같은 6개 중 솔루믹스는 기존 값 지지. 대성하이텍·미코·스피어·지니언스·한국피아이엠은 두 곳과 Stock Analysis 종료가가 일치하나 차트 조정 기준 차이가 남는다. 나머지 60개는 양쪽 가격이 다르다. 원본을 수정하지 않았다.
- `tools/test_fiscal_periods.py` 5건 포함 `python3 -I tools/check_project.py` 53건 통과. `python3 -I tools/validate_data.py` JSON 17,032개·참조 16,170개 문제 0건(기존 미사용 빈 차트 103160). `node tools/check_earnings.js`, `git diff --check` 통과. 상태 검사에서 상장폐지 6개가 정보로 분리되고 나머지 검토 경고가 유지됐다. 운영 데이터를 쓰는 수동 재수집과 화면 변경은 없었다. 브라우저 및 배포 검증은 별도 예약한 최신 원격 점검 대상이다.
- 남은 일은 정정공시·단위 환산 기준 확정, 재수집 후보와 기간 누락 방지 검사 대조, 가격 조정 근거 확인이다. 적용 전 최신 main과 다시 대조한다. 복구는 `git revert 5252aaf3`.

### 주주 공시 대조와 수익률 수집 지연 대응 · Codex

- 사용자가 검증 후 main 반영을 승인했다. 작업 커밋 `1cdc90b9`. 기준 `7edea839`. 기존 자동 게시 5건에 이어 국내 로고와 수집 지킴이의 자동 커밋 2건을 충돌 없이 반영했다. 승인한 코드와 주주 자료가 일치하는지 다시 대조했다.
- DART에서 선별한 68개 종목의 주주 표를 보관 자료와 대조했다. `data/holders` 45곳과 목록을 수집기 정리 규칙 및 원문 기말 수량·지분율을 대조해 갱신했다. 종목마다 `evidence`에 표 주소를 기록했다. 기준일 42건과 겹치는 리츠 4곳의 복수 시점 합산을 제거했다. 플랜텍은 기타를 빼고 포스코홀딩스를 별도 5% 이상 주주로 구분했다. 대신증권은 의결권 없는 주식을 분리하고 에이직랜드는 이름 열을 바로잡았다. 메이슨캐피탈·플랜텍의 소액주주 항목은 원문 내부 모순으로 보류했다. 미래에셋맵스리츠의 개별 기말 2,651,224주 ÷ 24,995,105주와 개별 기말 표기 10.61%가 일치해 합계란 11.53%를 쓰지 않았다.
- `collect_holders.py`와 `data_checks.py`에서 공시 날짜와 합산 대상, 반올림·주식 수 일치, 검증된 회차 보호를 점검한다. `check_health.py`는 시장별 수익률 지연과 결산월·재분류를 구분한다. 기존 연간·분기 매출 경고 85곳 중 61곳은 재분류 표시, 14곳은 결산월 차이(13곳은 재계산 후 기준 이내, 1곳은 자료 부족), 10곳은 대조가 필요하다. 3월 결산으로 저장된 11곳에서 차이가 추가로 보인다. 공시 표지상 한화는 1월 시작, 나머지 10곳은 4월 시작이다. 분기 추정과 누적 차감 기간을 확인하기 전에는 금액을 변경하지 않았다.
- 기존 연간수익률 전체 작업 8회가 종목 순회 후 약 120분에 취소됐다. `collect_prices.py`는 저장 일봉과 최신 거래일·가격이 같은 해외 종목을 제외하고, 별도 프로세스에서 해외 종가를 조회한다. 시작 후 100분까지 남은 시간만 조회에 배정하고 시간 초과·퇴행 시 기존 수익률 및 월봉을 보호한다. 전체 순회 자체가 120분을 넘는 경우까지 보장하지 않는다. 예약과 계산식, 수익률 원본은 유지했다.
- `python3 -I tools/check_project.py` 통과(단위 시험 48건, 워크플로 51개), `python3 -I tools/validate_data.py` 통과(JSON 17,032개·참조 경로 16,170개·기존 미사용 빈 차트 103160), `node tools/check_earnings.js`, `git diff --check` 통과. 모의 4,661종목 순회 중 해외 조회 실패 시 3,631종목의 수익률·기준일·검증 표시와 미국 월봉 542개 유지. 브라우저 회귀 26건 통과. Chromium 6개 화면 문제·주의 0건, 주주 화면 68개와 수정 45개 × 저장 비율 4개에서 빈 그림·텍스트 겹침 없음. PNG 5장 육안 확인. 실제 iPad Safari는 미실행이다.
- 이전 구조 개선의 [첫 상태 점검](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50734144650) 외 환율·와이즈앱·코인·점유율 로그에서 검증 후 게시 확인, [Pages](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50734743379)와 운영 파일 12개 일치. 운영 데이터를 갱신하는 수동 재수집은 하지 않았다. 다음 전체 예약 실행 때 게시 여부와 보류 로그, 국내 최신 기준일을 확인한다. 14시 39분의 지킴이 취소 기록은 이 수정 전 실행이다. 일봉과 수익률 차이 66곳 중 5곳은 외부 두 곳과 저장 차트가 불일치해 보류했다. 매출 대조 21곳과 주가 지연 6곳도 추가 조사 대상이다.
- 복구는 `git revert 1cdc90b9`로 변경 범위만 되돌린다. 이후 수집된 종목 파일은 최신 회차를 보존해 병합한다.

### 2~5단계 자동 게시·실적 계산·자료 점검·탭 생성기 · Codex

- 사용자가 전체 검증 후 반영을 승인했다. `main`의 1차 구조 개선 `7be7fa7e`가 기준이며 열린 PR과 추가 변경이 없었다. 변경 커밋 `1ba936daff1c`. 저장된 금융 자료·로고와 기존 공개 주소는 유지했다.
- 충돌 시 새 수집 결과로 덮는 설정이 있던 28개를 포함해 43개 작업을 `config/collectors.json`과 `tools/publish_data.py`에 연결했다. 담당 경로와 최종 Git 객체를 점검하고 같은 파일의 다른 변경은 보류한다. 기준점은 시장, 손익 흐름 목록은 종목 단위로 양쪽을 이전 값과 대조한다. 겹친 원본과 보류 판정도 대조한다. 재시도 소진은 실패로 남긴다. 기존 기준점 병합기는 보관 폴더로 옮겼다.
- 손익 흐름의 기존 목록 재생성 경로에서 SEC 재조회가 발생했다. 임시 시험을 중단하고 게시 시에는 검증된 목록만 병합하도록 바꿨다. `tools/sync_flow_index.py`는 지역 매출 부가 정보만 맞춘다. 비상장 목록은 수집 결과와 함께 커밋한다. 수집 원문 요청과 금액 산식은 유지했다.
- YAML 51개, 예약 작업 36개와 수동 입력·권한이 기존과 같음을 확인했다. 13F·경제 지표·시장 이벤트·손익 흐름·운용사 로고는 워크플로 파일만 바꾸면 재수집하지 않는다. 기존 수집 코드 변경 트리거는 유지했다. PR·코드 및 템플릿 변경·수동 실행 시 읽기 전용 프로젝트 검사가 자료와 계산도 확인한다.
- 실적 세 화면이 `assets/scripts/earnings-series.js`와 `earnings-charts.js`의 연간·분기·배당 계산과 차트, 눈금·라벨 배치를 공유한다. 시장별 환율과 결산, 배당 처리, 비상장 표시 예외는 보존했다. `tools/new_tab.py`와 연간 실적 예제 템플릿, 자동 검사와 개발 문서를 추가했다. 운영 탭은 늘리지 않았다.
- 로컬 검증 결과는 `tools/check_project.py` 통과(HTML 21·Python 210·JS 44·워크플로 51·단위 시험 38건), 변경된 워크플로 내 셸 141개 구문 통과, `git diff --check`와 문서 링크 이상 없음이다. 임시 Git에서 충돌·손상·삭제·푸시 거절 등과 원격 보존을 시험했다. 저장된 종목을 사용한 별도 시험에서 삼성전자와 AAPL 동시 추가 후 손익 흐름 3,968개 항목이 원본과 일치했다. 43개 작업별 출력 경로 표본 검사도 통과했다.
- `tools/validate_data.py`에서 JSON 17,032개와 참조 경로 16,170개 문제 0건. 기존 미사용 차트 `data/chart/kr/103160.json`은 일·주봉이 비고 선택 목록에 없어 별도 보고했다. 새 빈 차트는 게시를 막는다. 주요 목록 수가 10% 넘게 줄어도 원인 확인까지 보류한다. 전체 공시 진위 판정과는 별개다.
- 기존 계산과 국내 3,046·해외 1,497·비상장 431곳의 기간·항목·환산 조합 58,239건이 일치했다. `tools/check_earnings.js`, 브라우저 회귀 26건, 기본 16화면 문제·누락 0건, 이전 주의 3건(등락·시총 순위 날짜 및 영문 종목 코드) 유지. 같은 난수 조건에서 삼성전자·AAPL·LG트윈스 11개 화면의 PNG와 표가 변경 전과 일치했다. 실적 12건과 회사 곳간 8장 4비율 검사 통과. AI 목록 15탭·105장 JSON은 갱신 시각 외 동일했다. 임시 탭의 모바일 4비율 및 데이터 누락 시 저장 차단도 확인했다.
- 운영 API 43개 작업 동시 실행은 할당량과 자료 보호를 위해 하지 않았다. 다음 정기 실행에서 보류·실패 로그를 확인한다. 실제 iPad Safari·배경 제거 모델·전체 영상 인코딩 및 모든 공시 원문 대조는 이번 구조 변경 검증에 포함하지 않았다. 보류 시 원자료와 최신 main을 비교한 뒤 새로 실행한다.
- 복구는 `git revert 1ba936daff1c`로 이번 변경만 되돌리고 후속 수집 내역을 보존한다. 이전 자동 병합 방식의 덮어쓰기 위험이 돌아오므로 관련 작업 상태도 함께 확인한다.

### 탭 확장·공통 편집기·프로젝트 검사 정리 · Codex

- 앞서 승인된 `8373411eb3e6`과 일지 `79b33048`은 [Pages 배포 성공](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50723191853) 및 운영 파일 9개 일치를 확인했다. 이후 손익 흐름 자동 수집을 포함한 `main`의 `5fbc6b0a`에서 구조 정리를 별도 작업으로 진행했다. 전후 비교를 검토한 사용자가 1차 구조 개선의 반영을 승인했다. 변경 커밋 `cb2fd5e7d1a8`. 열린 PR과 검토 중 추가된 코드 변경은 없었다.
- 이전 `add_tab.py --dry`에서 15개 화면 전체를 구형 메뉴로 바꾸려는 문제를 확인했다. `config/tabs.json`을 기준으로 메뉴·실적 하위 메뉴·오늘의 업데이트·카드 안내·기본 화면 검사 대상을 연결했다. 등락 순위와 실적 구분을 유지하며 두 번째 생성은 변경 0건이다. 주가와 등락 순위의 공통 JS 캐시 버전을 맞췄다.
- `assets/styles`로 메뉴와 실적 CSS를, `assets/scripts/earnings-overlay.js`로 세 실적 화면의 편집기를 분리했다. 크기·회전·투명도·위치를 바꾼 후 재접속한 경우를 위해 대기 중인 저장을 페이지가 닫힐 때 처리한다. 금융 계산과 저장 데이터, 기존 탭 주소는 변경하지 않았다.
- `README.md`, `docs/development.md`, `docs/workflows.md`, `AGENTS.md`에 진입점과 새 탭 추가 방법을 정리했다. 자동화 직접 호출이 없는 예전 일회성 스크립트 20개는 내용 그대로 `tools/legacy`로 옮겼다.
- `tools/check_project.py`와 읽기 전용 `project_check.yml`을 추가했다. `site_check.yml`은 검사 실패를 숨기지 않고 기존 결과 저장을 유지한다. `catalog.yml`은 `tools/publish_catalog.sh`로 목록이나 코드 변경과 충돌할 때 자동 덮어쓰기를 중단한다. 프로젝트 검사는 PR·코드 변경이 있는 main 푸시·수동 실행 때 동작한다. 화면 점검은 수동, 카드 목록은 한국 시각 08:13과 18:13 및 수동 실행이다. 다른 수집기 일정은 그대로다.
- 프로젝트 검사에서 HTML 21개·Python 204개·JS 41개(인라인 포함)·워크플로 51개를 읽었다. 단위 테스트 16개, 임시 Git 저장소에서 목록 충돌·화면 변경·별도 데이터 변경 3가지 상황, JS 회귀 검사 26개 통과. 예정된 3개 워크플로 셸 구문 검사와 목록 비교(15탭·105장)도 통과했다.
- 로컬 Chromium에서 기본 16화면 문제·누락 0건, 주의 3건(등락 순위와 시총 순위의 날짜, 포트폴리오 영문 티커). 5개 화면 × 5개 폭의 주요 요소 위치, 실적 표 3개 일치. 배경 무늬 난수 조건을 맞추고 삼성전자·AAPL·LG트윈스의 변경 전후 기본 PNG가 각각 일치함을 확인했다. 기존 화면 검사기가 4:5 외에 캔버스가 숨겨진 경우 빈 화면으로 보고하던 문제를 고쳤다. 원래 선 굵기와 실제 폰트 크기를 사용해 굵은 선과 글자 겹침을 검사하고 1배·3배의 의도적 겹침 검출을 확인했다. 실적 3종목 × 4비율 문제 0건이다. 반영 직전에도 프로젝트 검사·회귀 검사·기본 16화면·실적 12건을 다시 확인했고, 회사 곳간 인포그래픽 4비율 각 2장도 겹침 0건이었다.
- 미실행 범위는 실제 iPad Safari, 모든 종목·기간·영상 조합, 배경 제거 모델, 운영 수집 및 쓰기 권한이 있는 두 워크플로의 수동 실행이다. 구조 변경이므로 실제 자료와 점검 결과 브랜치를 덮어쓰지 않도록 로컬에서 검증했다. 남은 과제는 자동 병합 옵션이 남은 28개 작업의 자료별 충돌 처리와 실적 그래프 공통화다.
- 복구는 `git revert cb2fd5e7d1a8`로 구조 변경만 되돌린다. 이전에 배포한 자료 검산 커밋과 이후 자동 수집은 보존한다.

### 공시·일봉 교차 검산과 카드 목록 개선 · Codex

- 사용자가 전후 시안과 수정안을 검토하고 반영을 승인했다. `main` 기준 `8f1966ea`, 변경 커밋 `8373411eb3e6`. 이전 `0fc9dac6b6c8`과 별개 작업이다.
- `collect_holders.py`, `holders.js/html`, `data/holders`에서 리츠 11곳의 공시 회차 중복과 삼보산업의 기타주주 합산을 제거했다. 종목별 `evidence`에 DART 원문을 남겼다. 종전 접수번호 기준이므로 최신 지분으로 단정하면 안 된다. [삼성FN리츠](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20250414001082)는 2025-01-31 기준 157.36% → 39.34%. 보고일보다 뒤에 나온 5% 신고를 제외하고, 실제 기준일 확인 시 카드에 날짜를 쓴다. 늦은 응답이 다른 종목에 붙는 것도 막았다.
- `collect.py`, `collect_cash.py`, `collect_flow.py`에서 확인되지 않은 환율로 대체하거나 이미 원화인 행을 다시 환산하지 않도록 했다. [글로벌에스엠 DART 요약 연결재무제표](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261130000890) 전년 비교 열로 `data/900070.json`의 2025년 6항목을 다시 만들었다. 129,347백만원은 1,293.47억원이다. 기존 1.3억원, 저장 분기 합 1,292.8억원. 자동 축소를 없애고 `data/screen.json` 재생성 시 이 회사 한 행만 달라짐을 확인했다.
- `collect_anchor.py`, `verified_actions.json`, `data/anchor.json`, 국내 차트 3개 및 `price.js/html`을 수정했다. 급등락만 보고 과거 종가를 일괄 환산하지 않는다. 알루코 일봉·주봉과 12월 18일 1,290원을 복원하고 빈 풀무원식품은 선택 목록에서 제외했다. KODEX 레버리지와 200선물인버스2X는 2025-12-30~2026-12-16 각각 +7.20%, −81.30%가 맞아 차트만 재생성했다. 전용 로고가 없는 국내 ETF는 이름을 표시한다.
- `collect_prices.py`, `data/returns.json`에서 국내 9곳의 **2026-12-17 연초 대비** 값만 변경했다. 2025-12-30과 해당일 종가를 네이버 일봉·Yahoo Finance close·보관 일봉으로 대조했고, 일별 복리와 양 끝점 비율이 소수 둘째 자리까지 일치했다. 종목별 `verified`에 날짜와 가격을 기록했다. 12월 17일 저장 일봉은 네이버 임시 자료라 독립된 거래소 확정가로 세지 않았다. 레드우즈는 [DART 자본금 변동사항](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260407001696) 10대 1 감자, [네이버](https://api.finance.naver.com/siseJson.naver?symbol=266170&requestType=1&startTime=20251230&endTime=20261217&timeframe=day)와 [Yahoo](https://query1.finance.yahoo.com/v8/finance/chart/266170.KS?period1=1766620800&period2=1797638400&interval=1d) 대조로 3,420원 → 1,050원, −69.30%. 월봉도 보관 원문으로 재현했다. 완료된 연도와 미국 수익률은 변경하지 않았다.
- `data_checks.py`, `check_health.py`에 공시 시점·지분, 매출 단위·기간, 주가 형식·갱신, 동일 기준일 수익률 대조를 추가했다. 기존 파일 훼손이나 큰 단위 변화는 수집기에서 보류한다. 정기 점검 경고는 검토 대상으로 표시한다.
- `catalog.html/json/txt`, `tools/build_catalog.js`에 AI 지시문 복사와 직접 주소, 출처·저장 형식·검산 안내를 추가했다. 탭 15개, 인포그래픽 105장, 포트폴리오 589개를 확인했다. `vs.html`은 320px에서 오른쪽 입력칸이 잘리지 않게 바꿨다.
- 점검 결과는 Python 컴파일, JS 구문, `git diff --check`, `tools/test_data_checks.py` 8건, `tools/test_health_files.py` 3건, 임시 누락·손상 시험 9건, `tools/check_reliability.js` 23건 통과다. 로컬 Chromium에서 `tools/site_check.js` 최초 11건 중 ETF 로고 1건을 수정하고 주가와 주주 8건 재점검 결과 문제 0, 주의 4건(KODEX와 실제 공시일)이었다. `line_sweep.js` 회사 곳간 4비율 각 2건 문제 0. 카드 목록과 비교 탭 320~1,920px 11개 너비에서 가로 넘침 0. 복사와 직접 입력 경로, 수정 전후 PNG를 확인했다.
- 남은 검토는 연간·분기 매출 차이 85건, 주주 21건, 수익률 방향 반대 또는 10%p 초과 차이 66건, 주가 중단·지연 6건이다. 확정 오류 건수가 아니다. 특히 리츠 3곳의 2025년 이후 보고서와 글로벌에스엠 2016~2023년 통화 단위를 추가 확인한다. 배포 직전 승인본과 40개 파일 일치, 13개 화면 최종 재검사 문제 0·주의 4건. 저장 시점 기준 검산이라 거래소 확정가 전수 대조, 운영 수집 재실행, 실제 iPad Safari 및 모든 카드·영상 조합은 실행하지 않았다. 정기 상태 파일은 다음 수집에 맡겼다.
- 복구는 `git revert 8373411eb3e6`로 이 변경만 되돌리고 이후 수집 내역은 보존한다.

### 데이터 오류 방지와 모바일 표시 수정 · Codex

- 사용자가 7개 항목 전체 반영을 승인했다. 최신 경제지표를 보존하고 `main`에 직접 반영한다. 변경 커밋 `0fc9dac6b6c8`.
- 실적 3개 탭과 시가총액에서 샘플 대체를 제거했다. 종목 파일 누락·코드 불일치·늦은 응답으로 잘못된 카드를 저장하지 않도록 했다. 실적 오류는 재시도할 수 있다.
- 전년 동기는 행 위치 대신 연도와 분기가 일치하는 행으로 비교한다. 배당성향 평균은 실제 0을 포함하고 결측은 제외한다. 해외 실적은 환율이 없으면 달러로 표시하고, 비교·돈의 흐름·인포그래픽은 환산이 필요한 카드의 저장을 막는다.
- 정기 점검에서 실적·주가 목록과 실제 파일을 대조한다. 등락 순위의 생성기와 목록, 수익률과 비상장 매출 순위 설명을 정정했다. 그때 샀다면·종목 스크리닝의 좁은 화면에서 가로 넘침을 줄였다.
- 검증 자료는 저장소의 국내·미국·비상장 실적 목록과 해당 종목별 JSON이다. 원본 금융 수치와 수집 일정은 변경하지 않았다. 실적 4,974개 파일 대조에서 기존 비교 행 오류 277건 중 103건은 일치하는 행을 찾았고 174건은 비교 행이 없었다. `tools/test_health_files.py` 3개 시험과 실제 파일의 장애 모의 시험 9건을 통과했다.
- 브라우저 검증은 로컬 Chromium에서 실행했다. `tools/check_reliability.js` 23건 통과. 320·375·390·430·768·1024px에서 두 페이지의 문서 가로 넘침 0px. `tools/site_check.js` 기본 16개 화면 중 첫 검사에서 돈의 흐름이 그리기 전에 감지됐다. 대기 시간을 2.6초에서 11초로 늘려 재검사한 결과 문제 0건, 두 캡처의 파일 내용도 일치했다. 주의 3건은 등락 순위·시총 순위의 과거 날짜와 포트폴리오 티커다. `tools/line_sweep.js`로 인포그래픽 7개 옵션을 네 비율에서 검사했다. 28건 모두 문제 0건이었다. 최신 경제지표 병합 후 주요 11개 탭을 6초 대기로 재검사해 문제 0건, 시총 순위 날짜 주의 1건을 확인했다.
- 미실행 범위는 실제 iPad Safari, 외부 Chart.js 그래프, 모든 종목·카드 조합의 저장 파일과 영상 출력이다. 로컬 Chromium과 저장소 자료로 확인했다.
- 다음 작업은 알루코(001780) 주가 파일 누락과 풀무원식품(103160)의 빈 일별·주별 자료 원인 확인이다. 정기 점검 결과는 반영 후 기존 자동 작업이 다음에 실행될 때 갱신된다.
- 복구할 때는 `git revert 0fc9dac6b6c8`로 해당 변경만 되돌리고 이후 수집 내역은 보존한다.

### 반영 방식 변경 · 12/20~21 작업 기록 · Claude

- `main` 직접 커밋 (사용자 결정: 반영 지시를 받으면 AI 가 `main` 에 바로 올림 — 대신 작업 전 보고 + 작업 후 일지)
- 바꾼 것: `AGENTS.md` 4절(작업 전 보고, 반영 절차)·5절(반영 방식)·8절(일지·복구), AI별 안내 파일 4개 한 줄. PR #1(Codex 규칙 보강) 은 검토(문서 6개만 · 충돌 없음) 후 사용자 요청으로 병합.
- 12/20~21 에 Claude 가 올린 작업:
  - 전설적 투자자 카드(인포그래픽 `legends`): `data/legends.json` 15명 — 수익률·기간을 출처 2곳 이상 대조(버핏 주주서한, Superinvestors 원문, 각 펀드 서한·보도). 위키백과 표의 루안 18.2% 는 원문 17.2% 로 바로잡음. 캐릭터 얼굴 `img/legends/`(직접 그림, `tools/legend_faces.py`), 옵션 '기본 / S&P 500 선', 4비율 맞춤, 이름표 자동 배치.
  - 배당왕·배당귀족 '연수 막대' → 같은 연수 묶음(`yrbars`).
  - 세계 시가총액: companiesmarketcap 오류 구간 제외(`collect_global_rank.py` `BADWIN`: 셸 2005.7~2021 A주만, 로슈 2012.12~2013.6 두 배). 시가총액 변천사 영상의 원 안 글자를 카드와 같게.
  - 주가 추이 미국 종목 619 → 1,690 (`collect_chart_us.py` 대상 확장, `data/chart/us_list.json`). 10-Q 없는 새 상장 미국 회사도 실적 대상(`build_us_universe.py`).
  - 옛 회사 로고 추가(하나로통신·하나로텔레콤·핸디소프트·그룹 CI 계열사, 타임워너·EMC·월드컴).
- 검증: 바꾼 탭마다 `tools/site_check.js` 문제 0, 인포그래픽 카드는 4비율 `line_sweep` 문제 0, 시가총액 12월↔연말 대조 차이 0. 이번 문서 변경은 경로·내용·규칙 간 모순 검토.
- 남은 일: BHP 2009 말~2010.5 세계 시총 값 확인(원 자료 과대 의심 · 아직 그대로), 셸 2005.7~2021 A+B 합친 값 찾기, 앤트로픽 실적은 첫 10-K(2027.3 무렵) 뒤 자동 반영, 옛 국내 회사 로고(한일은행·평화은행 등) 계속 찾기, 앤트로픽 주가 첫 점(11/18 공모가) 처리.
- 복구: 이 커밋을 `git revert` 하면 반영 방식 문장과 이 기록만 되돌아간다.

### AI 공통 규칙과 인수인계 정리 · Codex

- 브랜치 `codex/shared-rules-worklog-1221`
- 기존에는 작업 전 확인 절차만 있고 공용 일지 양식이 없었다. `AGENTS.md`에 변경 범위와 검증·복구 절차를 보강하고 `WORKLOG.md`를 만들었다. Claude·Gemini·Copilot·Cursor 안내 파일에도 읽는 순서를 명시했다.
- 문서 6개의 경로, 연결, 공통 지침 일치 여부를 점검했다. 화면과 수집 코드를 변경하지 않아 카드 렌더링 검사는 생략했다.
- 다음 단계는 PR 검토와 병합이다. 이후 작업자는 이 양식에 따라 기록을 추가한다.
- 복구할 때는 이 PR의 문서 변경만 되돌리고 이후에 추가된 작업 기록은 보존한다.
