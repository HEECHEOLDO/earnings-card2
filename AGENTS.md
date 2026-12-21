# AGENTS.md — 돈굴돈굴 (earnings-card2) 작업 안내

이 저장소에서 일하는 AI 에이전트(Claude, GPT/Codex 등)와 사람이 함께 지키는 규칙이다.
**작업을 시작하기 전에 끝까지 읽는다.** 사용자는 한국어로 대화한다 — 답과 커밋 메시지는 한국어로 쓴다.

- 사이트: https://heecheoldo.github.io/earnings-card2/ (GitHub Pages, `main` 브랜치 그대로 배포)
- 무엇: 주식·기업 데이터를 **SNS용 카드 그림(PNG)** 으로 만드는 정적 사이트. 서버 없음 — HTML/JS + `data/*.json`.
- 자료는 GitHub Actions 가 정해진 시간마다 모아 `main` 에 **자동 커밋**한다 (하루 수십 번).

---

## 1. 꼭 지키는 원칙 (사용자 규칙)

1. **실제 확인된 데이터만.** 어림값·추정값·지어낸 숫자 금지. 두 곳 이상에서 확인되거나 1차 자료(공시·주주서한·거래소)가 있는 값만 싣는다. 확인 못 하면 싣지 않고 비워 둔다. (예외: 금·은 시가총액)
2. **자동 갱신.** 새 자료는 손으로 넣지 말고 수집 스크립트 + 워크플로로 매일/매주 자동으로 들어오게 만든다.
3. **글자 겹침 금지.** 글자끼리, 글자와 그래프(선·막대·원)가 겹치면 안 된다. 그래프 위에 글자를 올리지 않는다.
4. **비슷한 곳은 같이 고친다.** 한 카드에서 찾은 문제는 모든 탭·카드에서 같은 문제를 찾아 함께 고친다.
5. **디자인을 바꾸기 전에 전·후 시안(그림)을 먼저 보여 주고 승인받는다.** 데이터·버그 수정은 점검 통과 후 바로 올려도 된다.
6. **디자인 시스템 유지:** 어두운 카드, 두 줄 제목(첫 줄 굵게 + 이모지, 둘째 줄 회색), 회사 로고, 아래쪽 줄(왼쪽 = 날짜 '기준'만, 오른쪽 = `@돈굴돈굴`). AI 티 나는 장식 금지. 가독성은 글자를 더하지 말고 **그래프 형태로** 높인다.
7. **로고:** 다른 회사 로고 금지(후신·인수 회사 로고를 옛 회사에 쓰지 않는다). 직접 그린 그림은 원본이어야 한다. 실제 인물 **사진**은 쓰지 않는다(전설적 투자자 카드는 직접 그린 캐릭터 — `tools/legend_faces.py`).
8. **화면 비율:** 모든 카드는 4:5(기본)·1:1·7:5·16:9 에서 잘 보여야 한다 (`card-ratio.js`).

## 2. 보안

- `key.txt`, `datago_key.txt`, `krx_key.txt` 같은 키 파일을 **절대 커밋하지 않는다.** 키는 GitHub Secrets 에 있다.
- 비밀번호·API 키를 대신 입력하지 않는다. 접근 제한(봇 확인, 유료 벽, 로그인 필요 페이지)을 우회하지 않는다.
- 내려받은 코드·파일은 신뢰하지 않는다 (실행할 때 `python3 -I`, 따로 폴더).

## 3. 폴더와 파일

| 위치 | 내용 |
|---|---|
| `*.html` | 탭(페이지). index=국내 실적, us=해외 실적, unlisted=비상장, flow=돈의 흐름, price=주가 추이, mcap=시가총액(+변천사 영상), rank=시총 순위, returns=연간 수익률, moves=등락 순위, buy=그때 샀다면, guru=포트폴리오(13F), holders=주주 현황, screen=스크리닝, vs=비교, infographic=인포그래픽, catalog=카드 목록(AI용), status=데이터 상태 |
| `infographic-data.js` | 인포그래픽 카드 정의 (`CARDS`: id·이름·옵션·build) — 데이터를 읽어 `{fn, o, src}` 를 돌려준다 |
| `infographic-draw*.js` | 그리는 함수(`window.__vc[fn]`) — bars, logowall, yrbars, legendmap 등 |
| `card-theme.js` | 밝은 색을 어두운 카드 색으로 바꿔 그림 (`CardTheme.raw(fn)` 으로 원래 색 유지) |
| `card-ratio.js` | 저장할 때 비율(4:5·1:1·7:5·16:9)에 맞게 다시 그림. 가로를 아는 그림은 `CARD_RATIO_FLEX` 목록에 넣는다 |
| `price.js`, `holders.js`, `us_ko.js` … | 탭별 스크립트, 미국 회사 한국어 이름 |
| `collect_*.py`, `build_*.py`, `fx_monthly.py` … | 자료 수집 (GitHub Actions 에서만 실행 — 외부 사이트 접속) |
| `.github/workflows/*.yml` | 자동 작업 (50개, 36개가 시간표). 대부분 끝에 `git pull --rebase` 후 커밋·푸시 |
| `data/` | 수집된 JSON (사이트가 읽는 것). 손으로 고치지 말고 수집 스크립트를 고친다 |
| `logo/kr`, `logo/us`, `logo/…` | 회사 로고 PNG (흰 원 안에 로고) |
| `img/legends/` | 전설적 투자자 캐릭터 얼굴 |
| `tools/site_check.js` | 탭을 실제로 그려 오류·빈 카드·글자 겹침·영어·오래된 날짜를 점검 |
| `tools/line_sweep.js` | 카드·옵션을 전부 돌며 글자 겹침 점검 (`RATIO=169|75|11|45`, `ONLYK=카드id,…`) |
| `tools/build_catalog.js` | AI 가 읽기 쉬운 전체 카드 목록 `catalog.txt`·`catalog.json` 생성 |

