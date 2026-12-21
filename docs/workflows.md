# GitHub Actions 실행 경로

각 파일의 실제 트리거와 실행 명령에서 생성한다. 일정은 UTC이며 한국 시각은 9시간을 더한다. 스크립트 열은 경로를 확인할 수 있는 직접 호출만 담는다. 변수나 셸로 실행하는 세부 작업은 파일 링크에서 확인한다.

| 작업 | 실행 조건 | 예약 (UTC) | 직접 호출 | 쓰기 권한 |
| --- | --- | --- | --- | --- |
| [앱 아이콘 받기](../.github/workflows/app_icons.yml) | workflow_dispatch | — | — | contents |
| [카드 목록](../.github/workflows/catalog.yml) | schedule, workflow_dispatch | `13 23 * * *`<br>`13 9 * * *` | [`tools/build_catalog.js`](../tools/build_catalog.js) | contents |
| [DART 데이터 수집](../.github/workflows/collect.yml) | schedule, workflow_dispatch | `0 17 * * *` | [`build_extra.py`](../build_extra.py)<br>[`collect.py`](../collect.py) | contents |
| [13F 보유 현황 수집](../.github/workflows/collect_13f.yml) | push, workflow_dispatch | — | [`collect_13f.py`](../collect_13f.py) | contents |
| [collect_anchor_kr](../.github/workflows/collect_anchor_kr.yml) | schedule, workflow_dispatch | `40 7 * * 1-5`<br>`40 10 * * 1-5`<br>`40 13 * * 1-5`<br>`10 12 * * 1-5`<br>`50 14 * * 1-5` | [`collect_anchor.py`](../collect_anchor.py)<br>[`collect_anchor_extra.py`](../collect_anchor_extra.py)<br>[`collect_chart_idx.py`](../collect_chart_idx.py)<br>[`krx_close.py`](../krx_close.py)<br>[`tools/merge_anchor.py`](../tools/merge_anchor.py) | contents |
| [collect_anchor_us](../.github/workflows/collect_anchor_us.yml) | schedule, workflow_dispatch | `30 22 * * *` | [`collect_anchor.py`](../collect_anchor.py)<br>[`collect_anchor_extra.py`](../collect_anchor_extra.py)<br>[`tools/merge_anchor.py`](../tools/merge_anchor.py) | contents |
| [정치인 재산공개 수집](../.github/workflows/collect_assets.yml) | schedule, workflow_dispatch | `17 1 * * 1` | [`collect_assets.py`](../collect_assets.py) | contents |
| [현금·순현금 수집](../.github/workflows/collect_cash.yml) | schedule, workflow_dispatch | `41 23 * * *`<br>`13 9 * * *` | — | contents |
| [해외 주가 추이 수집](../.github/workflows/collect_chart_us.yml) | schedule, workflow_dispatch | `10 22 * * 1-5`<br>`40 23 * * 1-5`<br>`10 1 * * 2-6`<br>`10 4 * * 2-6` | [`collect_chart_idx.py`](../collect_chart_idx.py)<br>[`collect_chart_us.py`](../collect_chart_us.py)<br>[`sync_nc.py`](../sync_nc.py) | contents |
| [코인 시세](../.github/workflows/collect_coins.yml) | workflow_dispatch, schedule | `17 */3 * * *` | — | contents |
| [미국 배당 연속 인상 연수](../.github/workflows/collect_divstreak.yml) | schedule, workflow_dispatch | `17 22 3 * *`<br>`43 21 * * *` | [`collect_divstreak.py`](../collect_divstreak.py) | contents |
| [경제 지표 수집](../.github/workflows/collect_econ.yml) | schedule, push, workflow_dispatch | `40 23 * * *` | [`collect_econ.py`](../collect_econ.py) | contents |
| [직원 현황 수집](../.github/workflows/collect_emp.yml) | schedule, workflow_dispatch | `41 19 20 * *` | [`collect_emp.py`](../collect_emp.py) | contents |
| [손익 흐름 수집 (돈의 흐름 카드)](../.github/workflows/collect_flow.yml) | schedule, push, workflow_dispatch | `20 */4 * * *`<br>`47 2-23/4 * * *` | [`collect_flow.py`](../collect_flow.py) | contents |
| [원·달러 환율(오늘)](../.github/workflows/collect_fx_kr.yml) | workflow_dispatch, schedule | `23 0 * * 1-5`<br>`23 3 * * 1-5`<br>`43 6 * * 1-5`<br>`23 9 * * 1-5` | — | contents |
| [전 세계 자산 순위 수집](../.github/workflows/collect_global_rank.yml) | schedule, workflow_dispatch | `47 22 * * *` | [`collect_global_rank.py`](../collect_global_rank.py) | contents |
| [주주현황 수집](../.github/workflows/collect_holders.yml) | schedule, workflow_dispatch | `17 21 * * *` | [`collect_holders.py`](../collect_holders.py) | contents |
| [국내 운용사 5% 지분 수집](../.github/workflows/collect_kr5.yml) | schedule, workflow_dispatch | `5 15 * * *` | [`collect.py`](../collect.py)<br>[`collect_kr5.py`](../collect_kr5.py) | contents |
| [국내 기업 투자 종목 수집](../.github/workflows/collect_krcorp.yml) | schedule, workflow_dispatch | `47 21 * * *` | — | contents |
| [시장 이벤트 수집](../.github/workflows/collect_market.yml) | schedule, push, workflow_dispatch | `35 11 * * 1-5`<br>`35 23 * * 0-4`<br>`50 15 * * 1-5` | [`collect_market.py`](../collect_market.py) | contents |
| [시가총액 수집](../.github/workflows/collect_mcap.yml) | schedule, workflow_dispatch | `20 7 * * 1-5` | [`collect_mcap.py`](../collect_mcap.py) | contents |
| [연간 수익률 수집](../.github/workflows/collect_prices.yml) | schedule, workflow_dispatch | `0 18 * * *`<br>`37 22 * * 1-5`<br>`23 2 * * 2-6` | [`collect_fx.py`](../collect_fx.py)<br>[`collect_prices.py`](../collect_prices.py)<br>[`sync_nc.py`](../sync_nc.py) | — |
| [시총 순위 수집](../.github/workflows/collect_rank.yml) | schedule, workflow_dispatch | `10 5 * * *` | [`collect_half.py`](../collect_half.py)<br>[`collect_rank.py`](../collect_rank.py) | contents |
| [미국 사업 한 줄 매출 (유튜브 광고 등)](../.github/workflows/collect_seg_us.yml) | workflow_dispatch, schedule | `33 23 * * 2,5` | — | contents |
| [StatCounter 점유율](../.github/workflows/collect_statcounter.yml) | workflow_dispatch, schedule | `41 0 1-5 * *`<br>`17 1 * * 1` | — | contents |
| [비상장 실적 수집](../.github/workflows/collect_unlisted.yml) | schedule, workflow_dispatch | `30 16 * * *` | [`collect_audit.py`](../collect_audit.py)<br>[`collect_unlisted.py`](../collect_unlisted.py) | contents |
| [해외 실적 수집](../.github/workflows/collect_us.yml) | schedule, workflow_dispatch | `30 17 * * *` | [`collect_13f.py`](../collect_13f.py)<br>[`collect_us.py`](../collect_us.py) | — |
| [해외 공시(20-F) 연간 실적](../.github/workflows/collect_us_ifrs.yml) | workflow_dispatch, schedule | `37 21 * * 0` | — | contents |
| [미국 시가총액 수집](../.github/workflows/collect_us_mcap.yml) | schedule, workflow_dispatch | `30 22 * * 1-5`<br>`40 0 * * 2-6`<br>`40 3 * * 2-6` | [`collect_us_mcap.py`](../collect_us_mcap.py) | contents |
| [VC 포트폴리오](../.github/workflows/collect_vc.yml) | schedule, workflow_dispatch | `29 23 9 * *` | — | contents |
| [배당 빠진 해 채우기 (수동)](../.github/workflows/div_fix.yml) | workflow_dispatch | — | [`tools/div_fix.py`](../tools/div_fix.py) | contents |
| [돈의 흐름 누적 채우기](../.github/workflows/flow_cum.yml) | schedule, workflow_dispatch | `23 22 * * *` | [`flow_cum.py`](../flow_cum.py) | contents |
| [돈의 흐름 원문 시험](../.github/workflows/flow_doc_test.yml) | workflow_dispatch | — | — | — |
| [데이터 상태 점검](../.github/workflows/health.yml) | schedule, workflow_dispatch | `10 0 * * *` | [`check_health.py`](../check_health.py)<br>[`make_updates.py`](../make_updates.py) | contents, actions |
| [KRX 종가 바로잡기 (수동)](../.github/workflows/krx_fix.yml) | workflow_dispatch | — | [`krx_close.py`](../krx_close.py) | contents |
| [로고 후보 찾기](../.github/workflows/logo_hunt.yml) | workflow_dispatch | — | [`tools/logo_hunt.py`](../tools/logo_hunt.py) | contents |
| [운용사 로고 찾기](../.github/workflows/logos_fund.yml) | push, workflow_dispatch | — | [`fund_logos.py`](../fund_logos.py) | contents |
| [국내 로고 찾기](../.github/workflows/logos_kr.yml) | workflow_dispatch, schedule | `17 1 * * 1` | [`find_kr_logos.py`](../find_kr_logos.py) | contents |
| [비상장·해외 투자 종목 로고 찾기](../.github/workflows/logos_private.yml) | workflow_dispatch, schedule | `17 23 * * 1` | [`collect_krcorp.py`](../collect_krcorp.py)<br>[`find_private_logos.py`](../find_private_logos.py) | contents |
| [비상장 로고 찾기](../.github/workflows/logos_unlisted.yml) | workflow_dispatch | — | [`find_unlisted_logos.py`](../find_unlisted_logos.py) | contents |
| [미국 로고 받기](../.github/workflows/logos_us.yml) | workflow_dispatch | — | [`make_us_logos.py`](../make_us_logos.py) | contents |
| [코드와 탭 구성 검사](../.github/workflows/project_check.yml) | pull_request, push, workflow_dispatch | — | [`tools/check_project.py`](../tools/check_project.py)<br>[`tools/check_reliability.js`](../tools/check_reliability.js) | — |
| [월말 시총 순위 (영상용)](../.github/workflows/rank_monthly.yml) | schedule, workflow_dispatch | `20 6 * * 1` | [`build_rank_monthly.py`](../build_rank_monthly.py) | contents |
| [미국 달마다 순위·환율](../.github/workflows/rank_monthly_us.yml) | schedule, workflow_dispatch | `41 0 2 * *` | — | contents |
| [SEC 원자료 점검 (수동)](../.github/workflows/sec_probe.yml) | workflow_dispatch | — | [`net_probe.py`](../net_probe.py)<br>[`sec_probe.py`](../sec_probe.py) | — |
| [매출 구조 원문 내려받기](../.github/workflows/seg_dump.yml) | workflow_dispatch | — | [`tools/seg_dump.py`](../tools/seg_dump.py) | — |
| [매출 구조 읽기 시험](../.github/workflows/seg_eval.yml) | workflow_dispatch | — | [`tools/seg_eval.py`](../tools/seg_eval.py) | — |
| [화면 점검](../.github/workflows/site_check.yml) | workflow_dispatch | — | [`tools/site_check.js`](../tools/site_check.js) | contents |
| [무상증자·분할 확인 (수동)](../.github/workflows/split_confirm.yml) | workflow_dispatch | — | [`tools/split_confirm.py`](../tools/split_confirm.py) | contents |
| [수집 지킴이](../.github/workflows/watchdog.yml) | schedule, workflow_dispatch | `17 */3 * * *` | — | contents, actions |
| [와이즈앱 새 글](../.github/workflows/wiseapp_watch.yml) | workflow_dispatch, schedule | `23 1 * * 1,4` | — | contents |
