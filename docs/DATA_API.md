# 돈굴돈굴 금융 데이터 읽기

외부 프로그램은 이 저장소를 읽기 전용으로 사용한다. 계좌와 매매 정보는 받지 않는다. 최초 인수인계 때는 PR의 고정 커밋을 사용하고 병합 이후에는 main의 커밋을 사용한다. [조사 결과·운영 제약](DATA_AUDIT.md) · [수집 일정과 실행 경로](workflows.md) · [경로별 작성자](../config/collectors.json)

## 읽는 순서

1. [manifest.json](../data/metadata/manifest.json)의 schema_version이 1인지 확인한다. 경로는 저장소 루트 기준이다. 데이터의 모든 단일 경로와 묶음 경로는 아래 표에 있다. 묶음의 index를 열면 실제 파일 경로 전체와 각 파일의 SHA-256이 나온다. 메타데이터 자체는 순환 참조를 피하려고 파일 목록에서 제외한다.
2. 한 번의 동기화에는 동일한 커밋을 사용한다. 아래 예제는 기본 브랜치의 공개 Raw URL이다. 검토 중에는 ref를 해당 브랜치의 **커밋 SHA**로 지정한다. manifest가 가리키는 기존 자료는 base_commit 시점이며, 같은 커밋에 만들어진 metadata와 신규 자료는 manifest를 읽은 커밋에서 가져온다. 해시가 달라지면 이전 로컬 정상이력은 유지한다.
3. data_version이 같으면 묶음 전체를 건너뛴다. 다르면 index에서 개별 파일의 해시가 달라진 것만 읽는다. HTTP 404·오류·체크섬 불일치는 결측이나 삭제로 바꾸지 않는다. CSS·HTML·JS는 필요 없다.

```python
from hashlib import sha256
from json import loads
from urllib.parse import quote
from urllib.request import urlopen

def read(ref, path, expected=None):
    base = "https://raw.githubusercontent.com/HEECHEOLDO/earnings-card2/"
    with urlopen(base + ref + "/" + quote(path), timeout=30) as r:
        body = r.read()
    if expected is not None and sha256(body).hexdigest() != expected:
        raise ValueError("다른 버전의 파일")
    return loads(body)

ref = "main"  # 또는 PR의 커밋 SHA
m = read(ref, "data/metadata/manifest.json")
if m["schema_version"] != 1:
    raise ValueError("지원하지 않는 버전")
ds = {x["name"]: x for x in m["datasets"]}
kr = ds["earnings_kr"]
files = read(ref, kr["index"])
if sha256(__import__("json").dumps(files, sort_keys=True).encode()).hexdigest() != kr["data_version"]:
    raise ValueError("목록 갱신 중")
path = "data/005930.json"
company = read(m["base_commit"], path, files[path])
print(company["code"], company["annual"][-1])
# 이전 동기화에서 보관한 파일별 지문과 비교한다.
previous = {}
changed = [p for p, digest in files.items() if previous.get(p) != digest]
```

### 상태 필드

- generated_at은 목록 작성 UTC, checked_at_kst는 기존 상태 점검 한국 시각, base_commit은 조회 원본이다. datasets 각 원소의 name은 고유명, path는 파일 또는 규칙, files는 파일 수, fields는 관측한 기본 키다. 가변 티커·날짜 사전의 키는 열 이름으로 사용하지 않는다. schema_version은 읽기 계약, data_version은 경로와 해시 사전의 지문이다. 알려지지 않은 선택 필드는 무시한다. 필수 열의 형식·단위·의미가 바뀌면 버전을 올린다.
- source는 출처 또는 작성기, updated는 원본에서 확인한 최종 갱신일, asof는 자료 기준일이다. first·last는 확인되는 일자 범위다. 한 시점 스냅샷에는 해당 시점만 있다. years·quarters는 [최초 회계표기, 최종 회계표기, 행 수], weeks는 주봉 범위다. 기업마다 기간이 다르며 회계연도와 달력연도가 다를 수 있다. 연도만으로 결산일을 만들지 않는다.
- `rank`의 `asof`는 국내 현재 순위의 `cols.now.date`다. `market_asof.kr`과 `market_asof.us`는 각각 국내·미국 기준일이다. `first`와 `last`는 국내 연말 및 현재 순위의 날짜 범위다. 미국 순위만 갱신해도 파일의 `updated`는 바뀐다. 국내 날짜가 없으면 `asof`는 null이다. `delayed`는 국내 기준일과 상태 점검 대상일이 같을 때만 판정한다. 화면은 더 최신인 `data/mcap.json`을 대신 표시할 수 있다.
- subjects는 역사적 보관분 포함 고유 식별자 수다. target은 명시된 목록 크기, collected는 목록과 일치한 종목 수 또는 관측 수, missing은 목록상 누락, coverage는 0~1 비율이다. 상장 전체를 분모로 간주하지 않는다. 국내 차트는 보관 파일 중 일봉 존재 비율이다. 미정 분모·미확인 상태는 null, state가 pending이면 아직 파일이 없다.
- success는 최근 48시간 연결된 워크플로의 계측이 있는 성공 또는 확인된 실패, run은 실행 ID다. 작업 성공만으로 개별 필드의 수집을 보증하지 않는다. error·delayed는 증거가 있을 때만 판단하며 health는 기존 점검 결과다. checks는 그룹별 품질 항목이다. provisional·official은 임시·공식 여부, provisional_dates는 임시 시세 날짜, confirmed_days·last_confirmed는 공식 형식의 일수와 마지막 일자다. gaps는 등록된 휴장일을 제외한 평일 공백 후보이며 영업일 확정 목록으로 쓰지 않는다.

### 국내 종가와 수익률 검토