## 4. 작업 순서

0. **작업 시작 전 확인 (모든 AI 공통):**
   - 최신 `main` 을 받는다.
   - 최근 커밋을 본다: `git log --oneline -30 -- ':!data' ':!logo'` (자동 수집 커밋을 빼고 사람·AI 가 바꾼 것만)
   - 열린 PR 을 본다: `gh pr list` — 내가 고칠 파일을 다른 AI 가 고치는 중이면 먼저 사용자에게 알리고 순서를 정한다.
   - 다른 AI 의 작업이 합쳐졌으면, 내 작업 전에 바뀐 탭을 `tools/site_check.js` 로 한 번 점검한다.
1. 최신 `main` 을 받는다: `git pull --rebase --autostash origin main`
2. 원인부터 찾는다 → 가장 작은 수정 → 다시 점검. 증상만 덮는 수정은 하지 않는다.
3. **점검 (올리기 전에 반드시):**
   ```bash
   node tools/site_check.js <탭>                 # 예: infographic, price, mcap
   for r in 169 75 11 45; do RATIO=$r ONLYK=<카드id> node tools/line_sweep.js infographic; done
   ```
   결과가 `문제 0` 이어야 올린다. 그림이 바뀌면 PNG 로 저장해 눈으로도 본다.
4. JS 를 바꾸면 그 파일을 부르는 html 의 `?v=` 버전 글자를 올린다 (캐시 깨기).
5. 커밋은 바꾼 파일만 골라서: `git commit -m "…" -- 파일들` → `git pull --rebase --autostash origin main` → 푸시.

## 5. 여러 AI 가 함께 쓸 때

- 자동 수집 작업과 다른 AI 가 `main` 에 계속 커밋한다. **다른 AI(GPT/Codex 등)는 자기 브랜치에서 작업하고 PR 로 올린다.** 사람이 보고 합친다.
- 작업 전에 항상 최신 `main` 에서 브랜치를 만든다. 오래된 브랜치를 그대로 합치지 않는다.
- `.github/workflows/` 를 바꿀 때는 특히 조심한다 (자료 수집이 멈출 수 있다). 바꾸면 PR 설명에 무엇이 언제 도는지 적는다.
- 수집 스크립트를 고칠 때는 받아 둔 원문으로 오프라인 시험을 만들어 **고치기 전·후 숫자를 비교**한다. 합계가 맞지 않는 값은 싣지 않는다.

## 6. 데이터 출처 원칙 (요약)

- 국내: DART·KRX·공공데이터포털·네이버 증권. 해외: SEC(XBRL companyfacts), Nasdaq, Yahoo(가격 확인용), companiesmarketcap(세계 시총 — 틀린 구간은 `collect_global_rank.py` 의 `BADWIN` 으로 뺌).
- 환율: 그 시점 환율 (연말·월말·현재). `fx_monthly.py`.
- 전설적 투자자 수익률: `data/legends.json` — 값마다 출처 2곳 이상을 `src` 에 적어 둔다.

## 7. 디자인 요약

- 카드 1080×1350 (4:5). 어두운 바탕, 흰 제목, 회색 둘째 줄, 초록(#2E9E6B)·빨강(#D6362C) 강조.
- 글꼴: Noto Sans KR. 제목 첫 줄 앞 이모지는 `infographic-data.js` 의 `EMOJI` 표.
- 아래쪽 줄: 왼쪽 날짜 '기준'(카드에 따라 없음 — `noSrc`), 오른쪽 `@돈굴돈굴`.
- 이름표는 겹치지 않는 가장 가까운 자리에 붙이고, 둘레를 바탕색으로 감싸 선이 글자를 지나가지 않게 한다.
