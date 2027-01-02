# 돈굴돈굴 기업 분석

돈굴돈굴의 저장 자료를 이용하는 독립 웹앱이다. 첫 화면에서 기업을 검색하고 연간·분기 실적을 선택한 뒤 개별 지표나 두 기업을 비교한다. 기업 조회는 계정이나 금융 API 키를 요구하지 않는다. 개인 기기 간 관심 목록 전송에만 선택적 ChatGPT 인증을 이용한다.

## 검색과 비교

- 상단의 기업 검색을 누르거나 `/`, `Ctrl+K`, `⌘K`로 연다. `삼성ㅈㅈ`, `삼전 5930`, `삼성전자(005930)`, `KRX:005930`, `A005930`, `005930.KS`를 지원한다. 한글 이름 전체를 영문 두벌식으로 잘못 입력한 경우도 찾는다. 브랜드, 업종, 관련어 중 일치한 항목이 있으면 검색 결과에서 확인할 수 있다.
- 기업 고유 코드는 `KR-005930`, `US-AAPL`, `UL-01917211`처럼 입력한다. `.KS`와 `.KQ`는 색인의 코스피·코스닥 구분과 대조한다. `NASDAQ:`과 `NYSE:`는 미국 종목으로 범위를 좁히며 개별 거래소 상장 여부를 판별하지 않는다.
- ‘여러 기업 비교’를 누르고 2~5곳을 검색해 선택한다. 선택한 이름을 누르면 목록에서 빠진다. 시장 필터를 바꿔도 선택을 유지하며 검색창을 닫으면 선택을 비운다. 관심 기업은 별도로 유지한다. 같은 통화는 매출액, 다른 통화는 첫 기간 대비 매출 변화율로 시작한다. 비교 화면의 주소를 복사해 공유할 수 있다.

## 공동 개발과 권한