- `data/anchor.json`의 선택 필드 `kr.close_checked`와 목록의 `daily_kr.close_checked`는 시세를 장 마감 후 조회한 기준일이다. 값이 없으면 이 검사를 거쳤는지 알 수 없다. 날짜가 있어도 종목별 누락과 수정주가 차이가 있을 수 있다. `kr.close_unverified`는 그 실행에서 차트 저장을 확인하지 못한 종목코드 목록이다. 미제공을 빈 목록으로 해석하지 않는다. 종목별로 일봉과 기준점의 날짜와 가격도 대조한다. KRX 원자료는 `data/krx/YYYYMMDD.json`에서 `naver` 표시가 없고 `c`에 해당 종목이 있는지 별도로 확인한다.
- `returns.kr_reconciliation`은 저장된 국내 당해 연도 배당 제외 수익률을 해당 종목의 같은 날짜 차트로 검산한 결과다. `total`은 국내 대상, `compared`는 비교 가능, `not_compared`는 날짜나 값 부족 등으로 비교 불가한 종목 수다. `by_period`는 전년 12월의 마지막 보유 일봉(24일 이후)과 해당 종목의 수익률 기준일을 묶는다. `rounded_match`는 (마지막 가격 ÷ 시작 가격 − 1) × 100과 저장값의 차이가 0.005%p 이내인 종목 수다. 원자료 기준과 기업행위에 따라 차이가 날 수 있다.
- `alerts`에는 부호가 반대이거나 차이가 10%p를 넘는 종목코드만 들어간다. `pending`은 두 날짜 중 하나라도 공식 종가가 없거나 임시인 경우다. `basis_review`는 공식 자료와 차트의 가격 기준이 달라 분할 등을 확인할 대상이고, `same_closes`는 양쪽 공식 종가와 차트 값이 같아 저장 수익률의 근거를 우선 검토할 대상이다. 세 분류 모두 확정 오류 건수로 사용할 수 없다. 자동 집계 때마다 다시 판정한다. 지문이 같아도 비교 대상 차트나 공식 자료가 바뀔 수 있어 판정은 매번 목록에서 읽는다.

## 국내 자료의 연결과 단위

- 종목은 6자리 문자열이다. 숫자로 바꾸지 않는다. 첫 자리 0과 중간 영문을 유지한다. 법인 고유번호는 8자리 문자열이다. 현재 종목코드를 과거 전체에 일괄 연결하지 않는다. 종목 유형, 상장폐지, 영업정지, 시장 이전은 별도 근거가 없으면 미확인이다.
- data/index.json의 companies[].code로 data/005930.json 같은 파일을 읽는다. annual[].p는 회계연도, quarterly[].y와 q는 표시 연도·분기, fq는 회계분기, end_month는 결산 기준월이다. rev 매출, op 영업이익, ni 순이익, assets 자산, liab 부채, equity 자본은 국내 억원이다. dps는 주당 배당 원, dps_adj는 분할 반영, payout·yield는 %다. ytd는 누적, minus는 차감 근거, restated는 재분류, receipt는 근거 공시, fs는 CFS 연결 또는 OFS 별도다. 과거 미기재분을 연결로 가정하지 않는다. 외화는 report_currency, avg_rate, end_rate를 본다. 해외는 자체 unit과 currency를 적용한다.
- screen은 fields와 rows의 위치로 읽는다. 예를 들어 dict(zip(d["fields"], row, strict=True))이다. extra_kr는 조건별 파생 목록이다. cash.items[code]의 cash 현금, stfi 단기금융상품, stfa 단기금융자산, debt 차입성 부채, assets·liab는 억원이다. debt_items·fa_items는 구성 계정, p·end·fs는 회계기간과 범위, checked는 재점검일, prev는 비교시점, r은 규칙 버전이다. 금융업 제외가 있으므로 전체 기업 분모로 해석하지 않는다.
- data/flow의 손익은 unit과 start·end, report, src로 기간과 공시를 확인한다. cogs·gross·sga·tax는 원가·매출총이익·판관비·세금이다. cum과 개별 기간을 합산하지 않는다. holders의 issued·treasury는 주 단위다. 보통주 및 총계 선택은 원문 차이가 있으므로 단독으로 우선주 수를 역산하지 않는다.
- chart/kr/005930.json의 u는 통화, d·w는 [YYYYMMDD, 가격] 일봉·주봉, r은 등락 요약이다. 장기 비교용 조정 이력과 정규장 보완이 섞일 수 있어 공식 원시 OHLC로 쓰지 않는다. data/krx/YYYYMMDD.json의 c[code]는 원 단위 종가, naver=1이면 임시다. 실제 거래가와 수정가를 나누어 관리한다. splits는 알려진 조정 이력만 포함하며 누락을 계수 1로 단정하지 않는다. anchor.kr.items와 returns.items의 basis·asof·years는 기준점과 수익률(%)이다. mcap.stocks의 n은 이름, c는 억원, m은 시장이다.
- market/breadth의 cols와 days에는 상승·하락·보합, 상한·하한, 신고·신저 집계가 있다. investor는 KOSPI·KOSDAQ 행 [날짜, 개인, 외국인, 기관] 억원이다. 종목별 수급이 아니다. econ은 src·unit·freq와 d를 함께 사용한다. 월자료 YYYYMM과 일자료 YYYYMMDD를 구분한다. 서로 다른 출처의 시세·환율을 같은 시각으로 간주하지 않는다.

## 시점별 이력과 새 경로

[공시 참조 색인](../data/metadata/receipt_index.json)의 versions["flow/005930"] 또는 versions["holders/005930"]은 실제 관측한 버전 배열이다. commit에서 data/flow/005930.json 등을 조회하고 sha256으로 확인한다. receipt는 접수번호, end는 자료 기준 종료일, observed는 확인한 시각이다. 각 관측 전의 정정본·상폐 종목은 완전하게 복원할 수 없다. 자료를 공개 당일 장중에 이미 알았다고 가정하지 않는다. 새로운 회계 수치에는 해당 버전의 observed와 동일 접수번호의 filed를 모두 확인한다. 공시일만 있으면 당일 장중 사용은 제외한다. 뒤늦게 확보한 자료는 관측 이전에 사용하지 않는 편이 안전하다.

신규 파일은 인증정보가 없는 기존 성공 응답에서만 생성한다. 첫 실행 전에는 다음 경로가 없을 수 있다.

