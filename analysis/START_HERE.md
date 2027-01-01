# 돈굴돈굴 기업 분석

[공개 분석 앱](https://dongul-finance.sparsehinny32.chatgpt.site/)의 원본은 이 저장소의 **[analysis-live 브랜치 아래 analysis 폴더](https://github.com/HEECHEOLDO/earnings-card2/tree/analysis-live/analysis)** 에서 관리한다. main의 이 경로는 안내용이다. 원천 자료는 계속 main에서 읽는다. 카드 수집기는 수집 중에 main에서 다른 Python 파일이 변경돼도 게시를 보류하므로 분석 앱 코드 변경을 분리한다.

1. 최신 main에서 AGENTS.md → WORKLOG.md를 확인한다. 분석 브랜치의 [작업 규칙](https://github.com/HEECHEOLDO/earnings-card2/blob/analysis-live/analysis/AGENTS.md)과 [작업일지](https://github.com/HEECHEOLDO/earnings-card2/blob/analysis-live/analysis/WORKLOG.md), 두 브랜치의 최근 변경과 열린 PR을 확인한다.
2. `git fetch origin main analysis-live` 후 `git worktree add -b claude/finance-topic ../finance-topic origin/analysis-live`로 별도 작업 폴더를 만든다. 작업명은 매번 다르게 쓴다.
3. [빌드·검사·배포 절차](https://github.com/HEECHEOLDO/earnings-card2/blob/analysis-live/analysis/README.md)를 따른다. 분석 앱 변경의 PR 대상은 analysis-live다. 분석 브랜치 전체를 카드 원본 main에 병합하지 않는다. Sites 배포 권한이 있는 담당자가 검증한 GitHub 원본을 기존 프로젝트에 수동 게시한다. GitHub 푸시만으로 분석 앱이 배포되지 않는다.
