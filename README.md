# 돈굴돈굴

기업 실적·주가·투자 자료를 읽고 카드와 영상을 만드는 정적 웹사이트다. GitHub Pages가 `main`의 HTML·JS·CSS와 미리 수집한 JSON을 제공한다. 사이트 실행에는 API 키나 별도 빌드가 필요 없다.

[사이트](https://heecheoldo.github.io/earnings-card2/) · [카드 목록](https://heecheoldo.github.io/earnings-card2/catalog.html) · [데이터 상태](https://heecheoldo.github.io/earnings-card2/status.html)

## 처음 작업할 때

[작업 규칙](AGENTS.md)과 [최근 변경](WORKLOG.md)을 읽고 [개발 안내](docs/development.md)에서 담당 파일을 찾는다.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

브라우저에서 [국내 실적](http://127.0.0.1:8000/index.html?code=005930)을 연다. 파일을 직접 열면 브라우저가 JSON 요청을 막을 수 있다. 일부 차트·서체·배경 제거 기능은 외부 라이브러리가 필요하다.

| 작업 | 시작할 파일 |
| --- | --- |
| 새 탭, 메뉴 순서, AI용 카드 설명 | [탭 설정](config/tabs.json) · [공통 메뉴 생성기](add_tab.py) · [새 탭 템플릿](tools/new_tab.py) |
| 실적 화면과 이미지 편집 | [공통 실적 로직](earnings-common.js) · [계산](assets/scripts/earnings-series.js) · [그래프](assets/scripts/earnings-charts.js) · [공통 스타일](assets/styles/earnings.css) · [이미지 편집기](assets/scripts/earnings-overlay.js) |
| 새 인포그래픽 | [카드 정의](infographic-data.js) · [그림 함수](infographic-draw.js) |
| 수집 시각·담당 스크립트 | [자동화 실행 경로](docs/workflows.md) |
| 자동 게시 및 충돌 처리 | [담당 경로](config/collectors.json) · [게시 도구](tools/publish_data.py) · [자료 검증](tools/validate_data.py) |
| 이상 수치, 누락, 지연 | [공통 검사](data_checks.py) · [상태 점검](check_health.py) |
| 구조·테스트·회귀 점검 | [프로젝트 검사](tools/check_project.py) · [브라우저 검사](tools/check_reliability.js) |

## 기본 점검

Python 3.12와 Node.js 20 이상을 기준으로 한다. 프로젝트용 가상환경에서 실행한다.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements-dev.txt
python3 -I tools/check_project.py
python3 -I tools/validate_data.py
node tools/check_earnings.js
```

브라우저 검사와 새 탭 추가 방법은 [개발 안내](docs/development.md)에 있다. 공개 사이트에 들어가는 자료와 개인 개발용 설정을 구분한다. 인증 키와 임시 파일을 커밋하지 않는다.