| 경로 | 읽는 방법 |
|---|---|
| data/profile/mapping.json | versions[corp]의 observed별 data가 종목코드다. 확인된 일대일 매핑만 보관한다. |
| data/profile/YYYY/NN.json | 관측연도, 법인번호 끝 두 자리. corp_name 회사명, induty_code 업종코드, acc_mt 결산월, corp_cls 시장 코드다. |
| data/fundamentals/YYYY/NN.json | 사업연도와 법인번호 끝 두 자리. versions의 키는 법인번호·접수번호·보고서·연결구분을 콜론으로 연결한다. |
| data/shares/YYYY/NN.json | 접수번호 연도와 법인번호 끝 두 자리. kind 주식 종류, issued 발행, treasury 자기주식, float 공시상 유통 수량, end는 기준일이다. 단위는 주다. |
| data/disclosures/YYYY/NN.json | 접수연도와 법인번호 끝 두 자리. filed 접수일, title 공시 제목, correction 정정 표시, events 제목에서 일치한 분류 후보, url 원문이다. filed_time 시각, effective 효력일, amount 금액, quantity 수량은 목록에서 확인되지 않아 null이다. 경고·해제·감사의견 판정에 제목만 사용하지 않는다. |
| data/ohlcv/YYYY/YYYY-MM-DD.json | items[code]는 columns 순서대로 시가·고가·저가(원), 거래량(주), 거래대금(원), 상장주식수(주), 시총(원), 시장, ISIN이다. 종가는 close_path의 c에서 읽는다. close_sha256이 다르면 중단한다. adjusted=false이며 0 거래량은 거래정지 확정이 아니다. |
| data/metadata/usage.json | daily의 날짜/제공처별 calls는 attempt 첫 시도와 retry 재시도 합이다. failure 실패, limited 제한, empty 자료 없음, hit 캐시 사용이다. artifacts는 실행별 계수, unobserved_48h는 건너뜀·취소·기록 누락 후보, policies는 공급자별 기준치와 추가 호출 가능량이다. |

각 확장 파일의 schema는 형식 버전이다. versions 배열의 observed는 UTC, data가 값이다. corp 법인번호, code 종목코드, year 사업연도, report는 11013 1분기·11012 반기·11014 3분기·11011 사업보고서다. CFS 우선으로 읽고 OFS는 별도 시계열로 유지한다. currency는 원통화, 금액은 해당 통화 1단위, EPS는 통화/주, 주식 수는 주다. 소수형 문자열은 decimal.Decimal로 읽는다. 없는 항목과 null은 미확인, 숫자 0은 실제 0이다. values 아래 instant는 시점, annual은 연간, quarter는 3개월, ytd는 누적이다. 현금흐름 중간보고 수치는 누적으로 보관한다. 임의의 분기 차감은 하지 않는다. period_end·quarter_start·period_start는 같은 접수번호의 기간 근거가 없으면 null이다.

### 재무 원천 필드


**CF**

 `cfo` 영업활동현금흐름 ·  `cfi` 투자활동현금흐름 ·  `cff` 재무활동현금흐름 ·  `ppe_buy` 유형자산의취득 ·  `intangibles_buy` 무형자산의취득 ·  `ppe_sale` 유형자산의처분 ·  `intangibles_sale` 무형자산의처분 ·  `depreciation` 감가상각비 ·  `amortisation` 무형자산상각비 ·  `div_paid` 배당금의지급 ·  `interest_paid` 이자의지급

**IS**

 `gross` 매출총이익 ·  `cogs` 매출원가 ·  `sga` 판매비와관리비 ·  `interest_cost` 이자비용 ·  `interest_income` 이자수익 ·  `finance_income` 금융수익 ·  `finance_cost` 금융비용 ·  `ebt` 법인세비용차감전순이익 ·  `tax` 법인세비용 ·  `parent_ni` 지배기업의소유주에게귀속되는당기순이익 ·  `rnd` 연구개발비 ·  `eps` 기본주당순이익 ·  `diluted_eps` 희석주당순이익 ·  `weighted_shares` 가중평균유통보통주식수

**BS**

 `current_assets` 유동자산 ·  `noncurrent_assets` 비유동자산 ·  `current_liabilities` 유동부채 ·  `noncurrent_liabilities` 비유동부채 ·  `inventory` 재고자산 ·  `receivables` 매출채권 ·  `payables` 매입채무 ·  `ppe` 유형자산 ·  `intangibles` 무형자산 ·  `goodwill` 영업권 ·  `cash` 현금및현금성자산 ·  `short_assets` 단기금융자산 ·  `long_assets` 장기금융자산 ·  `short_debt` 단기차입금 ·  `long_debt` 장기차입금 ·  `current_long_debt` 유동성장기부채 ·  `bonds` 사채 ·  `leases` 리스부채 ·  `leases_current` 유동리스부채 ·  `leases_long` 비유동리스부채 ·  `retained` 이익잉여금 ·  `capital_surplus` 자본잉여금 ·  `parent_equity` 지배기업소유주지분 ·  `minority` 비지배지분

### 추가 공시 계정

