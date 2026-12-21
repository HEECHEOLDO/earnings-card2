# 국내 상장사 공시 금액과 누적 표시 대조

2026-12-21 점검. 비교 전 데이터는 `56b46b1b` 기준이다. 단위는 억원이다.

## 외화 공시 12곳

DART 원문에서 통화, 결산일과 당기·누적 금액을 확인했다. 손익은 해당 기간 [ECB 일별 환율](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.zip)의 원화/외화 교차환율 산술평균, 재무상태는 기말 최종 고시 환율을 썼다. ECB XML로 재계산한 값은 같은 기관의 자료다. 4분기는 같은 사업연도 원통화로 연간에서 9개월을 뺀 후 환산했다. 환율 적용 방법과 반올림에 따라 네이버증권과 차이가 난다. 비교값이 있는 11곳은 최근 연간 매출 차이가 0.1% 이내 또는 1억원 이내였다. 원문 미확보 과거 자료는 pending_native에 보존하고 카드에서 제외했다.

|회사|결산|통화|종전 매출|환산 매출|네이버 매출|평균 환율(원)|
|---|---|---|---:|---:|---:|---:|
|[딥커머스](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260429001114)|2025.12|CNY|3.60|705.5|[705](https://m.stock.naver.com/api/stock/900110/finance/annual)|197.7993|
|[씨엑스아이](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261028000469)|2026.06|CNY|2.40|494.9|[495](https://m.stock.naver.com/api/stock/900120/finance/annual)|207.4512|
|[크리스탈신소재](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260420000463)|2025.12|CNY|3.50|698.7|[699](https://m.stock.naver.com/api/stock/900250/finance/annual)|197.7993|
|[로스웰](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260429000193)|2025.12|CNY|38.20|7,552.4|[7,552](https://m.stock.naver.com/api/stock/900260/finance/annual)|197.7993|
|[헝셩그룹](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260430000392)|2025.12|CNY|5.50|1,088.2|[1,088](https://m.stock.naver.com/api/stock/900270/finance/annual)|197.7993|
|[GRT](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261028000493)|2026.06|CNY|57.90|12,015.9|[12,011](https://m.stock.naver.com/api/stock/900290/finance/annual)|207.4512|
|[오가닉티코스메틱](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260430001581)|2025.12|CNY|9.30|1,833.1|[1,833](https://m.stock.naver.com/api/stock/900300/finance/annual)|197.7993|
|[컬러레이](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261102000181)|2025.12|CNY|2.20|436.4|[436](https://m.stock.naver.com/api/stock/900310/finance/annual)|197.7993|
|[윙입푸드](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260429001131)|2025.12|CNY|9.70|1,922.0|[1,922](https://m.stock.naver.com/api/stock/900340/finance/annual)|197.7993|
|[SBI핀테크솔루션즈](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260626000350)|2026.03|JPY|47.70|451.0|비교값 없음|9.4568|
|[JTC](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260528000907)|2026.02|JPY|317.90|3,017.0|[3,017](https://m.stock.naver.com/api/stock/950170/finance/annual)|9.4890|
|[테라뷰](https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260819000383)|2026.04|GBP|0.00|78.2|[78](https://m.stock.naver.com/api/stock/950250/finance/annual)|1,917.4291|

## 2026년 1~9월 공시와 분기 합의 차이

분기 합과 공시 누적은 사업 재분류 등에 따라 다를 수 있다. 단독 분기는 유지했다. 각 공시의 기간과 연결·별도 구분, 매출·영업이익·순이익을 대조한 뒤 같은 접수번호의 돈의 흐름 수집값을 사용했다. 두 경로 모두 원출처는 DART다. 표는 각 칸에서 분기 합 → 공시 누적 순으로 읽는다. 금액 차이 자체를 개별 분기 오류로 분류하지 않았다.

|회사·공시|대조 파일|매출|영업이익|순이익|
|---|---|---:|---:|---:|
|[한화](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261130001517&dcmNo=11683526&eleId=28&offset=1482308&length=60905&dtd=dart4.xsd)|[000880](../data/flow/000880.json)|668,578.5 → 636,903.4|40,434.4 → 39,601.6|28,180.0 → 28,179.9|
|[한화시스템](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261112000663&dcmNo=11652128&eleId=21&offset=257719&length=47102&dtd=dart4.xsd)|[272210](../data/flow/272210.json)|27,562.5 → 23,636.7|2,370.8 → 3,024.3|-391.7 → -391.7|
|[유진증권](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001269&dcmNo=11660031&eleId=19&offset=465593&length=59152&dtd=dart4.xsd)|[001200](../data/flow/001200.json)|37,667.7 → 35,662.8|1,729.2 → 1,729.2|1,359.2 → 1,359.2|
|[삼성SDI](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116002248&dcmNo=11662825&eleId=21&offset=159027&length=66862&dtd=dart4.xsd)|[006400](../data/flow/006400.json)|120,307.5 → 122,188.8|4,559.7 → 4,559.7|11,757.2 → 11,757.2|
|[콘텐트리중앙](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116002223&dcmNo=11662717&eleId=21&offset=125199&length=51159&dtd=dart4.xsd)|[036420](../data/flow/036420.json)|5,674.6 → 4,279.8|-1,238.6 → -1,195.5|-3,698.5 → -3,702.9|
|[솔루스첨단소재](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001549&dcmNo=11656353&eleId=21&offset=313646&length=34340&dtd=dart4.xsd)|[336370](../data/flow/336370.json)|4,199.5 → 3,154.4|-738.7 → -838.2|-163.1 → -163.1|
|[SK](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001074&dcmNo=11659496&eleId=21&offset=2219410&length=48180&dtd=dart4.xsd)|[034730](../data/flow/034730.json)|1,201,945.5 → 1,202,927.6|135,422.1 → 135,376.0|443,118.8 → 443,118.8|
|[SK이노베이션](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000957&dcmNo=11659164&eleId=21&offset=718852&length=50443&dtd=dart4.xsd)|[096770](../data/flow/096770.json)|821,430.8 → 822,220.3|93,537.3 → 93,537.2|36,108.1 → 36,108.1|
|[NICE](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001296&dcmNo=11660108&eleId=21&offset=276939&length=55171&dtd=dart4.xsd)|[034310](../data/flow/034310.json)|24,240.3 → 23,569.4|1,754.5 → 1,814.0|213.1 → 213.1|
|[아이티엠반도체](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001210&dcmNo=11659859&eleId=21&offset=180938&length=40956&dtd=dart4.xsd)|[084850](../data/flow/084850.json)|2,793.8 → 2,158.1|-170.8 → -140.2|-769.3 → -769.2|
|[유안타증권](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261112000197&dcmNo=11650745&eleId=19&offset=484061&length=150721&dtd=dart4.xsd)|[003470](../data/flow/003470.json)|51,613.9 → 51,043.8|2,129.7 → 2,129.7|1,734.1 → 1,734.1|
|[우양피앤엘](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261127000773&dcmNo=11678803&eleId=21&offset=246366&length=37176&dtd=dart4.xsd)|[002420](../data/flow/002420.json)|505.0 → 1,026.1|35.4 → 106.4|30.7 → 101.1|
|[서진시스템](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001684&dcmNo=11656736&eleId=21&offset=194478&length=42726&dtd=dart4.xsd)|[178320](../data/flow/178320.json)|12,524.9 → 12,199.5|-136.0 → 35.5|-2,619.0 → -2,619.0|
|[코오롱인더](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001514&dcmNo=11656249&eleId=21&offset=447560&length=52815&dtd=dart4.xsd)|[120110](../data/flow/120110.json)|38,686.4 → 38,368.3|2,008.8 → 1,968.7|1,415.0 → 1,414.9|
|[컴투스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116002172&dcmNo=11662542&eleId=21&offset=157945&length=43928&dtd=dart4.xsd)|[078340](../data/flow/078340.json)|4,797.0 → 4,504.4|261.7 → 325.0|-350.1 → -350.0|
|[두산](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001375&dcmNo=11655854&eleId=21&offset=481219&length=35388&dtd=dart4.xsd)|[000150](../data/flow/000150.json)|160,733.0 → 160,443.8|12,886.7 → 12,901.4|7,401.8 → 7,401.9|
|[엠케이전자](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001387&dcmNo=11655890&eleId=21&offset=178800&length=54257&dtd=dart4.xsd)|[033160](../data/flow/033160.json)|13,727.5 → 13,491.1|524.7 → 535.3|596.4 → 596.5|
|[한화투자증권](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261112000432&dcmNo=11651373&eleId=19&offset=629734&length=56092&dtd=dart4.xsd)|[003530](../data/flow/003530.json)|65,348.7 → 65,170.2|1,062.4 → 1,062.4|577.2 → 577.2|
|[케이씨씨](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000731&dcmNo=11658592&eleId=21&offset=506799&length=50438&dtd=dart4.xsd)|[002380](../data/flow/002380.json)|51,057.0 → 50,889.7|3,021.7 → 3,076.9|13,842.9 → 13,842.8|
|[컴투스엔](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261112000005&dcmNo=11650298&eleId=21&offset=174717&length=34319&dtd=dart4.xsd)|[291230](../data/flow/291230.json)|430.1 → 592.7|-41.5 → -67.5|-43.6 → -24.3|
|[DB하이텍](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001333&dcmNo=11655717&eleId=21&offset=203587&length=30077&dtd=dart4.xsd)|[000990](../data/flow/000990.json)|11,924.4 → 11,774.1|2,589.7 → 2,621.6|2,249.6 → 2,249.5|
|[KC그린홀딩스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001152&dcmNo=11655233&eleId=21&offset=273771&length=48631&dtd=dart4.xsd)|[009440](../data/flow/009440.json)|495.1 → 374.3|24.4 → 7.6|103.8 → 103.8|
|[육일씨엔에쓰](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000240&dcmNo=11657322&eleId=21&offset=326709&length=52306&dtd=dart4.xsd)|[191410](../data/flow/191410.json)|222.7 → 110.9|-13.5 → -30.2|-8.2 → -8.2|
|[현대엘리베이터](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001956&dcmNo=11661964&eleId=21&offset=340065&length=50539&dtd=dart4.xsd)|[017800](../data/flow/017800.json)|18,519.1 → 18,429.1|1,588.8 → 1,588.8|1,814.7 → 1,814.7|
|[현대무벡스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001213&dcmNo=11659864&eleId=21&offset=287589&length=52051&dtd=dart4.xsd)|[319400](../data/flow/319400.json)|2,691.7 → 2,601.8|68.6 → 68.6|69.2 → 69.2|
|[한울반도체](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116002079&dcmNo=11662291&eleId=21&offset=385297&length=41693&dtd=dart4.xsd)|[320000](../data/flow/320000.json)|371.7 → 300.4|-92.8 → -54.9|-229.3 → -229.3|
|[케이바이오랩스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001239&dcmNo=11655452&eleId=23&offset=61105&length=56977&dtd=dart4.xsd)|[038530](../data/flow/038530.json)|391.7 → 328.1|-2.9 → 3.2|-508.6 → -508.6|
|[아티스트컴퍼니](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261123000121&dcmNo=11670105&eleId=23&offset=394662&length=39339&dtd=dart4.xsd)|[321820](../data/flow/321820.json)|238.8 → 196.2|-31.5 → -23.9|-44.6 → -44.6|
|[도화엔지니어링](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001594&dcmNo=11656491&eleId=21&offset=221473&length=42710&dtd=dart4.xsd)|[002150](../data/flow/002150.json)|4,811.3 → 4,770.6|164.3 → 157.3|-4.7 → -4.8|
|[티피씨글로벌](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261112000515&dcmNo=11651627&eleId=21&offset=269415&length=42598&dtd=dart4.xsd)|[130740](../data/flow/130740.json)|520.1 → 487.3|-2.7 → 0.3|156.7 → 156.7|
|[DSC인베스트먼트](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001187&dcmNo=11655335&eleId=19&offset=193466&length=37645&dtd=dart4.xsd)|[241520](../data/flow/241520.json)|351.0 → 319.1|152.9 → 152.9|117.2 → 117.1|
|[옵트론텍](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261112000356&dcmNo=11651197&eleId=21&offset=253771&length=32171&dtd=dart4.xsd)|[082210](../data/flow/082210.json)|1,774.4 → 1,791.8|100.4 → 100.4|-34.4 → -34.4|
|[씨유테크](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000698&dcmNo=11658488&eleId=21&offset=235585&length=35487&dtd=dart4.xsd)|[376290](../data/flow/376290.json)|1,488.1 → 1,471.9|42.0 → 45.0|10.7 → 10.7|
|[덕우전자](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000869&dcmNo=11658929&eleId=21&offset=207642&length=48158&dtd=dart4.xsd)|[263600](../data/flow/263600.json)|1,621.7 → 1,606.4|22.8 → 21.8|118.4 → 118.4|
|[사토시홀딩스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000300&dcmNo=11657516&eleId=21&offset=197631&length=43318&dtd=dart4.xsd)|[223310](../data/flow/223310.json)|120.2 → 104.9|-40.6 → -36.0|-147.7 → -147.8|
|[베뉴지](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000209&dcmNo=11657274&eleId=21&offset=107331&length=49275&dtd=dart4.xsd)|[019010](../data/flow/019010.json)|336.5 → 322.3|90.9 → 85.9|1,879.2 → 1,879.1|
|[빛과전자](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001755&dcmNo=11661383&eleId=21&offset=309677&length=31144&dtd=dart4.xsd)|[069540](../data/flow/069540.json)|158.0 → 144.0|-61.7 → -56.3|-43.1 → -56.2|
|[서울평가정보](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000626&dcmNo=11658312&eleId=23&offset=205280&length=49534&dtd=dart4.xsd)|[036120](../data/flow/036120.json)|353.6 → 342.7|91.4 → 93.1|62.4 → 62.4|
|[웨이브일렉트로](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001433&dcmNo=11660470&eleId=21&offset=220180&length=27387&dtd=dart4.xsd)|[095270](../data/flow/095270.json)|571.2 → 560.8|3.7 → -6.8|1.9 → -8.6|
|[씨유메디칼](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116002115&dcmNo=11662405&eleId=21&offset=244628&length=31719&dtd=dart4.xsd)|[115480](../data/flow/115480.json)|500.8 → 490.5|106.0 → 107.0|87.1 → 88.1|
|[스톤브릿지벤처스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261112000560&dcmNo=11651785&eleId=21&offset=200954&length=27545&dtd=dart4.xsd)|[330730](../data/flow/330730.json)|453.8 → 443.8|218.3 → 218.3|184.0 → 184.1|
|[비엘팜텍](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001600&dcmNo=11656510&eleId=21&offset=234854&length=36321&dtd=dart4.xsd)|[065170](../data/flow/065170.json)|33.5 → 24.9|-4.0 → -12.6|-5.0 → -13.5|
|[나우IB](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000374&dcmNo=11657671&eleId=19&offset=99217&length=41461&dtd=dart4.xsd)|[293580](../data/flow/293580.json)|205.5 → 199.1|30.1 → 30.1|23.8 → 23.8|
|[에스코넥](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000496&dcmNo=11657960&eleId=21&offset=155817&length=44047&dtd=dart4.xsd)|[096630](../data/flow/096630.json)|1,323.5 → 1,328.8|-58.3 → -58.3|-102.9 → -103.0|
|[코나아이](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113000529&dcmNo=11653697&eleId=21&offset=340798&length=24880&dtd=dart4.xsd)|[052400](../data/flow/052400.json)|2,328.3 → 2,323.2|665.4 → 665.4|574.2 → 574.2|
|[KD](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000728&dcmNo=11658586&eleId=21&offset=316386&length=44227&dtd=dart4.xsd)|[044180](../data/flow/044180.json)|594.6 → 599.4|50.8 → 55.7|-136.3 → -131.5|
|[다산디엠씨](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001467&dcmNo=11656103&eleId=21&offset=319382&length=58813&dtd=dart4.xsd)|[208860](../data/flow/208860.json)|1,006.9 → 1,002.5|46.6 → 48.1|46.6 → 46.6|
|[동국산업](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001382&dcmNo=11655876&eleId=21&offset=372542&length=40551&dtd=dart4.xsd)|[005160](../data/flow/005160.json)|4,991.3 → 4,987.3|-65.0 → -63.7|-264.5 → -264.6|
|[동국S&C](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261112000340&dcmNo=11651158&eleId=23&offset=163932&length=33502&dtd=dart4.xsd)|[100130](../data/flow/100130.json)|432.7 → 428.8|3.7 → 4.8|-152.0 → -152.0|
|[라파스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001421&dcmNo=11655985&eleId=21&offset=419093&length=34587&dtd=dart4.xsd)|[214260](../data/flow/214260.json)|218.2 → 221.0|-36.3 → -36.7|-65.3 → -67.5|
|[아인스팩씨엔에스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001488&dcmNo=11660656&eleId=21&offset=202181&length=58605&dtd=dart4.xsd)|[206400](../data/flow/206400.json)|36.7 → 34.4|-44.3 → -42.2|-94.9 → -94.9|
|[지니틱스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000885&dcmNo=11658991&eleId=21&offset=219909&length=28930&dtd=dart4.xsd)|[303030](../data/flow/303030.json)|282.0 → 284.2|-37.3 → -35.2|-31.6 → -29.5|
|[캐리](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000697&dcmNo=11658486&eleId=21&offset=656931&length=43070&dtd=dart4.xsd)|[313760](../data/flow/313760.json)|5.6 → 3.7|-16.7 → -18.6|-32.8 → -35.8|
|[에치에프알](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000747&dcmNo=11658617&eleId=21&offset=188416&length=44811&dtd=dart4.xsd)|[230240](../data/flow/230240.json)|761.5 → 759.7|-155.0 → -153.1|-106.0 → -105.9|
|[엑시온그룹](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261208000384&dcmNo=11694649&eleId=25&offset=397925&length=48511&dtd=dart4.xsd)|[069920](../data/flow/069920.json)|597.9 → 596.2|15.1 → 29.4|-5.5 → -5.9|
|[케이엔제이](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261112000315&dcmNo=11651100&eleId=21&offset=205887&length=45216&dtd=dart4.xsd)|[272110](../data/flow/272110.json)|1,083.0 → 1,081.4|237.1 → 239.1|123.3 → 123.3|
|[씨아이테크](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001300&dcmNo=11655610&eleId=21&offset=334304&length=44187&dtd=dart4.xsd)|[004920](../data/flow/004920.json)|182.4 → 180.9|-53.9 → -49.2|-2.3 → -2.3|
|[스퀘어텍](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001045&dcmNo=11659420&eleId=21&offset=278961&length=47808&dtd=dart4.xsd)|[148250](../data/flow/148250.json)|145.9 → 144.7|-36.1 → -35.0|-87.7 → -87.7|
|[케이엔에스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261111000030&dcmNo=11648765&eleId=21&offset=202112&length=33978&dtd=dart4.xsd)|[432470](../data/flow/432470.json)|478.7 → 477.8|39.7 → 38.6|13.1 → 13.1|
|[일진다이아](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261112000230&dcmNo=11650890&eleId=21&offset=327264&length=42482&dtd=dart4.xsd)|[081000](../data/flow/081000.json)|1,551.7 → 1,550.9|85.6 → 98.8|137.3 → 137.3|
|[센서뷰](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261117000220&dcmNo=11663689&eleId=23&offset=330517&length=30021&dtd=dart4.xsd)|[321370](../data/flow/321370.json)|77.0 → 77.4|-82.2 → -82.0|-101.1 → -100.8|
|[DGI](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001382&dcmNo=11660337&eleId=23&offset=426904&length=29713&dtd=dart4.xsd)|[099520](../data/flow/099520.json)|189.4 → 189.3|-17.0 → -16.8|-13.7 → -13.4|
|[DS단석](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001018&dcmNo=11659326&eleId=21&offset=225243&length=36755&dtd=dart4.xsd)|[017860](../data/flow/017860.json)|9,211.3 → 9,211.2|-55.8 → -55.8|-144.7 → -134.9|
|[HLB생명과학](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261112000593&dcmNo=11651907&eleId=21&offset=302310&length=54191&dtd=dart4.xsd)|[067630](../data/flow/067630.json)|450.5 → 450.4|-189.0 → -175.0|-430.5 → -430.5|
|[PS일렉트로닉스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261109000010&dcmNo=11645756&eleId=21&offset=308146&length=36798&dtd=dart4.xsd)|[332570](../data/flow/332570.json)|2,098.2 → 2,098.1|173.7 → 173.3|222.5 → 220.2|
|[대원강업](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116002232&dcmNo=11662749&eleId=21&offset=249554&length=25397&dtd=dart4.xsd)|[000430](../data/flow/000430.json)|13,389.2 → 13,389.3|853.5 → 853.6|778.3 → 772.2|
|[민테크](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113000967&dcmNo=11654763&eleId=21&offset=278433&length=27981&dtd=dart4.xsd)|[452200](../data/flow/452200.json)|39.9 → 40.0|-66.5 → -62.9|-54.3 → -50.7|
|[아고스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001796&dcmNo=11661503&eleId=21&offset=207204&length=30426&dtd=dart4.xsd)|[175140](../data/flow/175140.json)|241.8 → 241.7|-116.3 → -116.3|-123.9 → -75.0|
|[아이로보틱스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001703&dcmNo=11661261&eleId=25&offset=116240&length=35234&dtd=dart4.xsd)|[066430](../data/flow/066430.json)|304.2 → 304.1|-16.6 → -15.8|-21.8 → -21.8|
|[아이티켐](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261127000373&dcmNo=11678229&eleId=21&offset=367612&length=33958&dtd=dart4.xsd)|[309710](../data/flow/309710.json)|355.9 → 355.8|-76.5 → -76.5|-81.4 → -124.8|
|[알트](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001752&dcmNo=11661377&eleId=21&offset=278168&length=28376&dtd=dart4.xsd)|[459550](../data/flow/459550.json)|441.8 → 441.7|-4.5 → -7.9|-2.9 → -2.9|
|[애드포러스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113000943&dcmNo=11654710&eleId=21&offset=201046&length=31251&dtd=dart4.xsd)|[397810](../data/flow/397810.json)|389.1 → 389.2|23.9 → 23.9|21.8 → 21.0|
|[에이럭스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001649&dcmNo=11656647&eleId=21&offset=618780&length=39446&dtd=dart4.xsd)|[475580](../data/flow/475580.json)|600.7 → 600.6|-33.0 → -33.1|-36.0 → -35.4|
|[오늘이엔엠](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116002088&dcmNo=11662312&eleId=23&offset=695803&length=51603&dtd=dart4.xsd)|[192410](../data/flow/192410.json)|128.7 → 128.6|-53.9 → -52.0|235.4 → 257.8|
|[오리엔트정공](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116002057&dcmNo=11662231&eleId=21&offset=325385&length=34908&dtd=dart4.xsd)|[065500](../data/flow/065500.json)|1,229.3 → 1,229.4|-14.8 → -14.9|-22.2 → -37.1|
|[유티아이](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000802&dcmNo=11658770&eleId=21&offset=144681&length=34169&dtd=dart4.xsd)|[179900](../data/flow/179900.json)|172.3 → 172.4|-436.0 → -436.0|-221.1 → -220.1|
|[이렘](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261106000369&dcmNo=11645294&eleId=21&offset=141000&length=32264&dtd=dart4.xsd)|[009730](../data/flow/009730.json)|504.3 → 504.4|-81.7 → -81.7|-102.7 → -101.6|
|[코리아에프티](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001076&dcmNo=11655045&eleId=21&offset=266572&length=36756&dtd=dart4.xsd)|[123410](../data/flow/123410.json)|6,365.0 → 6,365.1|430.4 → 438.7|284.1 → 293.0|
|[현대건설](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001025&dcmNo=11659348&eleId=21&offset=440117&length=43364&dtd=dart4.xsd)|[000720](../data/flow/000720.json)|193,642.1 → 193,642.0|6,644.6 → 6,644.6|4,108.6 → 4,101.0|
|[DXVX](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001592&dcmNo=11656489&eleId=21&offset=349185&length=49182&dtd=dart4.xsd)|[180400](../data/flow/180400.json)|197.5 → 197.5|-154.2 → -154.2|-161.4 → -153.4|
|[광전자](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113000390&dcmNo=11653377&eleId=21&offset=294101&length=38535&dtd=dart4.xsd)|[017900](../data/flow/017900.json)|1,070.9 → 1,070.9|24.3 → 24.6|27.7 → 27.7|
|[국순당](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001418&dcmNo=11660437&eleId=21&offset=254580&length=42785&dtd=dart4.xsd)|[043650](../data/flow/043650.json)|480.9 → 480.9|-30.2 → -30.2|-18.8 → -18.5|
|[그리티](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000962&dcmNo=11659176&eleId=21&offset=147211&length=33893&dtd=dart4.xsd)|[204020](../data/flow/204020.json)|1,456.8 → 1,456.8|64.0 → 64.0|34.5 → 40.2|
|[노브랜드](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116002108&dcmNo=11662367&eleId=21&offset=216715&length=34323&dtd=dart4.xsd)|[145170](../data/flow/145170.json)|5,429.7 → 5,429.7|168.6 → 168.6|93.0 → 83.2|
|[노타](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001136&dcmNo=11655186&eleId=21&offset=201879&length=31319&dtd=dart4.xsd)|[486990](../data/flow/486990.json)|119.9 → 119.9|-141.0 → -140.0|-139.0 → -138.0|
|[대림바스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001691&dcmNo=11656757&eleId=21&offset=340467&length=39093&dtd=dart4.xsd)|[005750](../data/flow/005750.json)|2,336.8 → 2,336.8|185.5 → 184.9|121.9 → 121.9|
|[대성산업](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000553&dcmNo=11658117&eleId=21&offset=275685&length=35728&dtd=dart4.xsd)|[128820](../data/flow/128820.json)|11,873.6 → 11,873.6|365.4 → 363.9|112.2 → 112.2|
|[디에이피](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001936&dcmNo=11661914&eleId=23&offset=268126&length=47399&dtd=dart4.xsd)|[066900](../data/flow/066900.json)|2,503.8 → 2,503.8|-175.8 → -175.8|827.9 → 825.9|
|[러셀](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001366&dcmNo=11660294&eleId=21&offset=196927&length=24138&dtd=dart4.xsd)|[217500](../data/flow/217500.json)|260.3 → 260.3|-0.9 → -0.8|-13.5 → -6.2|
|[미래아이앤지](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001125&dcmNo=11659630&eleId=21&offset=89922&length=37142&dtd=dart4.xsd)|[007120](../data/flow/007120.json)|251.5 → 251.5|4.8 → 4.8|146.6 → 164.1|
|[본느](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001422&dcmNo=11660443&eleId=21&offset=488440&length=33412&dtd=dart4.xsd)|[226340](../data/flow/226340.json)|267.1 → 267.1|-60.7 → -60.7|-137.2 → -134.8|
|[블랙야크아이앤씨](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113000528&dcmNo=11653695&eleId=21&offset=191844&length=33977&dtd=dart4.xsd)|[478560](../data/flow/478560.json)|594.8 → 594.8|112.9 → 112.9|76.4 → 75.2|
|[비비안](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001231&dcmNo=11659908&eleId=21&offset=507978&length=47177&dtd=dart4.xsd)|[002070](../data/flow/002070.json)|1,653.0 → 1,653.0|-49.8 → -45.3|-132.4 → -127.9|
|[비투엔](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113000713&dcmNo=11654139&eleId=21&offset=375022&length=45877&dtd=dart4.xsd)|[307870](../data/flow/307870.json)|87.6 → 87.6|-28.9 → -28.2|34.9 → 34.9|
|[삼성제약](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001947&dcmNo=11661939&eleId=23&offset=342433&length=23759&dtd=dart4.xsd)|[001360](../data/flow/001360.json)|291.3 → 291.3|-96.8 → -98.3|-556.3 → -556.5|
|[셀로맥스사이언스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001415&dcmNo=11660429&eleId=21&offset=264833&length=31252&dtd=dart4.xsd)|[471820](../data/flow/471820.json)|147.3 → 147.3|21.6 → 21.6|0.0 → 28.0|
|[신테카바이오](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001386&dcmNo=11660347&eleId=21&offset=193073&length=30937&dtd=dart4.xsd)|[226330](../data/flow/226330.json)|15.6 → 15.6|-93.5 → -94.0|-99.4 → -100.0|
|[아세아](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000823&dcmNo=11658826&eleId=21&offset=386042&length=34118&dtd=dart4.xsd)|[002030](../data/flow/002030.json)|14,333.9 → 14,333.9|806.4 → 806.5|542.7 → 539.4|
|[아세아시멘트](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000756&dcmNo=11658637&eleId=21&offset=268419&length=33078&dtd=dart4.xsd)|[183190](../data/flow/183190.json)|7,527.0 → 7,527.0|431.5 → 431.5|198.4 → 199.4|
|[알파AI](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116002126&dcmNo=11662431&eleId=21&offset=264637&length=44795&dtd=dart4.xsd)|[043100](../data/flow/043100.json)|100.3 → 100.3|-36.1 → -36.0|-48.6 → -46.7|
|[앤로보틱스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001564&dcmNo=11656410&eleId=23&offset=271653&length=26505&dtd=dart4.xsd)|[138360](../data/flow/138360.json)|221.3 → 221.3|-16.1 → -16.1|-11.3 → -21.8|
|[앱코](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001517&dcmNo=11656259&eleId=21&offset=143058&length=29624&dtd=dart4.xsd)|[129890](../data/flow/129890.json)|527.9 → 527.9|-0.3 → 19.8|23.5 → 23.4|
|[에이루트](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001112&dcmNo=11659587&eleId=21&offset=286513&length=36677&dtd=dart4.xsd)|[096690](../data/flow/096690.json)|382.9 → 382.9|-180.4 → -180.4|-113.3 → -116.5|
|[엑시큐어하이트론](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000772&dcmNo=11658670&eleId=21&offset=319998&length=36847&dtd=dart4.xsd)|[019490](../data/flow/019490.json)|37.1 → 37.1|-47.6 → -69.7|-88.4 → -88.4|
|[엠아이텍](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001123&dcmNo=11655154&eleId=21&offset=221150&length=32161&dtd=dart4.xsd)|[179290](../data/flow/179290.json)|549.1 → 549.1|157.3 → 157.4|0.0 → 49.1|
|[엠에스오토텍](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000384&dcmNo=11657697&eleId=21&offset=494774&length=43514&dtd=dart4.xsd)|[123040](../data/flow/123040.json)|13,369.5 → 13,369.5|683.6 → 683.6|78.9 → 19.5|
|[오디텍](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113000763&dcmNo=11654273&eleId=21&offset=210538&length=38517&dtd=dart4.xsd)|[080520](../data/flow/080520.json)|361.9 → 361.9|-54.0 → -54.0|-52.3 → -47.1|
|[우리기술](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001561&dcmNo=11656403&eleId=21&offset=332517&length=33779&dtd=dart4.xsd)|[032820](../data/flow/032820.json)|530.4 → 530.4|-105.9 → -105.9|390.4 → -190.8|
|[우성머티리얼스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113000860&dcmNo=11654485&eleId=21&offset=276875&length=32135&dtd=dart4.xsd)|[011300](../data/flow/011300.json)|100.6 → 100.6|-17.3 → -18.0|-50.1 → -50.9|
|[위닉스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000602&dcmNo=11658251&eleId=21&offset=268076&length=37151&dtd=dart4.xsd)|[044340](../data/flow/044340.json)|4,215.9 → 4,215.9|-869.1 → -869.1|-936.6 → -932.5|
|[유니트론텍](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001665&dcmNo=11656686&eleId=21&offset=253342&length=59099&dtd=dart4.xsd)|[142210](../data/flow/142210.json)|8,491.9 → 8,491.9|654.9 → 665.4|266.5 → 266.6|
|[유아이디](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001291&dcmNo=11660089&eleId=21&offset=260565&length=34027&dtd=dart4.xsd)|[069330](../data/flow/069330.json)|404.0 → 404.0|13.3 → 13.3|12.3 → 13.0|
|[이루온](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001290&dcmNo=11655585&eleId=21&offset=209311&length=34480&dtd=dart4.xsd)|[065440](../data/flow/065440.json)|379.3 → 379.3|-17.2 → -17.2|-16.2 → -17.6|
|[이오플로우](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000177&dcmNo=11657196&eleId=21&offset=247300&length=35361&dtd=dart4.xsd)|[294090](../data/flow/294090.json)|15.3 → 15.3|-67.9 → -67.9|-147.6 → -141.7|
|[일성아이에스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001058&dcmNo=11659454&eleId=21&offset=435260&length=32295&dtd=dart4.xsd)|[003120](../data/flow/003120.json)|532.6 → 532.6|-26.9 → -27.2|38.3 → 37.9|
|[자람테크놀로지](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000271&dcmNo=11657438&eleId=23&offset=197751&length=22554&dtd=dart4.xsd)|[389020](../data/flow/389020.json)|188.5 → 188.5|-15.7 → -15.7|-6.8 → -2.9|
|[제주반도체](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113000183&dcmNo=11652897&eleId=21&offset=268435&length=37674&dtd=dart4.xsd)|[080220](../data/flow/080220.json)|8,165.4 → 8,165.4|3,488.6 → 3,488.7|2,903.5 → 2,601.7|
|[제주항공](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001567&dcmNo=11660889&eleId=21&offset=228141&length=26942&dtd=dart4.xsd)|[089590](../data/flow/089590.json)|14,757.2 → 14,757.2|799.7 → 799.6|1,691.1 → 1,633.9|
|[지엔코](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261119000368&dcmNo=11666666&eleId=23&offset=448776&length=38189&dtd=dart4.xsd)|[065060](../data/flow/065060.json)|766.8 → 766.8|18.2 → 18.2|14.9 → 16.2|
|[진도](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000622&dcmNo=11658300&eleId=23&offset=221394&length=30549&dtd=dart4.xsd)|[088790](../data/flow/088790.json)|355.8 → 355.8|18.8 → 31.6|30.0 → 40.7|
|[컨텍](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001355&dcmNo=11655773&eleId=21&offset=260564&length=37687&dtd=dart4.xsd)|[451760](../data/flow/451760.json)|524.0 → 524.0|-101.0 → -89.9|29.5 → 29.4|
|[케이비아이동국실업](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113000880&dcmNo=11654556&eleId=21&offset=300259&length=42051&dtd=dart4.xsd)|[001620](../data/flow/001620.json)|6,090.1 → 6,090.1|-111.3 → -111.4|-106.5 → -83.9|
|[킵스파마](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001235&dcmNo=11659918&eleId=21&offset=376086&length=40438&dtd=dart4.xsd)|[256940](../data/flow/256940.json)|2,027.6 → 2,027.6|-80.4 → -80.4|-84.9 → -86.0|
|[타임X AI](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000090&dcmNo=11656982&eleId=21&offset=218124&length=41397&dtd=dart4.xsd)|[304840](../data/flow/304840.json)|48.0 → 48.0|-27.3 → -27.3|0.0 → -68.0|
|[팅크웨어](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001178&dcmNo=11655292&eleId=21&offset=140936&length=32613&dtd=dart4.xsd)|[084730](../data/flow/084730.json)|3,583.8 → 3,583.8|-132.3 → -132.3|-170.8 → -171.6|
|[페스카로](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001241&dcmNo=11659940&eleId=21&offset=228323&length=30987&dtd=dart4.xsd)|[0015S0](../data/flow/0015S0.json)|298.8 → 298.8|8.3 → 8.3|17.5 → 17.8|
|[풍국주정](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113000477&dcmNo=11653572&eleId=21&offset=178775&length=35804&dtd=dart4.xsd)|[023900](../data/flow/023900.json)|1,234.5 → 1,234.5|109.6 → 110.1|99.8 → 100.5|
|[프로텍](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113000134&dcmNo=11652762&eleId=21&offset=267876&length=36969&dtd=dart4.xsd)|[053610](../data/flow/053610.json)|2,178.8 → 2,178.8|629.6 → 629.6|676.3 → 644.4|
|[하이록코리아](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116000401&dcmNo=11657739&eleId=21&offset=186910&length=23447&dtd=dart4.xsd)|[013030](../data/flow/013030.json)|1,727.8 → 1,727.8|498.9 → 494.7|402.6 → 399.4|
|[하이퍼코퍼레이션](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001582&dcmNo=11656471&eleId=21&offset=430353&length=42452&dtd=dart4.xsd)|[065650](../data/flow/065650.json)|653.8 → 653.8|-30.5 → -30.5|-62.5 → -56.9|
|[한패스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261116001598&dcmNo=11660971&eleId=21&offset=337209&length=19939&dtd=dart4.xsd)|[408470](../data/flow/408470.json)|495.2 → 495.2|-49.7 → -48.8|-45.9 → -45.9|
|[해성옵틱스](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261112000650&dcmNo=11652100&eleId=21&offset=307679&length=44111&dtd=dart4.xsd)|[076610](../data/flow/076610.json)|1,780.2 → 1,780.2|12.1 → 12.1|0.0 → -114.4|
|[화성밸브](https://dart.fss.or.kr/report/viewer.do?rcpNo=20261113001288&dcmNo=11655579&eleId=21&offset=288405&length=26158&dtd=dart4.xsd)|[039610](../data/flow/039610.json)|650.4 → 650.4|18.1 → 18.1|19.3 → 18.7|
