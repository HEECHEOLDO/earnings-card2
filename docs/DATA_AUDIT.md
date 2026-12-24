# 금융 데이터 확장 인수인계

2026-12-24 한국 시각 기준 · 원본 [a4d68bf1](https://github.com/HEECHEOLDO/earnings-card2/commit/a4d68bf1) · [사용법](DATA_API.md) · [상태 목록](../data/metadata/manifest.json) · [기존 공시 참조](../data/metadata/receipt_index.json)

**검토 브랜치에서 검증한 1차 범위다.** 병합 전에는 운영 수집기에 적용되지 않는다. 외부 프로그램은 공시 참조와 파일 지문을 지금 읽을 수 있다. 신규 원천 자료 5종은 첫 실수집 전이므로 모두 pending이다. API 한도나 공개 조건을 확인하지 못한 추가 요청은 하지 않는다.

## 12월 24일 추가 점검

- [운영 기준 395a3e2f](https://github.com/HEECHEOLDO/earnings-card2/commit/395a3e2f)으로 색인을 다시 계산했다. 아래 최초 조사와 집계 기간은 그대로 두었다. 국내 시총 순위 기준일은 12월 4일이고 미국은 12월 23일이다. 화면에서 사용 가능한 12월 23일 네이버 시총과 국내 공식 순위는 별개다. 외부에서는 `rank.market_asof`를 확인한다.
- [국내 게시 중단](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51473221962) 당시 양쪽이 SOX 파일에 썼다. 국내·미국 주가 작업이 갱신을 생략하지 않고 성공하면 [지수 전용 작업](../.github/workflows/collect_indices.yml)을 호출한다. 두 호출은 같은 실행 그룹에서 순서대로 최신 main을 읽고 게시한다. 지수 12개와 코인 7개는 게시 담당 파일을 구분한다.
- 지수 수집 주기나 금융 API 호출을 추가하지 않았다. 지수 실행마다 별도의 러너 준비와 체크아웃, 변경 시 별도의 커밋 및 Pages 배포가 생길 수 있다. 실제 소요 시간은 병합 뒤 확인한다. 지수 게시가 실패해도 직전에 성공한 주가 게시는 보존된다.
- 시총 게시 시 두 시장에 보통주가 각각 50개 이상인지 검증한다. 종목 중복, 0 이하 시총, 종목 원본과의 시장·금액 불일치도 보류한다. 이 검사는 자동 게시 경로에 적용된다. 화면이 직접 받은 응답이 변조되거나 별도 수동 게시로 검증을 건너뛰는 경우까지 보장하지 않는다.

## 조사 범위와 우선순위

원본 data 아래 JSON 17,077개와 텍스트 1개를 열어 지문을 계산하고 기존 수집 경로·설정과 대조했다. 수집기 소스 검색, 예산·분기 조건 확인, 51개 기존 워크플로 전체의 YAML·셀 명령 분석을 수행했다. 모든 공급자의 과거 응답과 개별 숫자를 재확인한 것은 아니다. [실행 경로 전표](workflows.md)와 [작성자별 경로](../config/collectors.json)에서 수집기를 찾는다.

|분류|사용할 범위와 판단|
|---|---|
|A 보유|국내 실적과 시세·수익률, 재무상태 요약, 손익 흐름, 발행·자기주식 일부, 지수 3종, 시장 수급·등락, 공모·자사주, 분할 일부, 환율·기준금리·한국 10년물 등. 기존 출처와 단위 유지. 네이버·CNBC 등 기존 비공식 출처를 공식 확정으로 격상하지 않는다.|
|B 계산|PER·PBR·ROE 등은 조건이 맞는 자료로 외부에서 계산한다. 당기와 누적, 통화, 수정 기준을 맞추기 전에는 계산하지 않는다. 시장별 거래대금은 완전한 일별 종목 자료가 있을 때만 합산한다.|
|C 응답 재사용|전체 재무제표 현금흐름·손익·재무상태 추가 항목과 가중평균주식수, 회사개황·고유번호·발행주식 총수, 기존 목록에서 확인되는 공시, 시세 V3 전 종목 응답. [매핑과 수집 경계](../source_capture.py) 참조.|
|D 부분 확보|2015년 이후 재무제표 전 기간, 과거 상폐사, 과거 주식 수·상장/폐지일·업종명·종목 유형, 정정 전 공시·종목 변경·조정계수와 거래정지 확인. 기존 비상장·상장·주주·흐름 자료의 기준일과 공시번호를 먼저 조인한다.|
|E 추가 호출 필요|전 유형 일자별 공시 목록과 원문, CB·BW·EB·거래재개 등 확정 사건과 효력일·금액, 감자·합병·종목 변경의 법적 연결, 개별 기업 누락 기수, 한국 3년물·소비자·생산자물가 등 별도 시계열. 공시 분류는 현재 정기·감사·일부 주요사항 등 기존 조회의 부분집합이다.|
|F 권리·별도 API 확인|KRX 직접 API의 업종지수·시장/업종 PER·PBR, VKOSPI, 종목별 수급·외국인 보유·공매도·신용, 장기 원시 시세. 계약·재배포 가능 여부 또는 사용 계정 승인이 미확인이다. 유료라고 단정하지 않는다.|
|G 현 자료로 확인 불가|실제 과거 공시 시각, 보존되지 않은 정정 전 숫자, 개별 사건의 숨은 조정계수, 완전한 과거 시장 구성. 가격비율이나 접수번호로 추정하지 않는다.|

## 실제 확보와 결측

|대상|확인한 자료|범위와 결측|
|---|---:|---|
|국내 실적|3,046/3,046|현재 목록과 파일 일치율 100%. 연간 2016~2026 22,852행, 분기 2023Q1~2026Q3 26,946행. 전 기업의 전 기간을 뜻하지 않는다.|
|기존 실적 내 구분·접수번호|연간 fs 2,628, receipt 55|분기 fs 3,437, receipt 106. 비어 있는 값은 다른 시점의 자료로 채우지 않는다.|
|기존 공시 포인터|2,915종목 5,442개|주주 2,904개와 손익 흐름 2,538개. 종료일 2024-03-31~2026-10-31. 같은 공시가 두 경로에 있을 수 있다. 공시 원문을 새로 받은 건수가 아니다.|
|국내 차트|일봉 2,702/2,712|99.63%, 일봉 없음 10개 0.37%. 일봉 2025-10-10~2026-12-23, 주봉 2015-12-04~2026-12-23. 빈 일봉을 거래정지로 판단하지 않는다.|
|정규장 종가|444일 1,277,962건|2025-03-04~2026-12-23. 공식 형식 443일, 네이버 임시 12-23 하루. 등록 휴장일을 제외한 평일 공백 후보 0. 종목별 상장 기간 검증과 구별한다.|
|현금|2,462종목|종료일 2025-12-31~2026-09-30. 금융사 등 제외로 분모 미확인.|
|주주·손익 흐름|2,904·4,153파일|현재 색인 2,842·3,981개 모두 연결. 추가 보관분 유지. 손익 흐름은 해외·비상장 포함.|
|스크리닝·국내 시총·기준점|2,788·2,675·2,616|종목 선정 기준이 달라 단순 차감하지 않는다.|
|지수·시장|코스피·코스닥·코스피200, 시장 단위 수급|등락 집계 2025-03-05부터, 수급 2025-11-20부터. 신규 종목별 수급은 0건.|
|신규 원천 5종|추가 실수집 0건|기존 응답을 앞으로 재사용한다. 재무·주식·공시·회사개황·OHLCV의 실제 충족률은 첫 집계 후 산출한다.|

## 공급자별 한도와 증액

|공급자|공식 근거와 현재 적용|
|---|---|
|[OpenDART](https://opendart.fss.or.kr/guide/detail.do?apiGrpCd=DS003&apiId=2019020)|020은 일반적으로 20,000건 이상이지만 키마다 설정이 다르다. 021은 조회 가능 회사 수 제한이다. [이용약관](https://opendart.fss.or.kr/intro/terms.do)상 인증정보 공유·복수 키 발급 금지. 금융감독원 공시 사실값과 원문 링크만 취급한다. 원문 ZIP·임직원 개인정보·인증정보를 싣지 않는다. [이용현황](https://opendart.fss.or.kr/mng/apiUsageStatusView.do)에서 계정 기준을 확인하고 필요 시 금융감독원에 허용량 변경 가능 여부를 문의한다.|
|[금융위·공공데이터포털 주식시세 V3](https://www.data.go.kr/data/15094808/openapi.do)|개발계정 신청 가능 10,000, 운영계정은 활용사례 등록 후 증설 신청 가능. 공공누리 제1유형 출처 표시. 출처는 금융위원회 주식시세정보, 한국거래소 제공이다. 1,000개 단위 페이지를 재사용한다. 관세청 서비스 한도와 공유로 가정하지 않는다.|
|[KRX 직접](https://openapi.krx.co.kr/)|이번 V3과 다른 서비스다. 직접 서비스 한도와 공개 재배포 권한은 미확인이다. 개별 약관을 확인한 뒤 활용신청한다.|
|[관세청](https://www.data.go.kr/data/15101609/openapi.do)·[ECOS](https://ecos.bok.or.kr/api/)|현재 서비스별 승인량·실사용량 미확인. 기존 Secret으로 접근하는 수집 경로를 계측한다. 포털 운영계정 증액 또는 한국은행 인증키 이용 문의가 필요할 수 있다.|
|[미국 BLS](https://www.bls.gov/developers/api_faqs.htm)·[SEC](https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data)|BLS 미등록 25회/일, 등록 500회/일, 10초당 50회. SEC 총 초당 10회. collect_us의 공통 경로와 BLS를 계측하며 13F 등 다른 프로그램의 SEC 전량은 미확인이다.|
|[Alpha Vantage](https://www.alphavantage.co/support/) 등|가입 등급·실제 잔량·다른 해외 시세 제공처 약관 미확인. 기존 일부 요청만 계측하며 신규 재배포하지 않는다.|

그 밖의 초당·분당·초기화 시각은 공식 근거 미확인이다. 원장 날짜는 한국 시각이며 실제 제공처 초기화 시각의 보장이 없다. OpenDART 예산은 국내 실적 12,000, 현금 3,000, 타법인 출자 2,500, 비상장·감사 합산 1,500, 5% 지분 1,000이다. 추가로 주주 5,000/실행, 손익 흐름 4,500/일 목표, 상태 검사 60/실행을 고려하면 단순 설정 합은 29,560이다. 이 합은 실제 사용량이나 최대치를 나타내지 않는다. 흐름 부문별 300, 직원·시장 이벤트, 로고·분할 확인 등의 별도 호출과 수동 입력도 있다. 보고서 시즌과 예약 재시도에는 업무가 겹칠 수 있다. 기존 예산을 축소하지 않았다.

### 운영 및 복구

- 한국 시간 국내 실적 02:00, 주주 06:17, 타법인 06:47, 현금 08:41 및 예비 18:13, 국내 주가 16:40 이후. 전체 시간은 [실행표](workflows.md)에 UTC로 표시한다. 신규 집계는 15:25와 00:25 KST다. 금융 API 인증 권한을 사용하지 않는다. 기존 collect_econ.py의 main 변경 시 자동 실행 트리거는 그대로다.
- [계측기](../source_capture.py)는 성공한 동일 재무제표를 프로세스별 최대 32건, 300초 동안 독립 복사로 재사용한다. 기업·연도·보고서·연결 구분을 확인한다. 동일 프로세스 시험에서 2회가 1회로 줄었다. 서로 다른 작업 간 정정 여부가 확인되지 않은 캐시를 공유하지 않는다. 관세청 전년도 3304 확인 응답은 본 수집에 재사용해 정상 수집당 1회 절약하며 평문으로 키를 재전송하지 않는다. 실제 총 절감량과 운영 후 호출량은 미측정이다. 신규 금융 원천 추가 요청은 0회다.
- 기존 28개 YAML에는 원래 예산과 예약 시간을 유지하고 main 전용 계측과 작업 끝의 독립 업로드를 추가했다. [단일 작성자](../tools/source_inbox.py)는 같은 저장소의 허용된 main 실행·경로·체크섬을 검증하고 압축 파일을 메모리에서만 읽는다. 7일간 보존하고 회당 최대 120개를 처리한다. 35일 보관한 산출물 ID로 중복 처리를 방지한다. 계획된 집계가 7일 넘게 실패하면 폐기된 기록은 복구할 수 없다. 강제 취소 전의 미전송분과 실행이 건너뛰어진 경우는 미계측으로 남는다. GitHub API 조회는 새 산출물마다 실행 확인과 다운로드 2회에 목록 조회를 더한다.
- 이 원장은 지연 집계다. 계정 전체의 실시간 원자적 호출 배분기는 아니다. 한도·남은 필수 예산·계측이 완전할 때만 80%에서 선택 호출 여유를 절반으로, 90%에서 0으로 제한하는 함수를 시험했다. 현 설정에서는 전부 extra=0이다. 기존 필수 작업 간 한도 소진까지 방지한다고 볼 수 없다. 추가 작업 활성화 전에는 제공처 잔량 확인과 실행 전 중앙 예약·취소 조정이 필요하다.
- [일괄 TXT](https://opendart.fss.or.kr/disclosureinfo/fnltt/dwld/main.do)는 IFRS XBRL 제출 회사에 한하며 정정 시 값이 달라질 수 있다. [XBRL](https://opendart.fss.or.kr/guide/detail.do?apiGrpCd=DS003&apiId=2019019)은 접수번호별 원문 확인 수단이다. [주식의 총수](https://opendart.fss.or.kr/guide/detail.do?apiGrpCd=DS002&apiId=2020002)도 기존 응답만 사용한다. 일괄 자료는 시점·권리·중복 판별 후 누락분만 도입한다. 확정 여유량이 없어 장기 백필 실행기와 종료 예정일은 미정이다.
- 기존 JSON은 약 123.7 MB, 초기 메타데이터 약 2.9 MB다. 용량 계획 시나리오는 250일 × 3천 행 × 100바이트로 시세 약 75 MB, 3천 회사 × 4회 × 2 KB로 재무 약 24 MB다. 합계 약 99 MB/년은 두 유형의 비압축 계획량이다. 정정·공시·Git 이력·카탈로그 반복 변경은 별도다. 1일 두 번 × 365일 = 연 730회 집계 예약이며 회당 25분 제한, 업로드는 기존 실행당 최대 2분이다. 실제 러너 분과 저장공간 증가는 운영 전 미확인이다. 파일 20 MiB부터 게시 보류, 장기적으로 연도별 읽기 전용 압축 스냅샷과 증분 색인을 분리하는 방식을 권장한다. 별도 서비스에 가입하지 않았다.
- 원본 보존·검증·실행 결과는 [작업 일지](../WORKLOG.md)를 참조한다. 같은 항목의 정정은 이전 버전을 보존한다. 시세 원본의 확정값 충돌은 자동 교체하지 않고 검토 대상으로 남긴다. 긴급 복구 시 코드 커밋만 되돌리고 이후 수집된 이력은 지우지 않는다.

## 실제 Actions 기록

기준은 한국 시간 2026-11-24~12-23과 그중 12-17~23이다. 14개 워크플로 873개 실행을 생성일로 분류했다. workflow_dispatch에는 지킴이 재실행도 포함된다. 아래 계수는 GitHub Actions의 종료 문구를 읽을 수 있었던 성공 작업의 부분합이다. 개별 요청 시각·실패 작업·누락 로그는 복원하지 않았다. 작업이 자정을 넘으면 공급자의 날짜와 다를 수 있다. 합산 행은 다른 시스템이 같은 키로 보낸 호출을 포함하지 않는다.

|작업|30일 실행|예약|dispatch|실패|7일 실행|
|---|---:|---:|---:|---:|---:|
|collect|40|29|11|0|14|
|collect_anchor_kr|120|100|20|2|34|
|collect_cash|65|35|30|1|28|
|collect_econ|40|30|9|0|14|
|collect_emp|4|1|3|1|4|
|collect_flow|194|103|48|2|72|
|collect_holders|37|30|7|0|12|
|collect_kr5|38|29|9|0|14|
|collect_krcorp|53|22|31|2|12|
|collect_market|83|64|17|2|27|
|collect_prices|73|48|25|1|32|
|collect_rank|38|30|8|0|14|
|collect_unlisted|54|29|25|1|16|
|health|34|29|5|0|10|

계수 열은 확인한 실행 수, 호출 합계, 달력 일평균, 관측 최대 일합 순이다. 돈의 흐름은 별도 자체 일계라 실행 수 대신 일수를 적었다. 이 수치로 잔여량을 계산하지 않는다.

|대상|7일|30일|
|---|---|---|
|collect|7 / 42,377 / 6,053.9 / 11,974|30 / 189,119 / 6,304.0 / 11,986|
|collect_cash|21 / 55,987 / 7,998.1 / 10,508|49 / 129,223 / 4,307.4 / 19,011|
|collect_holders|12 / 35,925 / 5,132.1 / 6,004|37 / 108,202 / 3,606.7 / 8,994|
|collect_krcorp|12 / 4 / 0.6 / 3|50 / 10,185 / 339.5 / 6,099|
|collect_flow|7 / 33,139 / 4,734.1 / 4,939|30 / 108,356 / 3,611.9 / 5,596|
|관측 부분합|52 / 167,432 / 23,918.9 / 33,182|166 / 545,085 / 18,169.5 / 34,519|

[주주현황 종료 로그 예시](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51218515361) · [실행 목록](https://github.com/HEECHEOLDO/earnings-card2/actions) · 돈의 흐름 원장 [11-25](https://github.com/HEECHEOLDO/earnings-card2/blob/99eddd87142c971084bac2736d0f61dadb3f5384/data/flow/_dart_usage.json) · [12-02](https://github.com/HEECHEOLDO/earnings-card2/blob/f053b7b5153603b4cb4ab681a57610d9a7f07cd4/data/flow/_dart_usage.json) · [12-09](https://github.com/HEECHEOLDO/earnings-card2/blob/35b6ca3073c822954df3cc850c6e87ed50c85267/data/flow/_dart_usage.json) · [12-16](https://github.com/HEECHEOLDO/earnings-card2/blob/df05ff69878fbfff8f3c070ae0ffda0caf3cd193/data/flow/_dart_usage.json) · [12-23](https://github.com/HEECHEOLDO/earnings-card2/blob/15335973ef8b723180b79d6df5c5fac8f651e100/data/flow/_dart_usage.json)

<details><summary>확인한 종료 로그별 근거</summary>

|생성일 KST|작업|실행|표시 호출|
|---|---|---|---:|
|2026-12-23|collect_cash|[51322227626](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51322227626)|2517|
|2026-12-23|collect_cash|[51239498147](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51239498147)|2517|
|2026-12-23|collect_krcorp|[51221382939](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51221382939)|0|
|2026-12-23|collect_holders|[51218515361](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51218515361)|2979|
|2026-12-23|collect_cash|[51218009882](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51218009882)|2854|
|2026-12-23|collect_krcorp|[51209242243](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51209242243)|3|
|2026-12-23|collect_holders|[51209237795](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51209237795)|2979|
|2026-12-23|collect|[51147444924](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51147444924)|3926|
|2026-12-22|collect_cash|[51048884452](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/51048884452)|2517|
|2026-12-22|collect_cash|[50969818698](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50969818698)|2517|
|2026-12-22|collect_krcorp|[50957940855](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50957940855)|0|
|2026-12-22|collect_holders|[50956433127](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50956433127)|2979|
|2026-12-22|collect_cash|[50951631746](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50951631746)|2517|
|2026-12-22|collect_krcorp|[50936478604](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50936478604)|0|
|2026-12-22|collect_holders|[50936474874](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50936474874)|2991|
|2026-12-22|collect|[50886314632](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50886314632)|11974|
|2026-12-22|collect_cash|[50832232779](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50832232779)|2756|
|2026-12-21|collect_cash|[50715719429](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50715719429)|3000|
|2026-12-21|collect_cash|[50708646778](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50708646778)|2642|
|2026-12-21|collect_krcorp|[50702815036](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50702815036)|0|
|2026-12-21|collect_holders|[50700912828](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50700912828)|2999|
|2026-12-21|collect_krcorp|[50695999381](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50695999381)|1|
|2026-12-21|collect_holders|[50695997008](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50695997008)|3000|
|2026-12-21|collect|[50673915915](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50673915915)|3415|
|2026-12-20|collect_cash|[50623715684](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50623715684)|2658|
|2026-12-20|collect_cash|[50569828889](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50569828889)|2837|
|2026-12-20|collect_cash|[50565132212](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50565132212)|2694|
|2026-12-20|collect_krcorp|[50556951212](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50556951212)|0|
|2026-12-20|collect_krcorp|[50556395086](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50556395086)|0|
|2026-12-20|collect_holders|[50556296182](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50556296182)|2999|
|2026-12-20|collect_holders|[50551886497](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50551886497)|2999|
|2026-12-20|collect|[50532286390](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50532286390)|3700|
|2026-12-19|collect_cash|[50485173613](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50485173613)|2517|
|2026-12-19|collect_cash|[50432771907](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50432771907)|2517|
|2026-12-19|collect_cash|[50427147910](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50427147910)|2517|
|2026-12-19|collect_krcorp|[50421453169](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50421453169)|0|
|2026-12-19|collect_holders|[50419450319](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50419450319)|2999|
|2026-12-19|collect|[50383163709](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50383163709)|4213|
|2026-12-19|collect_cash|[50322444012](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50322444012)|2957|
|2026-12-18|collect_cash|[50211512301](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50211512301)|3000|
|2026-12-18|collect_cash|[50204381799](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50204381799)|3000|
|2026-12-18|collect_krcorp|[50197287828](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50197287828)|0|
|2026-12-18|collect_holders|[50194931341](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50194931341)|3002|
|2026-12-18|collect_krcorp|[50193682687](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50193682687)|0|
|2026-12-18|collect_holders|[50193678944](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50193678944)|3002|
|2026-12-18|collect|[50137915965](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50137915965)|4564|
|2026-12-17|collect_cash|[50059103893](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/50059103893)|2421|
|2026-12-17|collect_cash|[49968316938](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49968316938)|2516|
|2026-12-17|collect_cash|[49962915965](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49962915965)|2516|
|2026-12-17|collect_krcorp|[49954843077](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49954843077)|0|
|2026-12-17|collect_holders|[49953840092](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49953840092)|2997|
|2026-12-17|collect|[49892294769](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49892294769)|10585|
|2026-12-16|collect_krcorp|[49788210996](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49788210996)|0|
|2026-12-16|collect_cash|[49773143279](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49773143279)|818|
|2026-12-16|collect_holders|[49764655212](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49764655212)|2997|
|2026-12-16|collect_cash|[49700582506](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49700582506)|2516|
|2026-12-16|collect_krcorp|[49686939444](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49686939444)|9|
|2026-12-16|collect_holders|[49686931384](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49686931384)|2997|
|2026-12-16|collect|[49686919014](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49686919014)|9021|
|2026-12-16|collect_cash|[49597114234](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49597114234)|2853|
|2026-12-16|collect_krcorp|[49579752196](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49579752196)|0|
|2026-12-16|collect_holders|[49576182842](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49576182842)|3000|
|2026-12-15|collect_krcorp|[49472360865](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49472360865)|0|
|2026-12-15|collect_holders|[49472354589](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49472354589)|2997|
|2026-12-15|collect_cash|[49472337825](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49472337825)|2676|
|2026-12-15|collect|[49472331242](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49472331242)|5612|
|2026-12-14|collect_cash|[49270621409](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49270621409)|3000|
|2026-12-14|collect_krcorp|[49256954467](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49256954467)|1|
|2026-12-14|collect_holders|[49255349157](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49255349157)|2998|
|2026-12-14|collect|[49230767846](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49230767846)|4354|
|2026-12-14|collect_cash|[49187479227](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49187479227)|2719|
|2026-12-14|collect_krcorp|[49127482927](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49127482927)|0|
|2026-12-13|collect_cash|[49097287967](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49097287967)|3000|
|2026-12-13|collect_krcorp|[49091841619](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49091841619)|0|
|2026-12-13|collect_holders|[49090943546](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49090943546)|2997|
|2026-12-13|collect|[49078075460](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49078075460)|6586|
|2026-12-13|collect_cash|[49049347862](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/49049347862)|2670|
|2026-12-12|collect_cash|[48974252942](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48974252942)|2748|
|2026-12-12|collect_krcorp|[48968936185](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48968936185)|0|
|2026-12-12|collect_holders|[48967332459](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48967332459)|2997|
|2026-12-12|collect|[48952929611](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48952929611)|11986|
|2026-12-12|collect_cash|[48919022943](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48919022943)|2723|
|2026-12-11|collect_cash|[48781249859](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48781249859)|3000|
|2026-12-11|collect_krcorp|[48770587901](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48770587901)|0|
|2026-12-11|collect_holders|[48768288209](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48768288209)|2997|
|2026-12-11|collect|[48743721328](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48743721328)|11817|
|2026-12-11|collect_cash|[48699141344](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48699141344)|3000|
|2026-12-10|collect_cash|[48536683060](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48536683060)|2516|
|2026-12-10|collect_krcorp|[48519972093](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48519972093)|0|
|2026-12-10|collect_holders|[48517829276](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48517829276)|2997|
|2026-12-10|collect|[48488141759](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48488141759)|10743|
|2026-12-09|collect_cash|[48256314740](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48256314740)|2516|
|2026-12-09|collect_krcorp|[48241569289](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48241569289)|0|
|2026-12-09|collect_holders|[48239349632](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48239349632)|2997|
|2026-12-09|collect|[48211690787](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48211690787)|11360|
|2026-12-09|collect_cash|[48163902118](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48163902118)|2516|
|2026-12-08|collect_cash|[48020882209](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48020882209)|2517|
|2026-12-08|collect_krcorp|[48009430053](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48009430053)|0|
|2026-12-08|collect_holders|[48008139495](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/48008139495)|2997|
|2026-12-08|collect|[47994835585](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47994835585)|10273|
|2026-12-08|collect_cash|[47937698004](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47937698004)|2517|
|2026-12-07|collect_cash|[47750431404](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47750431404)|2516|
|2026-12-07|collect_krcorp|[47738617601](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47738617601)|0|
|2026-12-07|collect_holders|[47736911318](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47736911318)|2997|
|2026-12-07|collect|[47713846688](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47713846688)|3571|
|2026-12-06|collect_cash|[47607459254](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47607459254)|2516|
|2026-12-06|collect_krcorp|[47599857730](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47599857730)|0|
|2026-12-06|collect_holders|[47598068233](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47598068233)|2997|
|2026-12-06|collect|[47579489344](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47579489344)|7973|
|2026-12-05|collect_cash|[47480120387](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47480120387)|2572|
|2026-12-05|collect_krcorp|[47471296043](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47471296043)|582|
|2026-12-05|collect_holders|[47470387251](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47470387251)|3056|
|2026-12-05|collect_cash|[47465042595](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47465042595)|2316|
|2026-12-05|collect|[47448311300](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47448311300)|4323|
|2026-12-04|collect_krcorp|[47320572725](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47320572725)|1|
|2026-12-04|collect_holders|[47318262018](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47318262018)|709|
|2026-12-04|collect_cash|[47305691220](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47305691220)|400|
|2026-12-04|collect|[47296195695](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47296195695)|3967|
|2026-12-04|collect_cash|[47293446864](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47293446864)|5007|
|2026-12-04|collect_cash|[47282467026](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47282467026)|5157|
|2026-12-04|collect_cash|[47272702638](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47272702638)|4741|
|2026-12-04|collect_cash|[47262792481](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47262792481)|1978|
|2026-12-04|collect_cash|[47242497301](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47242497301)|1428|
|2026-12-04|collect_cash|[47239391121](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47239391121)|300|
|2026-12-04|collect_krcorp|[47204028908](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47204028908)|0|
|2026-12-04|collect_holders|[47201978046](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47201978046)|2925|
|2026-12-04|collect|[47175638202](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/47175638202)|3359|
|2026-12-03|collect_krcorp|[46930960723](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46930960723)|1474|
|2026-12-03|collect_holders|[46929168299](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46929168299)|2925|
|2026-12-02|collect|[46900907628](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46900907628)|2156|
|2026-12-02|collect_krcorp|[46838148929](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46838148929)|15|
|2026-12-02|collect_krcorp|[46837733775](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46837733775)|15|
|2026-12-02|collect_krcorp|[46837189101](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46837189101)|15|
|2026-12-02|collect_krcorp|[46836780792](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46836780792)|15|
|2026-12-02|collect_krcorp|[46834865019](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46834865019)|602|
|2026-12-02|collect_krcorp|[46814936941](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46814936941)|1627|
|2026-12-02|collect_krcorp|[46811218054](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46811218054)|10|
|2026-12-02|collect_krcorp|[46787923841](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46787923841)|1300|
|2026-12-02|collect_krcorp|[46676299856](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46676299856)|2500|
|2026-12-01|collect_holders|[46621871117](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46621871117)|2965|
|2026-12-01|collect|[46598804048](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46598804048)|11508|
|2026-12-01|collect_krcorp|[46580576714](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46580576714)|478|
|2026-12-01|collect_krcorp|[46580356862](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46580356862)|3|
|2026-12-01|collect_krcorp|[46579919230](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46579919230)|3|
|2026-12-01|collect_krcorp|[46575715713](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46575715713)|1500|
|2026-12-01|collect_krcorp|[46575125837](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46575125837)|5|
|2026-12-01|collect_krcorp|[46574976292](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46574976292)|5|
|2026-12-01|collect_krcorp|[46574871864](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46574871864)|5|
|2026-12-01|collect_krcorp|[46574760746](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46574760746)|5|
|2026-12-01|collect_krcorp|[46574474104](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46574474104)|5|
|2026-12-01|collect_krcorp|[46574205623](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46574205623)|3|
|2026-12-01|collect_krcorp|[46574089582](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46574089582)|3|
|2026-11-30|collect_holders|[46342831184](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46342831184)|2945|
|2026-11-30|collect|[46320693461](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46320693461)|3408|
|2026-11-29|collect_holders|[46214711001](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46214711001)|2945|
|2026-11-29|collect|[46197768719](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46197768719)|3174|
|2026-11-28|collect_holders|[46102420126](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46102420126)|2973|
|2026-11-28|collect|[46087359516](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/46087359516)|4031|
|2026-11-27|collect_holders|[45935454118](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/45935454118)|2971|
|2026-11-27|collect|[45919604918](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/45919604918)|3570|
|2026-11-26|collect_holders|[45750162884](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/45750162884)|2968|
|2026-11-26|collect|[45731436332](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/45731436332)|11703|
|2026-11-25|collect_holders|[45545713233](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/45545713233)|2965|
|2026-11-25|collect|[45524258364](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/45524258364)|498|
|2026-11-24|collect_holders|[45332763370](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/45332763370)|2965|
|2026-11-24|collect|[45239350809](https://github.com/HEECHEOLDO/earnings-card2/actions/runs/45239350809)|1749|

</details>
