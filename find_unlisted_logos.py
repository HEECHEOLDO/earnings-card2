#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""비상장 회사 로고를 찾아 원형으로 만든다  ->  logo/unlisted/{회사코드}.png

  python3 find_unlisted_logos.py              로고가 없는 회사만 (목록 LIST + 비상장 전체)
  python3 find_unlisted_logos.py 00359386     그 회사만 (있어도 다시)
  python3 find_unlisted_logos.py --list-only  LIST 에 적은 회사만

깃허브 Actions 의 '비상장 로고 찾기' 를 눌러 돌리면 된다 (컴퓨터에서 돌려도 같다).
찾는 순서는 find_logos.py 와 같다 (먼저 찾은 것을 쓴다):
 1) 한국어·영어 위키백과 문서에 들어 있는 그림 중 이름에 logo·로고·CI·심볼 이 든 파일
 2) 위키미디어 공용(Commons)에서 '브랜드 logo' 로 검색한 그림
 3) 브랜드 홈페이지 아이콘
그래도 없으면 그대로 둔다 → 카드에서 브랜드 색 원에 이름.

직접 구한 그림은 logo_in_unlisted/{회사코드}.png (jpg·webp 도 됨) 로 넣고 다시 돌리면 원형으로 바꿔 넣는다.
끝나면 logos_check_unlisted.html 을 만든다 — 사이트에서 열어 어디서 가져왔는지 보고,
이상한 것은 logo/unlisted/코드.png 를 지우거나 NO_AUTO 에 코드를 더하면 된다.
"""
import json
import os
import re
import sys

from find_logos import from_page, from_commons, from_site, get
from make_old_logos import round_logo

DIR = os.path.join("logo", "unlisted")
IN_DIR = "logo_in_unlisted"
CHECK = "logos_check_unlisted.html"

# 회사코드: (한국어 위키 문서, 영어 위키 문서, 공용 검색어들, 브랜드 홈페이지)
# 비교 탭에 나오는 브랜드를 먼저 적는다. 여기 없는 회사는 대표 브랜드 이름으로 한국어 위키만 찾아본다.
LIST = {
    # 커피
    "00359386": ("스타벅스", "Starbucks", ["Starbucks Corporation Logo", "Starbucks logo"], "starbucks.co.kr"),
    "01450239": ("메가MGC커피", None, ["Mega Coffee logo", "메가커피 로고"], "mega-mgccoffee.com"),
    "01275948": ("투썸플레이스", "A Twosome Place", ["A Twosome Place logo"], "twosome.co.kr"),
    "01755985": ("컴포즈커피", None, ["Compose Coffee logo"], "composecoffee.com"),
    "00960942": ("이디야커피", "Ediya Coffee", ["Ediya Coffee logo"], "ediya.com"),
    "00989600": ("폴 바셋", None, ["Paul Bassett logo"], "baristapaulbassett.co.kr"),
    "00455404": ("커피빈 앤 티리프", "The Coffee Bean & Tea Leaf", ["Coffee Bean & Tea Leaf logo"], "coffeebeankorea.com"),
    "01553749": ("블루보틀 커피", "Blue Bottle Coffee", ["Blue Bottle Coffee logo"], "bluebottlecoffee.com"),
    # 치킨
    "00656988": ("BHC (기업)", None, ["bhc chicken logo"], "bhc.co.kr"),
    "00320791": ("제너시스BBQ", "Genesis BBQ", ["BBQ chicken logo", "Genesis BBQ logo"], "bbq.co.kr"),
    "00865638": ("굽네치킨", None, ["Goobne logo"], "goobne.co.kr"),
    "01461110": ("노랑통닭", None, ["노랑통닭 로고"], "norangtongdak.co.kr"),
    "01935697": ("처갓집양념치킨", None, ["처갓집 로고"], "cheogajip.co.kr"),
    "00765550": ("네네치킨", None, ["Nene Chicken logo"], "nenechicken.com"),
    # 버거
    "00120979": ("한국맥도날드", "McDonald's", ["McDonald's Golden Arches", "McDonald's logo"], "mcdonalds.co.kr"),
    "00948685": ("버거킹", "Burger King", ["Burger King 2020 logo", "Burger King logo"], "burgerking.co.kr"),
    "01089855": ("맘스터치", "Mom's Touch", ["Mom's Touch logo"], "momstouch.co.kr"),
    "00514105": ("KFC", "KFC", ["KFC logo"], "kfckorea.com"),
    # 토스트·분식
    "01450752": ("이삭토스트", None, ["Isaac Toast logo", "이삭토스트 로고"], "isaac-toast.co.kr"),
    # 빵집
    "01995325": ("파리바게뜨", "Paris Baguette", ["Paris Baguette logo"], "paris.co.kr"),
    "01070750": ("성심당", None, ["성심당 로고"], "sungsimdangmall.co.kr"),
    "01813687": ("런던베이글뮤지엄", None, ["London Bagel Museum logo"], None),
    # 프로야구단
    "00470050": ("두산 베어스", "Doosan Bears", ["Doosan Bears logo", "Doosan Bears emblem"], "doosanbears.com"),
    "00471271": ("롯데 자이언츠", "Lotte Giants", ["Lotte Giants logo", "Lotte Giants emblem"], "giantsclub.com"),
    "00768618": ("키움 히어로즈", "Kiwoom Heroes", ["Kiwoom Heroes logo"], "heroesbaseball.co.kr"),
    "00363097": ("SSG 랜더스", "SSG Landers", ["SSG Landers logo"], "ssglanders.com"),
    "00923507": ("NC 다이노스", "NC Dinos", ["NC Dinos logo"], "ncdinos.com"),
    "00180546": ("삼성 라이온즈", "Samsung Lions", ["Samsung Lions logo"], "samsunglions.com"),
    "00234050": ("한화 이글스", "Hanwha Eagles", ["Hanwha Eagles logo"], "hanwhaeagles.co.kr"),
    "00520249": ("KIA 타이거즈", "Kia Tigers", ["Kia Tigers logo"], "tigers.co.kr"),
    "00981954": ("kt wiz", "KT Wiz", ["KT Wiz logo"], "ktwiz.co.kr"),
    "00100090": ("LG 트윈스", "LG Twins", ["LG Twins logo"], "lgtwins.com"),
    # 수입차
    "00454159": ("메르세데스-벤츠", "Mercedes-Benz", ["Mercedes-Benz Star", "Mercedes-Benz logo"], "mercedes-benz.co.kr"),
    "00222675": ("BMW", "BMW", ["BMW logo (gray)", "BMW logo"], "bmw.co.kr"),
    "01015391": ("포르쉐", "Porsche", ["Porsche crest", "Porsche logo"], "porsche.com"),
    "00336561": ("도요타 자동차", "Toyota", ["Toyota carlogo", "Toyota logo"], "toyota.co.kr"),
    "00534066": ("아우디", "Audi", ["Audi logo detail", "Audi logo"], "audi.co.kr"),
    "00372697": ("볼보 자동차", "Volvo Cars", ["Volvo Cars logo", "Volvo iron mark"], "volvocars.com"),
    # 명품·시계·보석
    "01470792": ("샤넬", "Chanel", ["Chanel logo interlocking cs"], "chanel.com"),
    "00241096": ("루이 비통", "Louis Vuitton", ["Louis Vuitton logo and wordmark", "Louis Vuitton logo"], "louisvuitton.com"),
    "01460643": ("에르메스", "Hermès", ["Hermes logo"], "hermes.com"),
    "00255114": ("까르띠에", "Cartier (jeweler)", ["Cartier logo"], "cartier.com"),
    "00427623": ("크리스챤 디올", "Dior", ["Dior Logo"], "dior.com"),
    "00243605": ("프라다", "Prada", ["Prada logo"], "prada.com"),
    "00490373": ("롤렉스", "Rolex", ["Rolex logo"], "rolex.com"),
    "00314912": ("티파니", "Tiffany & Co.", ["Tiffany & Co. logo"], "tiffany.co.kr"),
    "00450144": ("스와로브스키", "Swarovski", ["Swarovski logo"], "swarovski.com"),
    # 편의점·유통
    "00186513": ("세븐일레븐", "7-Eleven", ["7-eleven logo"], "7-eleven.co.kr"),
    "01003031": ("이마트24", None, ["Emart24 logo"], "emart24.co.kr"),
    "00259572": ("코스트코", "Costco", ["Costco Wholesale logo"], "costco.co.kr"),
    "00411835": ("다이소", "Daiso", ["Daiso logo"], "daiso.co.kr"),
    "01423068": ("올리브영", "CJ Olive Young", ["Olive Young logo"], "oliveyoung.co.kr"),
    "01505760": ("이케아", "IKEA", ["Ikea logo"], "ikea.com"),
    # 배달·커머스
    "01063273": ("배달의민족", "Baemin", ["Baemin logo", "배달의민족 로고"], "baemin.com"),
    # 국내 기업이 투자한 해외 비상장 회사 (포트폴리오 탭 · collect_krcorp.py 의 PRIVATE_LOGO) — 회사코드가 없어 99로 시작하는 번호
    "99000001": ("앤트로픽", "Anthropic", ["Anthropic logo"], "anthropic.com"),
    "01921445": ("뤼튼테크놀로지스", "Wrtn Technologies", ["Wrtn logo"], "wrtn.ai"),
    "01732133": ("월급쟁이부자들", None, ["Weolbu logo"], "weolbu.com"),
    "01590971": ("삼프로TV", None, ["3PROTV logo"], "3protv.com"),
    "01571329": ("쿠팡이츠", None, ["Coupang Eats logo"], "coupangeats.com"),
    "01695300": ("요기요", "Yogiyo", ["Yogiyo logo"], "yogiyo.co.kr"),
    "01019166": ("쿠팡", "Coupang", ["Coupang logo"], "coupang.com"),
    "01153956": ("컬리 (기업)", "Kurly", ["Kurly logo", "Market Kurly logo"], "kurly.com"),
    "01346404": ("SSG닷컴", None, ["SSG.COM logo"], "ssg.com"),
    "01326206": ("11번가", "11st", ["11st logo"], "11st.co.kr"),
    "00310280": ("G마켓", "Gmarket", ["Gmarket logo"], "gmarket.co.kr"),
    "01944598": ("알리익스프레스", "AliExpress", ["AliExpress logo"], "aliexpress.com"),
    "01137727": ("무신사", "Musinsa", ["Musinsa logo"], "musinsa.com"),
    # 패션
    "00553399": ("유니클로", "Uniqlo", ["UNIQLO logo"], "uniqlo.com"),
    "00773586": ("자라 (기업)", "Zara (retailer)", ["Zara logo"], "zara.com"),
    "00834498": ("H&M", "H&M", ["H&M-Logo"], "hm.com"),
    "00136341": ("신성통상", None, ["TOPTEN10 logo", "탑텐 로고"], "topten10mall.com"),
    "00249858": ("노스페이스", "The North Face", ["The North Face logo"], "thenorthfacekorea.co.kr"),
    "01086414": ("파타고니아 (기업)", "Patagonia, Inc.", ["Patagonia logo"], "patagonia.co.kr"),
    "00520850": ("블랙야크", "Black Yak", ["Black Yak logo"], "byn.kr"),
    "00932930": ("네파", None, ["NEPA logo"], "nepa.co.kr"),
    "00411154": ("데상트", "Descente", ["Descente logo"], "descentekorea.co.kr"),
    "01503133": ("나이키", "Nike, Inc.", ["Logo NIKE"], "nike.com"),
    # 게임
    "00547033": ("넥슨", "Nexon", ["Nexon logo"], "nexon.com"),
    "00868194": ("스마일게이트", "Smilegate", ["Smilegate logo"], "smilegate.com"),
    "01455960": ("라이엇 게임즈", "Riot Games", ["Riot Games logo"], "riotgames.com"),
    # 주류·식품
    "00254911": ("오비맥주", "Oriental Brewery", ["Cass beer logo", "Oriental Brewery logo"], "obbeer.co.kr"),
    "00470865": ("하이네켄", "Heineken", ["Heineken logo"], "heineken.com"),
    "00504047": ("아사히 맥주", "Asahi Breweries", ["Asahi Breweries logo"], "asahibeer.co.kr"),
    "00227643": ("팔도 (기업)", "Paldo (company)", ["Paldo logo"], "paldofood.co.kr"),
    # 가구
    "00669353": ("일룸", None, ["iloom logo"], "iloom.com"),
    "00201557": ("시몬스 (기업)", "Simmons Bedding Company", ["Simmons logo"], "simmons.co.kr"),
    "00250599": ("까사미아", None, ["Casamia logo"], "casamia.co.kr"),
    # 핀테크·가상자산·OTT
    "01212921": ("비바리퍼블리카", "Toss (app)", ["Toss logo", "Viva Republica logo"], "toss.im"),
    "01527984": ("토스증권", None, ["Toss Securities logo"], "tossinvest.com"),
    "01421750": ("네이버파이낸셜", None, ["Naver Pay logo"], "naverfincorp.com"),
    "01310241": ("두나무", "Dunamu", ["Upbit logo", "Dunamu logo"], "upbit.com"),
    "01214044": ("빗썸", "Bithumb", ["Bithumb logo"], "bithumb.com"),
    "01263378": ("코인원", None, ["Coinone logo"], "coinone.co.kr"),
    "01221743": ("코빗", "Korbit", ["Korbit logo"], "korbit.co.kr"),
    "01514351": ("티빙", "TVING", ["TVING logo"], "tving.com"),
    "00944926": ("웨이브 (OTT)", "Wavve", ["Wavve logo"], "wavve.com"),
    "01434295": ("넷플릭스", "Netflix", ["Netflix 2015 logo"], "netflix.com"),
    # 항공
    "01100370": ("에어서울", "Air Seoul", ["Air Seoul logo"], "flyairseoul.com"),
    "00764205": ("이스타항공", "Eastar Jet", ["Eastar Jet logo"], "eastarjet.com"),
    "01380727": ("에어프레미아", "Air Premia", ["Air Premia logo"], "airpremia.com"),
    # 빅테크·제약 한국 지사 (비교 탭은 본사 로고를 쓰지만 비상장 탭에서 쓴다)
    "00349200": ("애플 (기업)", "Apple Inc.", ["Apple logo black"], "apple.com"),
    "01473717": ("구글", "Google", ["Google 2015 logo"], "google.co.kr"),
    "01469635": ("메타 플랫폼스", "Meta Platforms", ["Meta Platforms Inc. logo"], "meta.com"),
    "00203519": ("오라클", "Oracle Corporation", ["Oracle logo"], "oracle.com"),
    "00156363": ("IBM", "IBM", ["IBM logo"], "ibm.com"),
    "01487950": ("어도비", "Adobe Inc.", ["Adobe Corporate logo"], "adobe.com"),
    "01053911": ("퀄컴", "Qualcomm", ["Qualcomm logo"], "qualcomm.com"),
    "00221621": ("인텔", "Intel", ["Intel logo (2020, dark blue)"], "intel.com"),
    "01475371": ("테슬라 (기업)", "Tesla, Inc.", ["Tesla Motors logo", "Tesla T symbol"], "tesla.com"),
    "00160603": ("화이자", "Pfizer", ["Pfizer (2021)"], "pfizer.co.kr"),
    "00157760": ("노바티스", "Novartis", ["Novartis-Logo"], "novartis.com"),
    "00248114": ("노보 노디스크", "Novo Nordisk", ["Novo Nordisk logo"], "novonordisk.co.kr"),
    "00111801": ("일라이 릴리", "Eli Lilly and Company", ["Eli Lilly and Company logo"], "lilly.co.kr"),
    "00225733": ("머크 앤드 컴퍼니", "Merck & Co.", ["MSD logo"], "msd-korea.com"),
    "00197980": ("아스트라제네카", "AstraZeneca", ["AstraZeneca logo"], "astrazeneca.co.kr"),
    # 2026-12 추가 (3)
    "01065040": ("하나로마트", None, ["NH Nonghyup logo"], "nhhanaro.co.kr"),
    "01322477": ("동행복권", None, ["동행복권 로고"], "dhlottery.co.kr"),
    "00120687": ("린나이", "Rinnai", ["Rinnai logo"], "rinnai.co.kr"),
    "01258464": ("문피아", None, ["Munpia logo"], "munpia.com"),
    "01587038": ("빅히트 뮤직", "Big Hit Music", ["Big Hit Music logo"], "ibighit.com"),
    "01171509": ("스케쳐스", "Skechers", ["Skechers logo"], "skechers.co.kr"),
    "01141100": ("스타쉽엔터테인먼트", "Starship Entertainment", ["Starship Entertainment logo"], "starship-ent.com"),
    "01753525": ("어도어", "Ador (company)", ["ADOR logo"], "ador.world"),
    "00111731": ("캐리어에어컨", "Carrier Global", ["Carrier logo"], "carrier.co.kr"),
    "00202228": ("천재교육", None, ["Chunjae logo"], "chunjae.co.kr"),
    "01374692": ("시대인재", None, ["시대인재 로고"], "sdij.com"),
    "00112882": ("교보생명", "Kyobo Life Insurance", ["Kyobo Life Insurance logo"], "kyobo.com"),
    "00222374": ("현대카드", "Hyundai Card", ["Hyundai Card logo"], "hyundaicard.com"),
    "00219051": ("롯데카드", "Lotte Card", ["Lotte Card logo"], "lottecard.co.kr"),
    "00124656": ("비씨카드", "BC Card", ["BC Card logo"], "bccard.com"),
    "00857392": ("KB국민카드", "KB Kookmin Card", ["KB Kookmin Card logo"], "kbcard.com"),
    "01042623": ("하나카드", "Hana Card", ["Hana Card logo"], "hanacard.co.kr"),
    "00958822": ("우리카드", "Woori Card", ["Woori Card logo"], "wooricard.com"),
    # 2026-12 추가 (4)
    "01377158": ("아이디어스", None, ["Idus logo"], "idus.com"),
    "01582112": ("세탁특공대", None, ["세탁특공대 로고"], "washswat.com"),   # laundrygo.com 은 런드리고(다른 회사)
    "01647057": ("아이엠택시", None, ["i.M Taxi logo"], "imtaxi.co.kr"),
    "01608447": ("스윙 (기업)", None, ["Swing mobility logo"], "swingmobility.co"),
    "01645679": ("지쿠", None, ["GCOO logo"], "gcoo.io"),
    "01544273": ("윌라", None, ["Welaaa logo"], "welaaa.com"),
    "00116994": ("피죤", None, ["Pigeon Korea logo"], "pigeon.co.kr"),
    "01452802": ("헨켈", "Henkel", ["Henkel logo"], "henkel.co.kr"),
    "00362140": ("테팔", "Tefal", ["Tefal logo"], "tefal.co.kr"),
    "00114385": ("도루코", "Dorco", ["Dorco logo"], "dorco.co.kr"),
    "00137599": ("한일전기", None, ["Hanil Electric logo"], "hanilelec.co.kr"),
    "00914022": ("휴롬", "Hurom", ["Hurom logo"], "hurom.co.kr"),
    "00139144": ("아트박스", None, ["Artbox logo"], "artbox.co.kr"),
    "00370893": ("휘슬러", "Fissler", ["Fissler logo"], "fissler.co.kr"),
    "00678403": ("일렉트로룩스", "Electrolux", ["Electrolux logo"], "electrolux.co.kr"),
    "00207162": ("코멕스", None, ["Komax logo"], "komax.co.kr"),
    "00928618": ("텐바이텐", None, ["10x10 logo"], "10x10.co.kr"),
}
# 자동으로 찾은 그림이 틀렸던 회사 — 다시 돌려도 자동으로는 안 찾는다 (logo_in_unlisted 로 직접 넣는다)
NO_AUTO = {"01582112", "01595921", "01149625", "01141100", "00222374", "00219051", "00120687"}   # 안테나(카카오엔터 로고가 잡힘) · 아이피엑스(캐릭터 로고가 잡힘)
# 위키·공용에서 틀린 그림이 잡혔던 회사는 브랜드 홈페이지 아이콘만 본다 (받은 뒤 눈으로 확인)
SITE_ONLY = set(NO_AUTO) - {"01595921", "01582112", "00120687"}   # 안테나·세탁특공대(홈페이지 아이콘이 맞는지 확인 못 함) · 린나이(아이콘이 흐림)
LIST.update({
    "00408859": ("놀부", None, [], "nolboo.co.kr"),
    "01551565": ("발란", None, [], "balaan.co.kr"),
    "01595921": ("안테나", None, [], "antenna.co.kr"),
    "01149625": ("라인프렌즈", None, [], "ipx.co.kr"),
    "00562704": ("원할머니보쌈", None, [], "wonandone.co.kr"),
    "00141723": ("윈저글로벌", None, [], "windsorglobal.co.kr"),
    "00319166": ("대방건설", None, [], "daebanggroup.com"),
})

LIST.update({   # 2026-12-31 — 대량 추가한 회사 (위키 문서 이름 · 브랜드 홈페이지)
    "00219538": ("밀레 (기업)", "Miele", ["Miele logo"], "miele.co.kr"),
    "01355800": ("빌리프랩", "Belift Lab", ["Belift Lab logo"], "belift.kr"),
    "01646067": ("더리터", None, [], "theliter.co.kr"),
    "00102973": ("고려은단", None, [], "koreaeundan.com"),
    "01638138": ("고피자", None, ["GOPIZZA logo"], "gopizza.kr"),
    "00188894": ("골든듀", None, [], "goldendew.co.kr"),
    "01503674": ("구몬학습", None, [], "kumon.co.kr"),
    "01619902": ("그립 (앱)", None, [], "grip.show"),
    "00610384": ("김가네", None, [], "gimgane.co.kr"),
    "00108269": ("켈로그", "Kellogg's", ["Kellogg's logo"], "kellogg.co.kr"),
    "00233060": ("뉴스킨", "Nu Skin Enterprises", ["Nu Skin logo"], "nuskin.com"),
    "01453351": ("뉴트리원", None, [], "nutrione.co.kr"),
    "00584928": ("니콘", "Nikon", ["Nikon logo"], "nikon-image.co.kr"),
    "01451681": ("이차돌", None, [], "ichadol.co.kr"),
    "00694818": ("동아출판", None, [], "dongapublishing.com"),
    "00119113": ("동화면세점", None, [], "dwdfs.com"),
    "01212161": ("드롱기", "De'Longhi", ["De'Longhi logo"], "delonghi.com"),
    "01438352": ("딘타이펑", "Din Tai Fung", ["Din Tai Fung logo"], "dintaifung.co.kr"),
    "00637725": ("롯데자산개발", None, [], "lotteasset.co.kr"),
    "00294973": ("U+유모바일", None, [], "uplusumobile.com"),
    "00112873": ("미래엔", None, [], "mirae-n.com"),
    "01746978": ("바르다김선생", None, [], "bardakimsunsaeng.com"),
    "00193993": ("바슈롬", "Bausch & Lomb", ["Bausch + Lomb logo"], "bausch.co.kr"),
    "00410544": ("배상면주가", None, [], "soolsool.co.kr"),
    "00806097": ("브레댄코", None, [], "bredenco.co.kr"),
    "01697788": ("브리타", "Brita GmbH", ["Brita logo"], "brita.co.kr"),
    "01706448": ("블루엘리펀트", None, [], "blueelephant.co.kr"),
    "00875893": ("비타민하우스", None, [], "vitaminhouse.co.kr"),
    "00126900": ("삼양라운드스퀘어", None, [], "samyangroundsquare.com"),
    "00840985": ("서울장수", None, [], "sjmakgeolli.co.kr"),
    "01084674": ("센트럴시티", None, [], "centralcityseoul.co.kr"),
    "00947668": ("스시로", "Sushiro", ["Sushiro logo"], "sushiro.co.kr"),
    "01307618": ("고팍스", None, [], "gopax.co.kr"),
    "01345539": ("슬립앤슬립", None, [], "sleepnsleep.co.kr"),
    "01757451": ("씨스페이스", None, [], "cspace24.co.kr"),
    "01557781": ("아크메드라비", None, [], "acmedelavie.com"),
    "00982281": ("에임메드", None, [], "aimmed.com"),
    "00290223": ("NXC", "NXC (company)", ["NXC logo"], "nxc.com"),
    "01777303": ("인생네컷", None, [], "life4cut.net"),
    "01582556": ("오뚜기", "Ottogi", ["Ottogi logo"], "ottogi.co.kr"),
    "00295936": ("리본카", None, [], "reborncar.co.kr"),
    "00618508": ("프리드라이프", None, [], "preedlife.com"),
    "01431429": ("위메프", "WeMakePrice", ["WeMakePrice logo"], "wemakeprice.com"),
    "01467035": ("위워크", "WeWork", ["WeWork logo"], "wework.com"),
    "00199322": ("유니레버", "Unilever", ["Unilever logo"], "unilever.co.kr"),
    "00447715": ("이브자리", None, [], "evezary.co.kr"),
    "01086168": ("이성당", None, [], "leesungdang1945.com"),
    "00185152": ("재능교육", None, [], "jei.com"),
    "01543900": ("정샘물", None, [], "jsmbeauty.com"),
    "00251677": ("재팬 타바코 인터내셔널", "Japan Tobacco International", ["JTI logo"], "jti.com"),
    "01365490": ("조아라", None, [], "joara.com"),
    "00252223": ("종근당건강", None, [], "ckdhc.com"),
    "01465082": ("지코바", None, [], "gcova.co.kr"),
    "01171402": ("지피클럽", None, [], "gpclub.co.kr"),
    "00857550": ("카페베네", "Caffe Bene", ["Caffe Bene logo"], "caffebene.co.kr"),
    "01646173": ("카페봄봄", None, [], "cafebombom.co.kr"),
    "01738474": ("커피리브레", None, [], "coffeelibre.kr"),
    "01537990": ("커피에반하다", None, [], "coffeebanhada.com"),
    "01398559": ("컬럼비아 스포츠웨어", "Columbia Sportswear", ["Columbia Sportswear logo"], "columbiakorea.co.kr"),
    "01494172": ("마켓컬리", None, [], "kurly.com"),
    "01069505": ("KT M모바일", None, [], "ktmmobile.com"),
    "01277380": ("쿠쿠전자", "Cuckoo Electronics", ["Cuckoo Electronics logo"], "cuckoo.co.kr"),
    "01277140": ("쿠퍼비전", "CooperVision", ["CooperVision logo"], "coopervision.co.kr"),
    "01470297": ("템퍼", "Tempur Sealy International", ["Tempur logo"], "tempur.co.kr"),
    "01464241": ("티르티르", None, [], "tirtir.co.kr"),
    "01563852": ("팀프레시", None, [], "teamfresh.co.kr"),
    "01218800": ("파라타항공", None, [], "parataair.com"),
    "00602923": ("푸르밀", None, [], "purmil.co.kr"),
    "00231336": ("풀무원", "Pulmuone", ["Pulmuone logo"], "pulmuone.co.kr"),
    "01372700": ("프레시지", None, [], "fresheasy.co.kr"),
    "01378351": ("플라잉타이거 코펜하겐", "Flying Tiger Copenhagen", ["Flying Tiger Copenhagen logo"], "flyingtiger.com"),
    "01371349": ("피자스쿨", None, [], "pizzaschool.net"),
    "01233924": ("하림펫푸드", None, [], "harimpetfood.com"),
    "01490130": ("하이디라오", "Haidilao", ["Haidilao logo"], "haidilao.com"),
    "00561936": ("하이트진로", "HiteJinro", ["HiteJinro logo"], "hitejinro.com"),
    "01151055": ("하이파킹", None, [], "hiparking.co.kr"),
    "00860350": ("한국금거래소", None, [], "koreagoldx.co.kr"),
    "00306807": ("알콘", "Alcon", ["Alcon logo"], "alcon.com"),
    "01705856": ("아큐브", "Acuvue", ["Acuvue logo"], "acuvue.co.kr"),
    "00303332": ("펩시", "Pepsi", ["Pepsi logo 2023"], "pepsi.com"),
    "00155920": ("필립 모리스 인터내셔널", "Philip Morris International", ["Philip Morris International logo"], "pmi.com"),
    "00246301": ("한솔교육", None, [], "hansoledu.com"),
    "00152455": ("현대케피코", None, [], "hyundai-kefico.com"),
    "01436257": ("휘닉스파크", None, [], "phoenixhnr.co.kr"),
    "01221877": ("휴테크", None, [], "hutech.co.kr"),
    "01604812": ("갤럭시코퍼레이션", None, [], None),
    "00988531": ("젤리피쉬엔터테인먼트", "Jellyfish Entertainment", ["Jellyfish Entertainment logo"], None),
    "01479827": ("위에화엔터테인먼트", "Yuehua Entertainment", ["Yuehua Entertainment logo"], None),
    "00299367": ("SLL (기업)", "SLL (company)", ["SLL logo"], None),
    "01502134": ("레고랜드 코리아", None, [], None),
})
NO_AUTO.discard("00219538")
# 2026-12-31 눈으로 확인해 틀린 그림(다른 회사·일반 아이콘·흐림)이었던 곳 — 자동으로 다시 받지 않는다
NO_AUTO |= set("01646067 00102973 00108269 00584928 01212161 00112873 01697788 01307618 01557781 00290223 00618508 01431429 00447715 01543900 01365490 00252223 01171402 01277380 01470297 01563852 01151055 01436257 00988531".split())


def companies():
    with open(os.path.join("data", "unlisted", "index.json"), encoding="utf-8") as f:
        return {c["code"]: c for c in json.load(f)["companies"]}


def from_folder(only):
    done = []
    if not os.path.isdir(IN_DIR):
        return done
    for f in sorted(os.listdir(IN_DIR)):
        m = re.fullmatch(r"(\d{8})\.(png|jpe?g|webp)", f, re.I)
        if not m or (only and m.group(1) not in only):
            continue
        dst = os.path.join(DIR, m.group(1) + ".png")
        open(dst, "wb").write(round_logo(open(os.path.join(IN_DIR, f), "rb").read()))
        done.append((m.group(1), f, "직접 넣음 · %s/%s" % (IN_DIR, f), dst))
        print("  %s %-16s 직접 넣음" % (m.group(1), f))
    return done


def main():
    os.makedirs(DIR, exist_ok=True)
    only = {a for a in sys.argv[1:] if re.fullmatch(r"\d{8}", a)}
    allc = companies()
    rows = from_folder(only)
    manual = {r[0] for r in rows}
    targets = list(LIST.keys())
    if "--list-only" not in sys.argv:          # 목록에 없는 비상장사도 대표 브랜드 이름으로 한 번
        targets += [c for c in allc if c not in LIST]
    for code in targets:
        if code in manual or (code in NO_AUTO and not (only and code in only and code in SITE_ONLY)) or (only and code not in only):
            continue
        dst = os.path.join(DIR, code + ".png")
        if not only and os.path.exists(dst):
            continue
        c = allc.get(code, {})
        if code in LIST:
            ko, en, words, domain = LIST[code]
        else:
            brand = re.split(r"[,(]", c.get("brand") or c.get("name") or "")[0].strip()
            ko, en, words, domain = brand or None, None, [], None
        name = c.get("brand") or c.get("name") or ko or code
        got, why = None, ""
        steps = (lambda: from_site(domain),) if code in SITE_ONLY else (lambda: from_page("ko", ko), lambda: from_page("en", en), lambda: from_commons(words), lambda: from_site(domain))
        for step in steps:
            try:
                r = step()
            except Exception as e:            # noqa: BLE001
                why = repr(e)[:80]
                continue
            if not r:
                continue
            try:
                raw = get(r[0])
                if len(raw) < 300:            # 빈 아이콘
                    continue
                open(dst, "wb").write(round_logo(raw))
                got = r[1]
                break
            except Exception as e:            # noqa: BLE001
                why = repr(e)[:80]
        rows.append((code, name, got or ("못 찾음 " + why).strip(), dst if got else None))
        print("  %s %-16s %s" % (code, name[:16], got or "못 찾음"))

    # 확인 화면 — 사이트에서 열어 본다 (https://.../logos_check_unlisted.html)
    have = sorted(f[:-4] for f in os.listdir(DIR) if f.endswith(".png"))
    seen = {r[0] for r in rows}
    rows += [(c, (allc.get(c) or {}).get("brand") or (allc.get(c) or {}).get("name") or c, "이전에 받아 둔 것",
              os.path.join(DIR, c + ".png")) for c in have if c not in seen]
    cells = "".join(
        ('<figure><img src="%s"><figcaption>%s<br><b>%s</b><br>%s</figcaption></figure>' % (p, c, n, s)) if p else
        ('<figure><div class="no">%s</div><figcaption>%s<br><b>%s</b><br>%s</figcaption></figure>' % (n, c, n, s))
        for c, n, s, p in rows)
    open(CHECK, "w", encoding="utf-8").write(
        "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>"
        "<title>비상장 로고 확인</title>"
        "<style>body{font:14px sans-serif;background:#f4f4f2;margin:20px}div.g{display:flex;flex-wrap:wrap;gap:14px}"
        "figure{margin:0;width:150px;text-align:center}img,.no{width:100px;height:100px;border-radius:50%;"
        "background:#6B7078;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:12px;"
        "box-shadow:0 0 0 1px #ddd}figcaption{font-size:11px;color:#555;margin-top:6px;word-break:break-all}</style>"
        "<h2>비상장 로고 — 이상한 것은 logo/unlisted/코드.png 를 지우세요 (회색은 못 찾은 곳: 카드에 브랜드 색 원)</h2>"
        "<div class=g>" + cells + "</div>")
    print("\n로고 있음 %d곳 · 이번에 찾음 %d / %d · 확인: %s" % (
        len(have), sum(1 for r in rows if r[3] and r[2] != "이전에 받아 둔 것"), len(rows), CHECK))


if __name__ == "__main__":
    main()