같은 OpenDART 전체 재무제표 응답의 [IFRS 공식 분류표](https://xbrl.ifrs.org/taxonomy/2024-03-27/full_ifrs/full_ifrs-cor_2024-03-27.xsd)에 대응하는 화폐 항목이다. `data/fundamentals/YYYY/NN.json`의 기존 values 안에 선택적으로 추가한다. 수집기 적용 후 기존 응답이 정상 처리된 보고서부터 기록한다. 항목이 없거나 다른 통화·표 구분·상충하는 값·세부 차원은 제외한다. 미기재 항목은 결측으로 읽는다. 금액은 currency 원단위이며 부호는 공시를 따른다. 재무상태는 instant, 손익은 annual 또는 quarter와 ytd, 현금흐름은 annual 또는 ytd이다. 계약부채는 수주잔고와 구분하고 자기주식 장부액은 수량으로 해석하지 않는다.

| 표 | 키 | 의미 | IFRS 표준 태그 |
|---|---|---|---|
| BS | `contract_current` | 유동계약자산 | `ifrs-full_CurrentContractAssets` |
| BS | `contract_long` | 비유동계약자산 | `ifrs-full_NoncurrentContractAssets` |
| BS | `contract_due` | 유동계약부채 | `ifrs-full_CurrentContractLiabilities` |
| BS | `contract_due_long` | 비유동계약부채 | `ifrs-full_NoncurrentContractLiabilities` |
| BS | `use_assets` | 사용권자산 | `ifrs-full_RightofuseAssets` |
| BS | `investment_property` | 투자부동산 | `ifrs-full_InvestmentProperty` |
| BS | `provision_short` | 유동충당부채 | `ifrs-full_CurrentProvisions` |
| BS | `provision_long` | 비유동충당부채 | `ifrs-full_NoncurrentProvisions` |
| BS | `deferred_asset` | 이연법인세자산 | `ifrs-full_DeferredTaxAssets` |
| BS | `deferred_debt` | 이연법인세부채 | `ifrs-full_DeferredTaxLiabilities` |
| BS | `issued_capital` | 자본금 | `ifrs-full_IssuedCapital` |
| BS | `treasury_book` | 자기주식장부액 | `ifrs-full_TreasuryShares` |
| IS | `comprehensive` | 총포괄손익 | `ifrs-full_ComprehensiveIncome` |
| IS | `oci` | 기타포괄손익 | `ifrs-full_OtherComprehensiveIncome` |
| IS | `minority_ni` | 비지배지분순이익 | `ifrs-full_ProfitLossAttributableToNoncontrollingInterests` |
| IS | `other_income` | 기타수익 | `ifrs-full_OtherIncome` |
| IS | `assoc_profit` | 관계기업지분법손익 | `ifrs-full_ShareOfProfitLossOfAssociatesAccountedForUsingEquityMethod` |
| CF | `operating_before` | 영업에서창출된현금 | `ifrs-full_CashFlowsFromUsedInOperations` |
| CF | `interest_in_op` | 영업활동이자수취 | `ifrs-full_InterestReceivedClassifiedAsOperatingActivities` |
| CF | `interest_in_inv` | 투자활동이자수취 | `ifrs-full_InterestReceivedClassifiedAsInvestingActivities` |
| CF | `dividends_in_op` | 영업활동배당수취 | `ifrs-full_DividendsReceivedClassifiedAsOperatingActivities` |
| CF | `dividends_in_inv` | 투자활동배당수취 | `ifrs-full_DividendsReceivedClassifiedAsInvestingActivities` |
| CF | `lease_paid` | 리스부채상환 | `ifrs-full_PaymentsOfLeaseLiabilitiesClassifiedAsFinancingActivities` |
| CF | `cash_fx` | 현금환율변동효과 | `ifrs-full_EffectOfExchangeRateChangesOnCashAndCashEquivalents` |
| CF | `tax_paid_net` | 영업활동법인세납부환급 | `ifrs-full_IncomeTaxesPaidRefundClassifiedAsOperatingActivities` |

### 수주잔고 및 지역 구분

- `config/reviewed_orders.json`은 분기보고서의 매출 및 수주상황 표를 확인한 세 기업의 검산 자료다. 종목코드에 연결하며 접수번호·기업명·기준일이 현재 파일과 맞을 때만 활용한다.
- 기존 `data/flow/{code}.json`에 선택 필드 `orders`가 있으면 같은 `src` 보고서의 수주 표다. `end`는 기준일, `unit`은 억원 또는 백만원, `remaining`은 기말 잔고, `delivered`는 차감하는 기납품액의 크기다. 총액 양식은 `total`에서 기납품액을 빼며, 증감 양식은 `opening` 기초잔액과 `change` 신규·증감액 합계에서 기납품액을 뺀다. 그룹과 자회사는 각각의 공시 범위이며 상호 합산하지 않는다.
- `regions`는 원화 공시의 당기 지역축이 원매출과 일치할 때만 저장하는 [이름, 금액] 배열이며 파일의 표시 단위를 따른다. 지역별 매출은 수출 실적과 구별한다. 기존 수집기가 읽은 원문만 다루며 미확인 또는 다른 양식은 비운다.

## 자료별 경로와 범위

아래는 최초 조사 시점이다. 자동 갱신 후에는 manifest를 우선한다. 각 경로는 GitHub 저장소 상대 경로이며 목록 링크는 개별 경로와 지문을 담는다.

| 데이터셋 | 경로 | 파일 | 관측 범위 |
|---|---|---:|---|
| assets_raw | [`data/assets/raw/{file}.json`](../data/metadata/files/assets_raw.json) | 27 | — |
| daily_kr | [`data/chart/kr/{code}.json`](../data/metadata/files/daily_kr.json) | 2712 | 2025-10-10 ~ 2026-12-23 |
| daily_us | [`data/chart/us/{ticker}.json`](../data/metadata/files/daily_us.json) | 1702 | 2025-10-29 ~ 2026-12-23 |
| 13f | [`data/13f.json`](../data/13f.json) | 1 | — |
| _checked | [`data/_checked.json`](../data/_checked.json) | 1 | — |
| _failed | [`data/_failed.json`](../data/_failed.json) | 1 | — |
| _global_monthly_hist | [`data/_global_monthly_hist.json`](../data/_global_monthly_hist.json) | 1 | — |
| anchor | [`data/anchor.json`](../data/anchor.json) | 1 | 2026-12-23 |
| names | [`data/assets/names.txt`](../data/assets/names.txt) | 1 | — |
| cash | [`data/cash.json`](../data/cash.json) | 1 | 2025-12-31 ~ 2026-09-30 |
| ADA | [`data/chart/idx/ADA.json`](../data/chart/idx/ADA.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| BNB | [`data/chart/idx/BNB.json`](../data/chart/idx/BNB.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| BTC | [`data/chart/idx/BTC.json`](../data/chart/idx/BTC.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| DJI | [`data/chart/idx/DJI.json`](../data/chart/idx/DJI.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| DOGE | [`data/chart/idx/DOGE.json`](../data/chart/idx/DOGE.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| ETH | [`data/chart/idx/ETH.json`](../data/chart/idx/ETH.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| HSI | [`data/chart/idx/HSI.json`](../data/chart/idx/HSI.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| IXIC | [`data/chart/idx/IXIC.json`](../data/chart/idx/IXIC.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| KOSDAQ | [`data/chart/idx/KOSDAQ.json`](../data/chart/idx/KOSDAQ.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| KOSPI | [`data/chart/idx/KOSPI.json`](../data/chart/idx/KOSPI.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| KOSPI200 | [`data/chart/idx/KOSPI200.json`](../data/chart/idx/KOSPI200.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| N225 | [`data/chart/idx/N225.json`](../data/chart/idx/N225.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| NDX | [`data/chart/idx/NDX.json`](../data/chart/idx/NDX.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| RUT | [`data/chart/idx/RUT.json`](../data/chart/idx/RUT.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| SOL | [`data/chart/idx/SOL.json`](../data/chart/idx/SOL.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| SOX | [`data/chart/idx/SOX.json`](../data/chart/idx/SOX.json) | 1 | 2025-11-19 ~ 2026-12-22 |
| SPX | [`data/chart/idx/SPX.json`](../data/chart/idx/SPX.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| SSEC | [`data/chart/idx/SSEC.json`](../data/chart/idx/SSEC.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| XRP | [`data/chart/idx/XRP.json`](../data/chart/idx/XRP.json) | 1 | 2025-11-19 ~ 2026-12-23 |
| us_list | [`data/chart/us_list.json`](../data/chart/us_list.json) | 1 | — |
| cusip_ticker | [`data/cusip_ticker.json`](../data/cusip_ticker.json) | 1 | — |
| brent | [`data/econ/brent.json`](../data/econ/brent.json) | 1 | 2016-12-23 ~ 2026-12-22 |
| btc | [`data/econ/btc.json`](../data/econ/btc.json) | 1 | 2016-12-23 ~ 2026-12-22 |
| cnykrw | [`data/econ/cnykrw.json`](../data/econ/cnykrw.json) | 1 | 2016-12-23 ~ 2026-12-23 |
| copper | [`data/econ/copper.json`](../data/econ/copper.json) | 1 | 2016-12-23 ~ 2026-12-23 |
| dxy | [`data/econ/dxy.json`](../data/econ/dxy.json) | 1 | 2016-12-23 ~ 2026-12-23 |
| eth | [`data/econ/eth.json`](../data/econ/eth.json) | 1 | 2016-12-23 ~ 2026-12-22 |
| eurkrw | [`data/econ/eurkrw.json`](../data/econ/eurkrw.json) | 1 | 2016-12-23 ~ 2026-12-23 |
| gold | [`data/econ/gold.json`](../data/econ/gold.json) | 1 | 2016-12-23 ~ 2026-12-23 |
| econ_index | [`data/econ/index.json`](../data/econ/index.json) | 1 | — |
| jp10y | [`data/econ/jp10y.json`](../data/econ/jp10y.json) | 1 | 2016-12-23 ~ 2026-12-23 |
| jpykrw | [`data/econ/jpykrw.json`](../data/econ/jpykrw.json) | 1 | 2016-12-23 ~ 2026-12-23 |
| kr10y | [`data/econ/kr10y.json`](../data/econ/kr10y.json) | 1 | 2016-12-23 ~ 2026-12-23 |
| kr_base | [`data/econ/kr_base.json`](../data/econ/kr_base.json) | 1 | 2005-10-10 ~ 2026-12-24 |
| natgas | [`data/econ/natgas.json`](../data/econ/natgas.json) | 1 | 2016-12-23 ~ 2026-12-23 |
| silver | [`data/econ/silver.json`](../data/econ/silver.json) | 1 | 2016-12-23 ~ 2026-12-23 |
| us10y | [`data/econ/us10y.json`](../data/econ/us10y.json) | 1 | 2016-12-23 ~ 2026-12-23 |
| us2y | [`data/econ/us2y.json`](../data/econ/us2y.json) | 1 | 2016-12-23 ~ 2026-12-23 |
| us_core | [`data/econ/us_core.json`](../data/econ/us_core.json) | 1 | 2007-01-01 ~ 2026-11-01 |
| us_cpi | [`data/econ/us_cpi.json`](../data/econ/us_cpi.json) | 1 | 2007-01-01 ~ 2026-11-01 |
| us_gas | [`data/econ/us_gas.json`](../data/econ/us_gas.json) | 1 | 2007-01-01 ~ 2026-11-01 |
| us_jobs | [`data/econ/us_jobs.json`](../data/econ/us_jobs.json) | 1 | 2007-01-01 ~ 2026-11-01 |
| us_rate | [`data/econ/us_rate.json`](../data/econ/us_rate.json) | 1 | 2015-01-02 ~ 2026-12-22 |
| us_unemp | [`data/econ/us_unemp.json`](../data/econ/us_unemp.json) | 1 | 2007-01-01 ~ 2026-11-01 |
| usdkrw | [`data/econ/usdkrw.json`](../data/econ/usdkrw.json) | 1 | 2016-12-23 ~ 2026-12-23 |
| vix | [`data/econ/vix.json`](../data/econ/vix.json) | 1 | 2016-12-23 ~ 2026-12-23 |
| wti | [`data/econ/wti.json`](../data/econ/wti.json) | 1 | 2016-12-23 ~ 2026-12-23 |
| emp | [`data/emp.json`](../data/emp.json) | 1 | — |
| extra_kr | [`data/extra_kr.json`](../data/extra_kr.json) | 1 | — |
| _dart_usage | [`data/flow/_dart_usage.json`](../data/flow/_dart_usage.json) | 1 | — |
| _fail | [`data/flow/_fail.json`](../data/flow/_fail.json) | 1 | — |
| _fail_us | [`data/flow/_fail_us.json`](../data/flow/_fail_us.json) | 1 | — |
| _hold | [`data/flow/_hold.json`](../data/flow/_hold.json) | 1 | — |
| _seg_ko | [`data/flow/_seg_ko.json`](../data/flow/_seg_ko.json) | 1 | — |
| _tabdiff | [`data/flow/_tabdiff.json`](../data/flow/_tabdiff.json) | 1 | — |
| flow_index | [`data/flow/index.json`](../data/flow/index.json) | 1 | — |
| fx | [`data/fx.json`](../data/fx.json) | 1 | 2026-12-23 |
| fx_kr | [`data/fx_kr.json`](../data/fx_kr.json) | 1 | — |
| fx_monthly | [`data/fx_monthly.json`](../data/fx_monthly.json) | 1 | — |
| fx_usdkrw | [`data/fx_usdkrw.json`](../data/fx_usdkrw.json) | 1 | — |
| health | [`data/health.json`](../data/health.json) | 1 | — |
| holders_index | [`data/holders/index.json`](../data/holders/index.json) | 1 | — |
| index | [`data/index.json`](../data/index.json) | 1 | — |
| infographic-studies | [`data/infographic-studies.json`](../data/infographic-studies.json) | 1 | — |
| kr5 | [`data/kr5.json`](../data/kr5.json) | 1 | 2026-12-23 |
| kr5_raw | [`data/kr5_raw.json`](../data/kr5_raw.json) | 1 | — |
| krcorp | [`data/krcorp.json`](../data/krcorp.json) | 1 | — |
| krcorp_scan | [`data/krcorp_scan.json`](../data/krcorp_scan.json) | 1 | — |
| _none | [`data/krx/_none.json`](../data/krx/_none.json) | 1 | — |
| legends | [`data/legends.json`](../data/legends.json) | 1 | — |
| logos | [`data/logos.json`](../data/logos.json) | 1 | — |
| breadth | [`data/market/breadth.json`](../data/market/breadth.json) | 1 | 2025-03-05 ~ 2026-12-23 |
| buyback | [`data/market/buyback.json`](../data/market/buyback.json) | 1 | — |
| earn_q | [`data/market/earn_q.json`](../data/market/earn_q.json) | 1 | — |
| insider_us | [`data/market/insider_us.json`](../data/market/insider_us.json) | 1 | — |
| investor | [`data/market/investor.json`](../data/market/investor.json) | 1 | 2025-11-20 ~ 2026-12-24 |
| ipo | [`data/market/ipo.json`](../data/market/ipo.json) | 1 | — |
| mcap | [`data/mcap.json`](../data/mcap.json) | 1 | 2026-12-23 |
| mcap_us | [`data/mcap_us.json`](../data/mcap_us.json) | 1 | 2026-12-23 |
| receipt_index | [`data/metadata/receipt_index.json`](../data/metadata/receipt_index.json) | 1 | 2024-03-31 ~ 2026-10-31 |
| monthly_us | [`data/monthly_us.json`](../data/monthly_us.json) | 1 | — |
| pol | [`data/pol.json`](../data/pol.json) | 1 | — |
| rank | [`data/rank.json`](../data/rank.json) | 1 | 국내 1995-12-27 ~ 2026-12-04 |
| rank_global | [`data/rank_global.json`](../data/rank_global.json) | 1 | 2026-12-23 |
| rank_half | [`data/rank_half.json`](../data/rank_half.json) | 1 | — |
| rank_monthly | [`data/rank_monthly.json`](../data/rank_monthly.json) | 1 | — |
| rank_monthly_us | [`data/rank_monthly_us.json`](../data/rank_monthly_us.json) | 1 | — |
| rank_unlisted | [`data/rank_unlisted.json`](../data/rank_unlisted.json) | 1 | — |
| returns | [`data/returns.json`](../data/returns.json) | 1 | 1990 ~ 2026 |
| screen | [`data/screen.json`](../data/screen.json) | 1 | 2026-12-23 |
| sec_tickers | [`data/sec_tickers.json`](../data/sec_tickers.json) | 1 | — |
| seg_index | [`data/seg/index.json`](../data/seg/index.json) | 1 | — |
| splits | [`data/splits.json`](../data/splits.json) | 1 | 2017 ~ 2025 |
| splits_checked | [`data/splits_checked.json`](../data/splits_checked.json) | 1 | — |
| statcounter_index | [`data/statcounter/index.json`](../data/statcounter/index.json) | 1 | — |
| _audit_checked | [`data/unlisted/_audit_checked.json`](../data/unlisted/_audit_checked.json) | 1 | — |
| _audit_failed | [`data/unlisted/_audit_failed.json`](../data/unlisted/_audit_failed.json) | 1 | — |
| _audit_run | [`data/unlisted/_audit_run.json`](../data/unlisted/_audit_run.json) | 1 | — |
| _calls | [`data/unlisted/_calls.json`](../data/unlisted/_calls.json) | 1 | — |
| unlisted__checked | [`data/unlisted/_checked.json`](../data/unlisted/_checked.json) | 1 | — |
| unlisted__failed | [`data/unlisted/_failed.json`](../data/unlisted/_failed.json) | 1 | — |
| _run | [`data/unlisted/_run.json`](../data/unlisted/_run.json) | 1 | — |
| unlisted_index | [`data/unlisted/index.json`](../data/unlisted/index.json) | 1 | — |
| updates | [`data/updates.json`](../data/updates.json) | 1 | — |
| us_index | [`data/us/index.json`](../data/us/index.json) | 1 | — |
| us_divstreak | [`data/us_divstreak.json`](../data/us_divstreak.json) | 1 | 2026-12-24 |
| vc | [`data/vc.json`](../data/vc.json) | 1 | 2026-12-20 |
| watchdog | [`data/watchdog.json`](../data/watchdog.json) | 1 | — |
| disclosures | `data/disclosures/{year}/{corp_suffix}.json` | 0 | — |
| earnings_kr | [`data/[0-9]?????.json`](../data/metadata/files/earnings_kr.json) | 3046 | 2016 ~ 2026 |
| earnings_us | [`data/us/{ticker}.json`](../data/metadata/files/earnings_us.json) | 1505 | 2009 ~ 2026 |
| flow | [`data/flow/{code}.json`](../data/metadata/files/flow.json) | 4153 | 2018-06-30 ~ 2026-12-03 |
| fundamentals | `data/fundamentals/{year}/{corp_suffix}.json` | 0 | — |
| holders | [`data/holders/{code}.json`](../data/metadata/files/holders.json) | 2904 | 2024-03-31 ~ 2026-10-31 |
| krx | [`data/krx/{YYYYMMDD}.json`](../data/metadata/files/krx.json) | 444 | 2025-03-04 ~ 2026-12-23 |
| ohlcv | `data/ohlcv/{year}/{YYYY-MM-DD}.json` | 0 | — |
| profile | `data/profile/{year}/{corp_suffix}.json` | 0 | — |
| seg | [`data/seg/{file}.json`](../data/metadata/files/seg.json) | 8 | — |
| shares | `data/shares/{year}/{corp_suffix}.json` | 0 | — |
| statcounter | [`data/statcounter/{file}.json`](../data/metadata/files/statcounter.json) | 21 | — |
| unlisted | [`data/unlisted/{corp}.json`](../data/metadata/files/unlisted.json) | 439 | 2015 ~ 2026 |
| wiseapp | [`data/wiseapp/{file}.json`](../data/metadata/files/wiseapp.json) | 3 | — |

확장 파일이 처음 생기면 [실제 목록](../data/metadata/manifest.json)에 추가된다. 본문에서 사용한 원자료 공개 기준과 이용 조건은 [조사 보고서](DATA_AUDIT.md)에 있다.

## 기존 파일 공통 필드 사전

manifest의 fields에 있는 기본 키와 스크리닝 열을 영문 키 순서로 정리했다. 같은 축약어는 파일에 따라 달라질 수 있다. 개별 동적 식별자와 모든 내부 디버그 속성은 안정적인 외부 계약에 포함하지 않는다.

|필드|뜻|필드|뜻|
|---|---|---|---|
|`KOSDAQ`|코스닥시장|`KOSPI`|코스피시장|
|`_`|파일별설명|`annual`|연간실적|
|`apps`|앱목록|`aris`|배당귀족|
|`asof`|기준일|`bad`|검증보류|
|`basis`|산출기준|`brand`|브랜드|
|`buy`|매수목록|`c`|코드별종가|
|`calendar_change`|회계달력변경|`calls`|호출수|
|`ccy_note`|통화메모|`checked`|점검일|
|`chk`|대조정보|`cik`|SEC기업식별자|
|`club`|매출기준목록|`code`|종목코드|
|`cogs`|매출원가|`cols`|열정의|
|`companies`|회사목록|`count`|항목수|
|`coverage`|포괄범위|`cum`|누적실적|
|`cum_bad`|누적검증불일치|`cum_lab`|누적기간명|
|`cum_none`|누적미확보|`cum_ok`|누적검산통과|
|`cum_rev`|누적매출|`cum_segs`|누적부문|
|`cum_segs_bad`|부문검산불일치|`cum_segs_doc`|부문원문|
|`cum_segs_geo`|지역별누적|`cum_segs_try`|부문확인기록|
|`currency`|통화|`d`|일별또는빈도별관측행|
|`date`|날짜|`days`|일자별행|
|`debt`|부채비율|`deep`|심층검사|
|`divGrowYears`|연속증배기간|`divYears`|배당기간|
|`docv`|원문처리버전|`done`|완료수|
|`dps`|주당배당|`dpsCagr5`|5년배당연평균성장률|
|`end`|기간종료일|`evidence`|원문근거|
|`faces`|인물그림|`fields`|열이름|
|`filings`|공시점검|`fiscal`|회계연도정보|
|`five`|5퍼센트이상지분|`fix`|정정정보|
|`frame`|회계기간식별|`freq`|관측빈도|
|`from`|시작|`from_api`|API출처표시|
|`funds`|기관별자료|`fy_end`|결산월|
|`fye`|회계연도말|`ga`|일반관리비|
|`gave_up`|재시도종료|`gross`|매출총이익|
|`groups`|그룹|`grow`|성장순위|
|`half_hist`|반기추이|`half_year`|반기표기|
|`hist`|과거이력|`hist_year`|과거연도|
|`id`|자료식별자|`ifrs`|국제회계기준|
|`ind`|산업별자료|`interim`|중간보고|
|`issued`|발행주식|`items`|항목집합|
|`items_from`|항목근거|`items_how`|항목추출법|
|`key`|자료키|`kind`|유형|
|`kings`|배당왕|`kings_src`|배당왕출처|
|`kosdaq`|코스닥|`kospi`|코스피|
|`kr`|한국|`lab`|표시명|
|`last`|마지막기준|`latest`|최신값|
|`legal_name`|법인명|`lim`|가격제한종목|
|`link`|참고주소|`loss`|손실목록|
|`lossCount`|손실횟수|`major`|최대주주측|
|`marg`|이익률목록|`margin`|영업이익률|
|`marginStd`|이익률변동성|`market`|시장|
|`markets`|시장별수|`meta`|보조정보|
|`minor`|소액주주|`mix_err`|혼합검사오류|
|`mon_month`|기준월|`months`|개월수또는월별자료|
|`n`|개수|`n_buy`|매수건수|
|`n_sell`|매도건수|`name`|명칭|
|`naver`|네이버임시표시|`netMargin`|순이익률|
|`ni`|순이익|`ni_all`|전체순이익|
|`ni_from`|순이익기준|`nopr`|공모가미확인|
|`note`|메모|`notice`|공지|
|`op`|영업이익|`opCagr5`|5년영업이익연평균성장률|
|`opclub`|영업이익기준목록|`opex`|영업비용|
|`optpDt`|공개기준일|`org`|기관|
|`pair`|통화쌍|`parent`|모회사|
|`parent_name`|모회사명|`payout`|배당성향|
|`peId`|공개자료식별자|`pending_native`|원통화확인대기|
|`period`|회계기간|`pos`|직위|
|`pr`|실적발표자료유형(8-K 등)|`pretax`|세전이익|
|`price_asof`|시세기준일|`profitStreak`|연속흑자기간|
|`prv`|비교기간|`q`|분기|
|`qMargin`|분기영업이익률|`qNew`|최신분기여부|
|`qOp`|분기영업이익|`qOpYoy`|전년동기영업이익증감률|
|`qPeriod`|분기표기|`qRev`|분기매출|
|`qRevYoy`|전년동기매출증감률|`qTurn`|분기흑자전환|
|`q_method`|분기계산규칙|`qseg_try`|분기부문시도기록|
|`quarterly`|분기실적|`r`|등락분석또는규칙버전|
|`rates`|환율관측값|`rc`|보고서코드|
|`rcept_no`|공시접수번호|`region`|지역|
|`report`|보고서|`report_currency`|공시통화|
|`reported_asof`|공시기준일표시|`reports`|보고서목록|
|`rerun`|재시도|`restated_from`|비교재작성근거|
|`rev`|매출|`revCagr10`|10년매출연평균성장률|
|`revCagr3`|3년매출연평균성장률|`revCagr5`|5년매출연평균성장률|
|`revStreak`|연속매출증가기간|`rnd`|연구개발비|
|`roa`|총자산이익률|`roe`|자기자본이익률|
|`roeAvg`|평균자기자본이익률|`rows`|자료행|
|`rule`|계산규칙|`running`|진행중|
|`schema`|구조버전|`sector`|업종|
|`seg`|부문|`seg_err`|부문오류|
|`seg_from`|부문근거|`seg_kind`|부문유형|
|`seg_note`|부문메모|`segs`|부문목록|
|`segv`|부문처리버전|`sell`|매도목록|
|`semi`|반도체구분|`series`|계열|
|`sga`|판매비와관리비|`since`|시작일|
|`size`|크기|`sm`|판매마케팅비|
|`source`|출처|`sources`|점검원천목록|
|`spans`|기간목록|`split_adjusted`|분할조정표시|
|`src`|출처또는접수번호|`start`|시작일|
|`stat`|통계종류|`status`|상태|
|`stocks`|종목집합|`stocks_half`|반기별종목|
|`stocks_monthly`|월별종목|`succeeded`|성공목록|
|`tax`|법인세|`to`|종료|
|`top`|상위개수|`tot`|합계|
|`total`|전체수|`treasury`|자기주식|
|`turn`|흑자전환목록|`turnaround`|흑자전환표시|
|`tx`|거래목록|`u`|표시단위|
|`unit`|단위|`updated`|갱신일|
|`url`|원문주소|`us`|미국|
|`us_only`|미국한정목록|`usdkrw`|원달러환율|
|`usver`|해외처리버전|`uver`|비상장처리버전|
|`v`|형식버전|`vcs`|벤처투자목록|
|`ver`|수집버전|`versions`|관측이력|
|`w`|주별관측행|`xbrl_err`|XBRL오류|
|`xcheck`|교차검증|`y`|연도|
|`year`|기준연도|`years`|연도별자료또는기간수|
|`yield`|배당수익률|`yieldDart`|공시배당수익률|
|`yoy`|전년동기증감률|—|—|

### 장기 재무 및 사업 이력

기존 정기 수집에서만 추가로 전달한다. 금융 API 호출은 추가하지 않는다. 데이터 게시 위치는 `data/metadata/history/index.json`이다. 첫 data_api 성공 게시 이후 생성된다. 기존 manifest와 독립된 schema 1 파일이며 files 사전의 상대 경로와 SHA-256이 달라진 조각만 다시 읽는다. 색인과 조각의 지문이 다르면 이전 검증본을 유지한다.

- KR/{8자리 DART 고유번호}.json은 [전체 재무제표 응답](https://opendart.fss.or.kr/guide/detail.do?apiGrpCd=DS003&apiId=201901902) 중 IFRS 태그와 원화가 확인되는 당기 자산·부채·자본, 전기·전전기 연간 비교열과 전년 동기 손익 비교열이다. 단위 원. 회사 코드는 data/profile/mapping.json 및 법인 고유번호로 검증한다. compared는 공시 사업연도에서 몇 년 전의 비교값인지 나타낸다. ref는 비교값이 확인된 공시이며 당시 최초 발표일로 소급하지 않는다. 분기 재무상태표의 전기말 비교열을 전년 동분기로 쓰지 않는다.
- US/{10자리 CIK}.json은 [SEC Companyfacts](https://www.sec.gov/search-filings/edgar-application-programming-interfaces) 단일 법인의 USD 정기 10-K, 10-Q 및 정정 양식이다. 수익·손익은 해당 기간, 현금흐름은 사업연도 시작일부터 누적, 재무상태표는 기말이다. 연말 Y는 연간이며 Q4가 아니다. start는 연간 또는 누적 시작일, quarter_start는 개별 분기 시작일, end는 마감일, filed는 제출일이다. 일자가 없으면 해당 날짜를 추정하지 않는다.
- 각 파일의 versions 키별 배열이 관측 순서다. observed는 UTC 관측 시각, data의 t는 사업연도와 1·2·3·Y, basis는 CFS·OFS 또는 US-GAAP, ref는 접수번호, values는 지표명과 정수 금액이다. rev 매출, op 영업이익, ni 순이익, assets 자산, liab 부채, equity 자본, 나머지 키는 위 재무제표 정의와 같다. 원문 매핑은 history_capture.py의 KR·US를 따른다. 없는 값은 결측이다. 다른 기준·정정 공시를 합산하지 않는다.
- business/{두 자리}.json은 KR-종목코드 또는 US-티커의 UTF-8 SHA-256 앞 두 자리로 찾는다. versions의 키는 시장-코드, 종류, 기말, 접수번호를 콜론으로 구분한다. flow는 start~end의 rev·cogs·sga, 합계가 맞는 parts·regions 명칭/금액 쌍, 기말 remaining 수주잔고를 국내 억원·미국 백만 달러로 저장한다. holders의 issued와 treasury는 발행주식 수와 자기주식 수(주)다. 개인 이름을 저장하지 않는다. 기업명 변경·코드 재사용 가능성 때문에 과거 기업 연결에 별도 주의가 필요하다.
- 추가 공시 조각은 프로세스별 8 MiB에서 중단하고 다음 정기 응답에서 이미 게시된 동일 공시를 건너뛴다. 기존 수집 대상에 다시 포함되지 않으면 보충되지 않는다. 업무 중단 시 이전 버전과 원자료가 보존된다. 수집 재실행, 임의 보간, 키 추가는 하지 않는다. 과거 수십 년 전 종목을 보장하지 않는다.
