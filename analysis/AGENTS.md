# 돈굴돈굴 기업 분석 공동 작업

- 정본은 [HEECHEOLDO/earnings-card2의 analysis-live/analysis](https://github.com/HEECHEOLDO/earnings-card2/tree/analysis-live/analysis)다. [운영 사이트](https://dongul-finance.sparsehinny32.chatgpt.site/)는 별도 Sites 프로젝트다. Sites의 source는 GitHub analysis와 같은 트리를 유지한다. 한쪽에만 남은 변경이 있으면 먼저 비교하고 작성자의 원본을 보존한다.
- 루트 AGENTS.md → 루트 WORKLOG.md → 이 문서 → 이 폴더 WORKLOG.md와 OPERATIONS.md 순으로 읽는다. 최신 main, 열린 PR과 최근 커밋을 확인한다. 관련 변경과 예상 영향을 한국어로 먼저 알린다. 에이전트별 별도 브랜치와 별도 작업 폴더를 사용한다. 카드 제작 화면과 원천 수집기 변경은 별도 작업으로 분리한다.
- 분석 사이트를 수정할 때는 GitHub의 analysis에서 먼저 수정한다. 읽기 전용 작업에서는 검토와 재현만 하거나 패치를 인계한다. 예약 작업도 Sites에만 독자 변경을 올리지 않는다. 두 작업자가 같은 파일을 고치는 중에는 함께 덮어쓰지 않는다. 문서만 달라도 확인하고 양쪽 일지를 보존한다.
- data, catalog, web/db, dist는 직접 편집하지 않는다. 공개 GitHub에는 분석 앱 원본, 테스트, 문서와 필요한 정적 자산만 포함한다. .env, 인증 파일, .openai, 토큰, 키, 사용자 설정, 임시 산출물은 올리지 않는다. 원문 비밀값을 로그에 찍지 않는다. 금융 API 직접 호출, 수동 수집, 강제 푸시를 하지 않는다.
- [README의 실행·배포 절차](README.md)를 따른다. 리베이스 전과 일반 푸시 직전에 저장소 루트에서 `python3 -I tools/check_parallel.py`를 실행한다. 1이면 원격 상태를 확인해 새 변경을 통합하고 재검증한다. 2이면 겹치는 양쪽 변경을 비교하고 직접 해결한다. 리베이스 전과 푸시 직전 `sh analysis/check_release.sh`로 analysis-live 원격도 대조한다. 분석 앱의 PR과 통합 대상은 analysis-live다. 검사 실패 중에는 푸시하지 않는다. 실행 중인 수집기가 Python 변경을 게시 충돌로 판정할 수 있으므로 반영 시각도 확인한다.
- 변경 전후를 같은 입력으로 확인한다. 실제 0과 결측, 연간과 분기·누적, 연결과 별도, 세전이익과 영업이익을 구별한다. 한국어 커밋으로 변경 파일만 반영한다. 검증과 미검증, 한계, 복구 경로를 WORKLOG에 남긴다.
- 배포 권한을 가진 담당자가 GitHub 커밋과 Sites 원격을 다시 대조한 뒤 기존 프로젝트에 배포한다. 접근 설정과 주소를 유지한다. GitHub Pages와 Sites의 배포 성공을 각각 확인한다. 배포 후 결과와 두 커밋은 루트 WORKLOG에 남긴다. 기존 Sites 버전을 보존한다.
