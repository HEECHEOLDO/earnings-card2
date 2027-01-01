# 돈굴돈굴 기업 분석 운영

이 문서는 연결된 Sites 프로젝트에서 다음 실행이 이어받을 때 사용한다. 소스 저장소의 source 디렉터리 아래에 독립 앱이 있고 배포 대상은 루트 dist다. 개인 카드 제작 UI는 별도이며 변경하지 않는다.

## 원본과 배포

2027-01-01부터 GitHub `HEECHEOLDO/earnings-card2`의 `analysis-live/analysis`에서 함께 편집한다. 먼저 GitHub 루트 AGENTS와 WORKLOG, analysis/AGENTS와 WORKLOG를 읽는다. 기존 Sites 전용 체크아웃의 source는 검증한 GitHub 원본의 배포용 사본이다. 두 트리가 다르면 변경 근거를 확인하고 먼저 통합한다. GitHub 읽기 전용 실행에서는 새 코드를 Sites에만 올리지 않는다. GitHub에 이미 반영된 코드는 README의 빌드·검사와 배포 권한 확인을 거친다. GitHub 원본과 별도로 Sites 사본을 고치던 이전 절차는 여기서 종료한다.

## 자료 갱신과 확인

1. 인증 없이 공개 주소 https://dongul-finance.sparsehinny32.chatgpt.site/db/index.json 을 GET한다. 기본 스냅샷과 마지막 성공 자료 중 사용 가능한 목록을 바로 응답한다. 저장 자료가 갱신 대상이면 서버가 공개 GitHub HEECHEOLDO/earnings-card2의 main/data/metadata/manifest.json 과 4개 자료군을 확인한다. 최대 8개 변경 조각을 검증하고 버킷에 기록한다. 단순 검사 시 재배포하지 않는다.
2. 약 20초 후 같은 주소를 조회한다. sync.at은 한국시간 저장소 자료 대조 시각, remaining은 대기 건수, held는 보류 상태다. 대기가 남으면 150초 후 최대 2번 재조회하고, 자료가 지연되거나 실패한 원인을 구분한다. 대량의 변경을 한 번에 강제로 소진하지 않는다. 공개 원본 https://raw.githubusercontent.com/HEECHEOLDO/earnings-card2/main/data/metadata/manifest.json 의 checked_at_kst와 시점이 다르면 CDN 반영 시간과 수집기 상태를 확인한다.
3. items에서 KR-005930과 US-AAPL의 k로 /db/co/{k}.json, rank로 /db/rank/{rank}.json을 읽어 기간, 수치와 실적 랭킹을 맞춰 본다. 추가 재무·사업 이력은 GitHub data/metadata/history/index.json이 실제로 생성된 경우에만 SHA-256 및 기업 식별자를 확인한다. 아직 없으면 대기로 기록한다. 확인하지 못한 데이터를 0으로 보완하지 않는다.
4. 수집기 작업 이력은 GitHub에서 읽기만 한다. API 키, 개인 설정, 이용자의 관심 기업을 읽거나 출력하지 않는다. 금융 원천 API 추가 호출, 수동 Actions 실행, 백필 강행, 알림 발송, 새 일정 생성이나 연장을 하지 않는다.

## 집중 개발과 사용성 점검

연결된 일정의 진행 속도에 맞춰 한 차례마다 재현 가능한 문제를 찾고 실제 구현과 검증까지 이어간다. 이전 게시본과 WORKLOG.md를 먼저 보고 이미 해결한 항목은 건너뛴다. 다른 실행과 편집이 겹치면 수정하지 않고 검증에 집중한다. 원본 저장소와 사이트의 장기 운영을 방해하지 않는다. 공시 시점·단위, 모바일 글자와 터치, 검색어와 결과 일치, 비교 기간, 랭킹 이동, 관심 목록, 접근성, 느린 네트워크, 지표별 누락, 전체 회귀 순이다. 국내외 원문으로 근거를 보완하고 재현되는 불편이나 오류가 있는 경우만 좁게 개선한다. 불필요한 리디자인이나 새 투자 기능은 추가하지 않는다.

- 현재 연결된 Sites 소스와 GitHub 원본을 대조하고 별도 GitHub 작업 폴더에서 작업한다. 최신 공개 데이터 저장소를 별도 경로에 준비한 경우 python3 -I build.py [저장소 경로] 이후 node tests/model.mjs, node tests/history.mjs, 관련 재무 검사를 실행한다. 호스팅 화면은 Sites 미리보기 지침을 따른다. node tests/comparison-dom.mjs는 jsdom이 필요한 모의 동작 검사다. node tests/axis.mjs | python3 tests/axis.py는 fontTools에서 글꼴 폭과 SVG 좌표를 비교한다. 두 검사 모두 실기기와 구별한다.
- hosting/prepare.sh에는 기존 Sites checkout 경로와 데이터 저장소 경로, 기존 프로젝트 ID 순서로 전달한다. tests/worker.mjs는 Sites checkout과 데이터 저장소를 받는다. 실행 중인 버킷과 이전 게시 자료를 임의로 덮어쓰지 않는다. 새로운 자료 스냅샷으로 전환할 때에는 기존 수정 내역 누락을 검사한다. 기존 접속 권한과 주소는 유지한다.
- 배포 전 동일 조건 재현과 수정 후 검사, 320·390·768·1440px, 원문 수치 대조, 변경 전후 무결성 및 충돌 여부를 확인한다. 하나라도 검증할 수 없으면 게시하지 않는다. 변경이 있을 때만 기존 프로젝트에 새 버전으로 반영하고 다시 읽어 확인한다. 직전 버전으로 되돌릴 수 있도록 버전 번호와 검사 결과를 작업 일지에 남긴다.

## 비교 표본과 과거 이력 갱신

- 기존 스냅샷과 보조 자료는 분리한다. 첫 번째 자료는 build.py를 실행해 만든 web/db와 일치하는 커밋이다. 보조 자료는 같은 저장소의 최신 커밋에서 data/profile, data/metadata/manifest.json, data/metadata/files/profile.json 및 data/metadata/history만 읽는다. 설정을 바꾸지 않고 두 경로를 같게 둘 수도 있다.
- 로컬 검사 시 python3 hosting/industries.py 보조자료경로, python3 hosting/early.py 보조자료경로 순으로 실행한다. 웹용 파일은 web/db 아래에만 생성한다. node tests/insights.mjs 보조자료경로 기본자료경로 및 node tests/research-dom.mjs로 대조한다. 배포 준비는 bash hosting/prepare.sh .. 기본자료경로 프로젝트ID 보조자료경로 순이다. 자료군을 변경할 때에도 기존 기업 갱신과 랭킹 응답이 정상인지 tests/worker.mjs로 점검한다.
- /db/industry.json은 기업개황 분류 기준일 스냅샷이다. 평균 수치는 현재 불러온 랭킹에서 계산하므로 지급·거래 상태 판정에 사용하지 않는다. /db/early.json은 기본 자료보다 앞선 연간 공시의 보조 색인이다. 두 스냅샷은 배포 시 갱신한다. 장기 추이 화면은 기존 경로로 공개 저장소의 추가 공시도 병행 확인한다. 공시 링크는 해당 기간의 관련 공시다. 계산값은 여러 기간을 사용할 수 있다.