- [공동 원본](https://github.com/HEECHEOLDO/earnings-card2/tree/analysis-live/analysis)은 `HEECHEOLDO/earnings-card2`의 앱 전용 브랜치 `analysis-live` 아래 `analysis/`다. 기존 Sites 버전 23까지의 원본은 Sites Git의 `source/`에 있었다. [공개 앱](https://dongul-finance.sparsehinny32.chatgpt.site/)의 주소와 공개 범위를 유지한다.
- 루트 AGENTS.md → WORKLOG.md와 [분석 앱 작업 규칙](AGENTS.md)을 먼저 읽는다. GitHub 읽기 권한으로 검토와 로컬 빌드가 가능하다. 쓰기 권한이 있으면 각자 브랜치에서 커밋하고, 없으면 포크의 PR 또는 패치로 전달한다. Codex와 Claude가 한 폴더를 공유하지 않는다.
- GitHub에서의 코드 반영과 Sites 게시 권한은 별개다. 현재 main을 푸시하면 카드 사이트의 GitHub Pages만 갱신된다. Sites 배포는 해당 프로젝트를 편집·배포할 수 있는 담당자가 아래 절차로 직접 한다. GitHub Actions에 전달할 Sites 배포 키나 상시 인증 수단을 추가하지 않았다. 클로드는 검증한 GitHub 커밋과 시험 결과를 배포 담당자에게 넘기면 된다.

저장소 루트에서 아래 명령을 시작한다. 브랜치명과 새 경로는 작업마다 다르게 정한다.

```sh
git fetch origin main analysis-live
git worktree add -b claude/finance-topic ../finance-topic origin/analysis-live
cd ../finance-topic
git log -8 --oneline
gh pr list --state open
cd analysis
```

## 빌드와 검증

Python 3.11 이상과 Node.js 22.7 이상을 사용한다. jsdom 26, fonttools, brotli는 모의 DOM과 글꼴 검사에만 필요하다. 로컬 전용 의존성은 Git에 올리지 않는다. 기존 Sites 프로젝트 ID는 그 프로젝트의 설정에서 확인한다. OUT은 배포본을 조립하는 별도 임시 디렉터리다.

```sh
set -eu
export OUT="$(mktemp -d)"
python3 -I build.py ..
python3 -I hosting/early.py ..
python3 -I hosting/industries.py ..
python3 -I tests/source.py ..
node tests/profit.mjs ..
node tests/unit-review.mjs
node tests/growth-periods.mjs
node tests/period-values.mjs
node tests/company-search.mjs
node tests/interval.mjs
node tests/market-links.mjs
for t in model board indicators history insights overview overview-values history-controls comparison-dom research-dom chart-view dialog-focus loading-state read-retry sync-label touch-targets; do
  node "tests/$t.mjs" .. ..
done
for w in 320 390 560 768 1440; do PLOT_WIDTH="$w" node tests/comparison-dom.mjs ..; done
node tests/axis.mjs > "$OUT/axis.json"
python3 -I tests/axis.py < "$OUT/axis.json"
node tests/history-axis.mjs > "$OUT/history-axis.json"
python3 -I tests/axis.py --history < "$OUT/history-axis.json"
bash hosting/prepare.sh "$OUT" .. "${PROJECT_ID:?기존 Sites 프로젝트 ID 필요}" ..
node tests/worker.mjs "$OUT" ..
node tests/pack.mjs "$OUT"
python3 -I tests/security.py "$OUT"
cd ..
python3 -I tools/check_project.py
python3 -I tools/validate_data.py
node tools/check_earnings.js
python3 -I tools/check_parallel.py
```

`tests/unit-review.mjs`는 랭킹의 종목·시점과 기업별 원천 실적을 대조한다. 연속 두 결산의 양수 매출과 자산이 같은 방향으로 모두 50배 이상 변한 경우 단위 검토 후보로 기록한다. 이는 점검용 기준이며 합병 등 정상 사유가 있을 수 있다. inspect가 비어 있지 않으면 원문과 단위부터 확인한다. 후보를 자동으로 숨기거나 환산하지 않는다.

수정한 파일만 지정해 커밋한다. `check_parallel.py`에서 main 선행을 알리면 차이를 검토하고 리베이스 직전 다시 실행한다. 경합이 있으면 양쪽 변경을 보존하고 해결한다. 새 기준에서 관련 시험을 다시 한다. 리베이스 전에는 루트 검사와 `sh analysis/check_release.sh` 양쪽의 출력을 확인한다. 공유 브랜치의 이력을 고쳐 쓰지 않는다. main이 앞섰다면 차이를 확인한 뒤 별도 작업 폴더에서 `git merge --no-edit origin/main`으로 원천 갱신을 통합한다. analysis-live가 앞섰다면 해당 변경도 먼저 통합한다. 충돌 해결 뒤 관련 검사를 다시 실행한다. 최종 푸시 직전에는 `sh analysis/check_release.sh && git push origin HEAD:analysis-live`를 승인된 변경에만 쓴다. 이 명령은 분석 원격의 조상 관계와 미커밋 변경을 확인한 뒤 마지막으로 루트 check_parallel을 실행한다. PR은 작업 브랜치를 일반 푸시하고 대상을 analysis-live로 지정한다. main에 분석 코드를 역병합하지 않는다.

## Sites 게시 순서

1. GitHub analysis-live의 검증된 커밋을 별도 경로에서 확정한 뒤 위 순서로 조립한다. Sites의 기존 프로젝트를 열고 최신 게시 버전과 전용 원격의 최신 커밋을 기록한다. Sites 도구가 발급하는 단기 쓰기 권한과 전용 소스 도구를 사용한다. 프로젝트 ID와 인증정보를 코드에 넣지 않는다.
2. 기존 Sites Git의 깨끗한 별도 작업 폴더를 SITE로 지정한다. `git -C "$SITE" status --short`와 직전 동기화 이후 양쪽 변경을 검토한다. GitHub 루트에서 `git archive HEAD:analysis | tar -xf - -C "$SITE/source"`로 검증한 원본을 반영한다. 삭제된 경로는 검토 후 개별 반영한다. 사이트 전용 설정은 보존한다. `cp "$OUT/dist/server/index.js" "$SITE/dist/server/index.js"`로 검증한 Worker를 옮긴다. 루트 dev.mjs와 package.json도 빌드 결과와 같아야 한다.
3. Sites 소스 작업 폴더에서 변경 파일만 커밋한다. GitHub 루트에서 `python3 -I analysis/tests/release.py "$SITE" "$OUT"`으로 두 Git 트리와 빌드를 대조한다. 원격이 전진했다면 중단하고 원인부터 확인한다. 전용 소스 도구로 일반 푸시하고 프로젝트 설정과 dist만 포함하는 검증된 배포 아카이브를 준비한다.
4. Sites의 `save_site_version(project_id, commit_sha, archive)`에는 Sites 커밋을 지정한다. `deploy_site_version(project_id, version_id)` 후 `get_deployment_status`의 성공과 실제 주소를 확인한다. 공개 /db/index.json, 대표 /db/co/{k}.json, /db/market.json, 화면 자산을 확인하고 GitHub와 Sites 두 커밋을 루트 WORKLOG에 남긴다. 점검만으로 재배포하지 않는다.
5. 장애 시 이전 정상 Sites 버전을 다시 배포한다. GitHub 변경은 후속 변경을 검토하고 대상 커밋만 `git revert`한 뒤 재검사한다. 생성 데이터나 사용자 관심 목록은 덮어쓰지 않는다.

## 자료 경로와 지표

| 구분 | GitHub 저장소 기준 경로 |
|---|---|
| 실적 색인·상세 | `data/index.json`, `data/{종목코드}.json`, `data/us/index.json`, `data/us/{티커}.json`, `data/unlisted/index.json`, `data/unlisted/{코드}.json`, `catalog/us.txt` |
| 손익 흐름·사업 구성 | `data/flow/index.json`, `data/flow/{코드}.json`, `data/seg/index.json`, `data/seg/{심볼}.json` |
| 시총·지분·지수 | `data/rank.json`, `data/rank_monthly.json`, `data/holders/*.json`, `data/returns_idx.json` |
| 공시·법인 | `data/fundamentals/YYYY/MM.json`, `data/profile/mapping.json`, `data/profile/YYYY/MM.json` |
| 가격 연결 | `data/ohlcv/YYYY/YYYY-MM-DD.json`, 해당 자료의 close_path인 `data/krx/YYYYMMDD.json` |
| 검증·장기 이력 | `data/metadata/manifest.json`, `data/metadata/files/{earnings_kr,earnings_us,unlisted,fundamentals,seg,profile,ohlcv}.json`, `data/metadata/history/index.json`, `data/metadata/history/{KR,US}/{법인번호 또는 CIK}.json`, `data/metadata/history/business/*.json` |
| 보완·교정 | `config/education.json` 또는 `analysis/config/education.json`, `config/reviewed_orders.json`, `config/reviewed_us.json`, 검사용 `config/reviewed_kr.json` |

- 첫 화면은 빌드 시 로컬 체크아웃에서 선별한 스냅샷과 Sites 저장소의 검증된 갱신본을 같은 출처의 `/db/`로 받는다. Worker의 증분 갱신과 브라우저의 장기 이력·공식 종가·지수 보강은 `https://raw.githubusercontent.com/HEECHEOLDO/earnings-card2/`에서 공개 메타데이터와 지정된 리비전·지문을 확인한다. 카드용 GitHub Pages나 금융 API 키는 필요 없다. 한 번의 증분 처리에서 파일 8개와 기업 처리 예산 10개를 넘기지 않는다. 갱신이 보류되면 기존 스냅샷을 유지한다.
- 국내 실적 중 공시 통화와 원화 환산 여부가 미확인인 글로벌에스엠(900070) 2016~2023년과 고스트스튜디오(950190) 2020~2021년의 연간 자료는 화면에서 보류한다. 원본과 /db/ 응답은 유지한다. 단위 검토는 `web/model.js`의 unitReviews에 기업·연도별로 명시한다. 과거 공시 단위와 원화 환산 근거, 정정된 원천 및 랭킹의 일치를 확인한 뒤 해당 기간을 해제하고 history·comparison-dom 검사를 갱신한다. 순위나 증감률의 크기로 통화 또는 금액을 추정하지 않는다.
- 미국 실적의 `annual[].op`, `quarterly[].op`는 백만 달러 단위다. 회사 최상위 `op_kind`가 `pretax`이면 세전이익과 세전이익률로 표시한다. 명시된 과거 SEC 영업이익은 별도 계열이다. 다른 기준끼리 이익·이익률을 비교하지 않는다. 표시 기준이 바뀌는 증분 갱신은 검토와 새 빌드가 필요하다. SHC의 2025년 및 분기 op 결측은 막대와 이익률을 비운다. 포메탈은 생성된 실적을 정정표와 대조하며 화면에서 수치를 강제로 덮지 않는다.
- `/#rank`의 시장 지수 연간 수익률은 연말 종가 기준으로 배당을 제외한다. 출처 목록과 연도별 종가 계산을 검증하며 새 자료를 확인할 수 없으면 배포 시점과 함께 내장본을 표시한다. 이 검사는 각 연도의 원문 시세를 독립 재수집하는 검증과 구별한다.

## 로컬 화면 확인

Python 3.11 이상, Git, Node.js 22.7 이상과 기존 earnings-card2 저장소의 로컬 체크아웃을 사용한다. 웹앱 실행 시 외부 라이브러리 서버가 필요 없다. 검토할 커밋의 소스가 있는 깨끗한 로컬 체크아웃을 이용한다.

```sh
python3 -I build.py ..
python3 -I tests/source.py ..
node tests/model.mjs
python3 -m http.server --bind 127.0.0.1 --directory web 4317
```

별도 터미널에서 Playwright 및 Chromium으로 아래 검사를 수행한다. 브라우저 경로는 BROWSER, 검토 주소는 BASE_URL로 바꾼다. 테스트는 실제 결제·주문·외부 공유를 실행하지 않는다.

```sh
mkdir -p reports
node tests/flows.cjs
node tests/screens.cjs
node tests/layout.cjs ..
```

`tests/layout.cjs`는 실제 Chromium으로 주요 15개 화면을 320·390·768·1440px로 그려 가로 넘침, 글자 겹침, 화면 밖 글자, 빈 화면, 스크립트 오류를 찾는다. `SHOT=폴더`를 주면 화면을 저장한다. 브라우저 시험은 `BROWSER`로 실행 파일을 지정할 수 있고, 없으면 `/usr/bin/chromium`, 그것도 없으면 Playwright 기본 브라우저를 쓴다.

서버의 루트에서 시작하거나 아래 주소로 바로 이동한다.

- 삼성전자 실적 `/#company/KR-005930`
- 요아정 실적 `/#company/UL-01917211`
- 메가커피와 스타벅스 한국 법인 비교 `/#compare/UL-01450239/UL-00359386`
- 실적 랭킹 `/#rank`
- 기기 내 관심 목록 `/#saved`

## 데이터 경계

- 수집은 기존 돈굴돈굴 한 곳에서 담당한다. 새 앱은 국내·미국·비상장 실적 색인, 각 회사 실적, 손익 흐름, 재무 원천, 한글 이름 목록을 사용한다. 기업별 상표 이미지는 재배포하지 않는다. 돈굴돈굴 브랜드에는 투명 PNG를 쓴다. 원자료 전체나 인증 파일은 웹 경로에 복사하지 않는다.
- 빌드마다 입력을 읽되 이전과 같은 바이트의 파일은 그대로 재사용한다. 지역별 종목 수가 직전보다 3% 넘게 감소하거나 이미 보유한 계열의 최신 기간이 후퇴하면 게시용 색인을 교체하지 않는다. 새 파일의 내용 지문을 이름에 사용하고 색인을 마지막에 교체한다.
- web 디렉터리를 직접 서비스하는 로컬 버전은 고정된 스냅숏이다. 최신 자료가 필요한 경우 원본의 최신 커밋을 별도 깨끗한 경로로 받는다. 위의 빌드와 회귀 시험을 다시 실행한 뒤 `python3 -I stage.py ../검토본-새버전`으로 새 경로에 현재 참조되는 파일만 내보낸다. 기존 경로는 덮어쓰지 않는다. 이전 정상 버전은 롤백을 위해 보존한다.
- 기업별 수치 파일을 필요할 때만 내려받는다. 랭킹은 해당 메뉴를 열 때만 읽는다. 브라우저 주소에는 사용자가 선택한 대상과 지표 등이 들어간다. 공유 주소는 기간 선택을 복원하지만 데이터 버전을 영구 고정하지 않는다. 관심 목록은 기기에 보관한다. 계정에 저장을 직접 선택하면 다른 기기에서 합칠 수 있다. 검색 기록과 테마는 기기에만 보관한다.

## 수치 해석

- 실적은 원화 억 원 또는 미국 달러 백만 단위다. 영업이익률은 매출이 양수일 때만 계산한다. 영업이익률의 비교는 %p, 금액의 전년 동기 변화는 %로 표시한다. 손익 전환은 문구를 쓴다. 분기는 개별 분기 필드를 사용하고 누적값을 더하지 않는다. 표시된 연도는 원본의 기간 구분을 따른다.
- 기간이 비거나 비교 기준이 달라지는 경우 주의 문구와 누락 표시를 사용한다. 결산월이 다른 기업은 같은 회계연도라도 실질 기간이 다를 수 있다. 연결·별도 정보가 없을 때 임의로 연결을 가정하지 않는다. 서로 다른 통화의 금액은 한 축에 그리지 않는다.
- 매출 구성은 해당 공시의 기간, 단위, 매출 일치 및 구성 합계 조건을 만족한 자료만 사용한다. 총매출에서 표시한 항목을 뺀 부분은 나머지다. 다른 기간의 비중을 적용한 표시가 있으면 제외한다. 매출 구성이 없으면 자산 구성 또는 실적 요약을 보여준다. 해당 공시 기간은 선택한 추이 기간과 다를 수 있다.
- 자산과 부채·자본의 합이 저장 단위 0.3과 자산 절댓값 0.1% 중 큰 범위를 넘어 차이가 나는 경우 해당 세 항목을 보류한다. 지배주주 귀속, 비지배지분, 분류와 반올림 등을 확인해야 한다. 이 조건은 표시 보류 기준이며 회계 오류 판정이 아니다.
- 실적 랭킹은 각 회사의 최근 연간 5개와 분기 5개 중 12월 결산·매출 양수·선택 지표가 있는 기록이 대상이다. 전수 시장 순위나 투자 권유가 아니다. 원본에 기간 변경 표시가 있으면 제외한다.
- 아이콘은 Lucide에서 필요한 항목만 묶어 사용했다. 라이선스는 web/lucide-LICENSE.txt에 있다.


## 새 분석 화면

- 기업의 손익・재무상태・현금흐름은 독립 선택한다. 재무상태는 자산, 부채, 자본이 확인된 결산 기간만 시각화한다. 부채비율은 자본이 양수일 때만 계산한다.
- 현금흐름은 data/fundamentals의 원화 연간 또는 해당 보고서의 누적 원천값을 억 원으로 변환한다. 세 활동이 모두 확인되고 단일 법인번호에 연결된 종목만 포함한다. 같은 보고 기간에는 연결을 우선하고 접수번호가 큰 보고서를 우선한다. 상반기와 3분기 누적은 각각 동일 기준과 같은 보고서 종류의 과거 기간에만 연결한다. 누적을 개별 분기로 차감하지 않는다. 미확인 기간 종료일은 표시하지 않는다.
- 기업 비교는 동일 회계기간 라벨의 유효값 교집합을 선택한다. 결산월이 다를 수 있다. 첫 기간 대비 변화율은 첫 값이 두 회사 모두 양수일 때 각 원통화의 값으로 각각 계산한다. 예를 들어 100 × (현재 값 ÷ 첫 값 − 1)이다. 첫 기간 이후 적자 전환 시 −100% 미만도 가능하다. 배율을 다시 비율로 변환하지 않는다.
- 손익의 최신 행 전체가 결측이면 마지막 유효 기간 및 결측 안내를 함께 표시한다. 검색은 비상장 데이터에 들어 있는 업종명도 지원한다.

## 배포와 갱신

로컬 시험 뒤 다음 순서로 별도 Sites Worker를 조립한다. 세 번째 인수는 대상 사이트의 프로젝트 ID다. 빌드 결과는 GitHub에 커밋하지 않는다.

```sh
bash hosting/prepare.sh "$OUT" .. "$PROJECT_ID"
node tests/worker.mjs "$OUT" ..
node tests/finance.cjs
```

- 배포에 필요한 화면 파일과 선별한 공시 수치만 압축해 넣는다. 로컬 검토 경로, 원본 checkout, 키, 계정 자료는 배포하지 않는다. 국내는 [OpenDART 약관](https://opendart.fss.or.kr/intro/terms.do), 미국은 [SEC 사이트 정보 배포 안내](https://www.sec.gov/about/privacy-information)를 확인했다. 기업 공시 원문·이미지, 유료 시세, 로고를 복제하지 않는다. 별도 상업용 라이선스를 받은 것은 아니다.
- /db/index.json 조회 시 갱신 시각이 지났으면 백그라운드에서 원본 저장소 main의 메타데이터를 읽는다. earnings_kr, earnings_us, unlisted, fundamentals의 파일 목록은 색인을 게시한 main에서 읽고 경로와 체크섬 전체를 정렬해 manifest의 data_version과 대조한다. 바뀐 재무 원본만 base_commit에서 읽고 다시 파일별 SHA-256을 확인한다. base_commit에는 직전 색인이 남아 있을 수 있다. 웹의 ohlcv와 seg 목록도 동일하게 검증한다. 정상 시 한 시간, 처리 잔량이 있을 때는 약 2분 후 다시 확인이 가능하다. 한 번에 최대 8개 파일과 10개 기업을 처리한다. 처리 중단 시 마지막으로 저장한 상태부터 이어간다. 응답은 기존 정상본이므로 갱신 후 다시 열면 새 값이 표시된다.
- R2에 자료별 내용 지문을 키로 저장한 뒤 색인을 조건부 교체한다. 동시 실행은 임대 시간과 ETag로 제한한다. 누락·형식·코드·통화·기간 등 검증 실패 시 기존 자료를 유지한다. sync.at은 저장소 대조 시각이며 공시일과 다르다. remaining은 미처리 파일 수이고 held는 이번 대조에서 보류한 파일 수다. 갱신 중 일부 회사가 먼저 바뀔 수 있다.
- 자동 반영은 기존 색인에 등재된 기업의 실적·재무상태, 법인번호가 매핑된 현금흐름·세부 공시, 연결된 실적 랭킹 범위다. 신규 기업, 명칭·업종, 결산월 변경, 사업별 매출 구성과 새 법인번호는 전체 재빌드와 회귀 검토가 필요하다. 새 초기 자료로 배포할 때 기존 R2 색인과 충돌하지 않도록 facts 버전을 올린다. 사용자 관심 목록 경로는 유지한다.
- /account는 플랫폼의 인증된 사용자 ID에 해당하는 별도 키에 관심 기업 코드만 사용자가 직접 저장·합치기·삭제한다. 로그인 여부와 기기 저장은 독립적이다. 조건부 쓰기로 동시 변경을 막는다. 저장한 계정 목록을 삭제해도 기기 목록은 유지된다. 로그인하지 않은 사용자의 관심 기업은 서버에 전송하지 않는다.

## 지표 모음

- `/#company/KR-005930?view=explore`에서 재무 항목 또는 약어로 검색한다. 시점 잔액, 연간, 개별 분기, 같은 기간 누적을 구분한다. 공시값이 한 번만 있다면 같은 문서의 같은 단위에 한해 가로 막대로 비교한다. 연결과 별도는 공시 시계열에서 혼합하지 않는다. 회계 구분값이 없는 기존 실적은 미확인으로 표시한다.
- `node tests/indicators.mjs`는 로컬 데이터의 중복 기간, 유한 수치, 단위 변환, 단일 공시 연결과 산식을 검사한다. `node tests/explore.cjs`는 단일 공시와 시계열 탐색을 화면에서 검사한다.
- 글꼴은 [Pretendard Variable 1.3.9](https://github.com/orioncactus/pretendard/tree/v1.3.9)에서 한글·숫자 등 필요한 글자를 추려 DongulSans로 이름을 변경했다. 저작권과 OFL은 web/Pretendard-LICENSE.txt에 있다. 변경 시 fontTools와 Brotli가 있는 환경에서 데이터 빌드 이후 `python3 hosting/font.py PretendardVariable.woff2`를 실행한다. 미수록 문자는 시스템 글꼴을 따른다.

## 종합 차트와 자료 범위

- 예시 경로는 `#company/KR-005930?view=board`다. 연간·분기·최근 4분기 합계를 전환한다. 최근 4분기는 빠진 분기, 기간 변경, 명시된 회계 기준의 충돌이 있으면 합산하지 않는다. 듀퐁과 재무상태는 연간, 현금흐름은 같은 종류·회계 기준의 공시끼리 비교한다. 현금흐름과 같은 문서에 유형자산 취득액이 있을 때만 FCF를 산출한다.
- 사업과 주주 영역에 바로 가려면 `#company/KR-329180?view=board&focus=business`를 쓴다. 회사별로 확인되는 매출 구성, 지역, 내수·수출, 수주잔고, 비용과 보유주식 자료만 표시한다. 수주잔고는 기말 시점 잔액이다. 지역의 국내외 구분을 내수·수출로 치환하지 않는다. 주요 주주 집계에 개인 이름은 넣지 않는다.
- 국내 12월 결산 기업 중 공공데이터포털 연말 시총 자료와 기업명·코드·연도가 일치하는 기간만 비교한다. 같은 해 결산 이익 또는 자본이 양수일 때 해당 보통주 시총을 나눈 사후 배수다. 연말 자료가 4개 이상이면 관측값의 25·50·75백분위를 순위 (N−1)p에서 선형 보간한다. 소급 분포이며 과거 그날 이용 가능한 지표나 수정주가 밴드로 쓸 수 없다.
- 주가 버튼은 돈굴돈굴 GitHub의 공개된 날짜별 전 종목 파일만 읽는다. 메타데이터가 가리키는 커밋, SHA-256, 거래일, 공식 여부, 원화, 거래량·호가 범위, 종가 × 상장주식 수와 시가총액, ISIN을 검증한다. KRX 정규장 비수정 종가를 쓰며 전년도 확정 연간 수치를 분모로 한다. 유효한 거래일 수와 결산 기준은 차트 위에 표시한다.
- 주주·연말 시총·수주·사업 구성은 빌드 시점 자료다. 새 원천 필드가 코드에 등록돼도 실제 수치가 확보되기 전에는 화면에 추가되지 않는다. 추정치, 컨센서스, 수정주가 장기 밴드를 대신할 값을 생성하지 않는다.
- 확인한 공개 참고 화면은 [버틀러 기업 분석](https://www.butler.works/ko/companies/00126380?corpMiddlePanel=dashboard), [시각화 예시](https://www.butler.works/images/landing/feature-visualization.png), [모바일 예시](https://www.butler.works/images/landing/app-preview-center.png)다. 회원 전용 세부 지표 목록과 제공자 내부 산식은 확인하지 못했다. 돈굴돈굴의 자료로 독립 계산하며 각 차트의 수치와 기준에서 정의를 확인할 수 있다.
- 추가 검사는 `node tests/board.mjs ..`, `node tests/board.cjs ..`, `node tests/details.cjs`로 실행한다. 첫 검사는 2026년 12월 기준 표본을 포함한다. 브라우저 검사의 기본 주소는 http://127.0.0.1:4317/ 이다.

## 장기 추이와 실적 랭킹

장기 추이의 연평균 성장률은 첫 번째 차트에서 선택한 결산 시점을 기준으로 계산한다. 예를 들어 2023년을 선택하면 이후 연도는 계산에 사용하지 않는다. 표시 범위에서 같은 결산 기준의 연간 자료 또는 같은 분기까지의 연속된 분기 자료를 사용한다. 시작값과 끝값이 모두 양수이고 중간 구간에 결측이나 기준 변경이 없을 때만 `((끝값 / 시작값) ** (1 / 연수) - 1) × 100`으로 계산한다. ‘—’는 해당 기간을 비교할 수 없다는 뜻이다. 지표에 따라 성장률이 없는 경우가 있다. 막대·선 전환과 공유 링크는 선택 시점을 유지한다.

기업 URL의 view=history는 measure에 지표 키, hf에 a 또는 q, hy에 3·5·10 또는 전체인 0, hl에 선이면 1, period에 연도 또는 2026Q2 형식의 기간을 받는다. 순위는 #rank?freq=q&year=2026Q3 형식이다. 검색어는 다른 사람에게 공유하는 링크에 포함하지 않는다. 사용자가 보는 화면에서 guide.html을 열면 차트 예시와 기준을 읽을 수 있다.

- 국내 시총은 data/rank_monthly.json에서 분기 말, 같은 종목코드와 이름, 유효한 억 원 단위인 순위 자료만 표시한다. 미국 제품은 data/seg 파일의 모기업과 단위, 결산월을 확인한다. 장기 탭은 같은 회사의 검증된 기존 자료와 GitHub의 공개 이력 색인 및 해당 조각을 대조한다. 확인하지 못하면 저장된 수치를 보존한다. 최근 조회 후 10분간 같은 자료를 재활용한다.
- data/metadata/history/index.json은 새 수집기의 첫 실제 게시 이후 사용할 수 있다. 한국은 고유번호, 미국은 CIK로 구분한다. 비교열은 과거 최초 공개 시점의 수치로 간주하지 않는다. 분기 현금흐름은 회계연도와 범위가 맞는 누적 자료가 있어야 계산한다. 연간 주당순이익에서 누적값을 차감하지 않는다.
- 정기 갱신 점검은 공개 /db/index.json의 sync.at, remaining, held를 다시 읽는다. 새 기록이 없어도 기본 기업 수, 순위 색인, 실제 대표 기업의 자료와 기존 화면이 남아 있어야 한다. 기본 자료를 다시 배포하거나 수집 작업을 수동으로 실행할 필요가 없다. 이전 릴리스의 변경분과 새 전체 색인은 구분한다.
- tests/history.mjs는 기본 자료 전체, tests/history.cjs는 4개 폭의 실제 로컬 화면을 검사한다. 별도 검증용 이력이 없을 때는 LIVE=1로 공개 GitHub와 연결한 390px 화면을 확인한다. 조사 근거는 BENCHMARK.md에 기록했다.

## 비교와 검색

- 실적 랭킹과 관심 기업에서 두 기업을 고른다. 랭킹에서 선택한 기간을 비교 종료 시점으로 사용한다. 예를 들어 #compare/KR-005930/KR-000660?freq=q&keys=op&range=4&through=2026Q2는 두 회사의 2026년 2분기까지 공통 영업이익 4개 분기를 보여준다. 기간 중 누락은 건너뛰며 끊긴 선을 연결하지 않는다. 결산월이 다르면 실제 기간이 다를 수 있다.
- 기업명·종목코드 완전 일치가 약칭에 우선한다. SKT는 미국 티커와 국내 SK텔레콤 약칭을 모두 노출한다. 검색어를 여러 단어로 나누면 한 기업의 브랜드와 법인명 등 여러 필드에서 교차 검색한다.
- 호스팅의 facts/v6/는 회사 목록·실적·랭킹 갱신에만 사용한다. 이전 버킷 경로와 관심 기업은 삭제하지 않는다. 새 비상장은 검증된 기업 목록과 개별 실적이 맞아야 등록된다. 업스트림 신규 상장 종목이나 브랜드·로고 수정까지 자동 등록하는 기능은 아니다.
- tests/comparison-dom.mjs는 jsdom 26과 빌드된 JSON을 이용한다. PLOT_WIDTH로 SVG 너비를, 첫 인자로 공개 데이터 저장소 경로를 지정할 수 있다. tests/worker.mjs에 선택적으로 이전 색인 파일을 세 번째 인자로 주면 기존 회사가 유지되고 비상장만 늘어난 경우 증분 추가를 재현한다. 실제 브라우저 검사는 별도로 수행한다.

## 랭킹과 비교표의 과거 기간

- 원본에서 확보한 모든 적격 기간을 사용한다. 기업별 회계기간, 12월 결산, 매출 양수, 자료 갱신일이 달력 기간 말 이후라는 기준을 적용한다. 원본에서 특수 결산 주기를 확정하지 못한 기업은 별도 확인이 필요하다. 과거 랭킹은 당시 시장 전체 종목을 포괄하지 않는다.
- 랭킹 배열은 [기업 식별자, 기간, 매출, 영업이익, 순이익, 연결·별도 기준]이다. /db/rank/{rank}.json?market=KR, US 또는 UL로 필요한 시장만 받는다. 시장을 생략하면 전체가 나온다. 실적 금액과 비율의 계산 근거는 기업 상세와 같다. 연결·별도가 바뀌었다고 확인한 경우 전년 증가율은 제외한다. 기준이 없는 값은 그대로 두므로 확인 범위에 주의한다. 호스팅 캐시는 facts/v7/로 구분한다.
- 비교 그래프에서 원하는 시점을 누르거나 좌우 방향키와 Enter로 선택한다. 비교표의 기간 선택기로도 조작할 수 있다. inspect=2025Q4는 선택한 시점이며 through는 표시 기간의 끝이다. 국내 자료의 관련 공시번호는 확인되는 기간에만 직접 연결한다.

### 실적 랭킹과 지수 연도 링크

[2025년 지수 수익률 열기](https://dongul-finance.sparsehinny32.chatgpt.site/#rank?indexYear=2025)처럼 `indexYear`에 연도를 지정하면 지수 비교를 펼친다. 기업 결산은 `year`와 `freq`를 쓴다. 예를 들어 `#rank?market=KR&freq=q&year=2026Q3&indexYear=2025`는 국내 2026년 3분기 실적과 2025년 지수를 함께 연다. 주소창의 링크를 복사하면 같은 기간을 다시 볼 수 있다.

- 동일 화면에서 정렬·필터·결산 기간을 바꿀 때 기존 지수 표를 유지한다. 지수 영역을 접으면 주소에서 `indexYear`를 지운다. 기업 검색어는 새로 만드는 링크에 담지 않는다.
- 자료가 없는 지수 연도는 해당 연도 자료가 없다고 표시한다. 해당 시장에 선택한 기업 실적 기간이 없으면 기존 동작에 따라 가능한 최신 기간을 표시하고 주소도 맞춘다.
- 테스트는 조립된 데이터와 jsdom 26이 있는 환경에서 `node tests/comparison-dom.mjs ..`와 `node tests/market-links.mjs`로 실행한다. 후자는 네트워크 요청을 모의해 응답 지연, 닫기, 이동, 오프라인 배포본, 장애 후 재시도와 연도별 정렬을 검증한다.


### 비교에서 같은 기간을 읽는 법

- 차트를 누르거나 차트 밑 화살표로 앞뒤 공통 기간을 선택한다. 표의 기간을 누르면 같은 시점의 차트로 돌아간다. 주소의 `inspect`와 비교표, 차트 눈금, 가로 막대가 함께 바뀐다. 선택한 기업 순서와 색을 유지한다.
- 가로 막대는 차트에 보이는 전체 기간의 값으로 축을 고정한다. 음수는 영점 왼쪽, 양수는 오른쪽에 표시한다. 금액 단위는 같은 차트에서 통일한다. 첫 기간 대비 모드의 보조 열은 해당 시점의 원래 금액이다.
- 연간은 직전 연도, 분기는 전년 같은 분기와 비교한다. 이익률과 부채비율의 차이는 %p다. 기준 금액이 0일 때는 증감률을 계산하지 않는다. 누락, 불완전 기간, 확인된 회계 기준의 차이가 있으면 —로 표시한다. 양쪽 자료에 연결·별도 정보가 없으면 기존 차트의 기준 미확인 안내를 함께 확인한다.
- 전체 빌드 때 색인과 원본의 SHA-256이 다르면 작업을 중단하고 동기화가 완료된 동일 커밋을 기준으로 다시 만든다. 동기화 상태와 잠금은 내장 색인의 `version`별로 나눈다. 관심 기업과 내용 주소로 읽는 개별 보고서, 랭킹 경로는 유지한다. 예전 버전으로 복구할 때도 해당 배포의 상태를 그대로 사용한다.

## 장기 추이와 기업 비교에서 두 시점 고정하기

- 장기 추이의 첫 지표와 기업 비교 차트 아래에서 ‘두 시점 비교’를 연다. 2개 이상의 시점이 있을 때만 표시한다. 시작과 종료를 고르면 차트에서 해당 구간을 강조한다. 확대 화면에도 같은 표시가 남는다. 다른 관측점을 읽거나 막대와 선을 바꿔도 구간은 유지된다.
- 공유 주소에는 `span=2023_2025` 또는 `span=2025Q2_2026Q2`를 넣는다. 표시 범위 안에 두 값이 모두 있고 시작이 더 이를 때만 복원한다. 기간 단위, 지표, 표시 범위를 직접 바꾸거나 접으면 고정을 해제한다. 지표별 한 시점 조회와 연평균 성장률은 기존 조작을 따른다.
- 구간 증감액은 종료값에서 시작값을 뺀다. 시작값이 양수일 때만 구간 증감률을 계산한다. 백분율 지표는 차이를 %p로 표시한다. 두 분기 사이의 단순 변화는 전년 동기나 연평균 변화와 다르다. 기업별 표시 통화는 유지하며 환율을 적용하지 않는다.
- 장기 추이는 선택 지표의 유효 관측점, 비교는 모든 기업에서 사용 가능한 기간의 교집합만 이용한다. 중간 공백은 안내하고 값을 보간하지 않는다. 표시 행의 회계 기준이 달라지면 증감을 보류한다. 두 끝값이 있고 표시 구간의 기준 표기가 모두 없는 경우 미확인이라고 표시한다. 시가총액은 재무제표 연결 구분을 적용하지 않는다.
- 휴대폰에서는 각 기업의 값을 두 줄로 배치한다. 세로로 스크롤할 때는 선택을 유지하며 탭하거나 가로로 움직일 때 값을 바꾼다. 실제 기기별 스크롤 동작은 모의 입력 검증과 구별해 기록한다.
