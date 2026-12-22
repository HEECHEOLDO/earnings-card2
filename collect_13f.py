#!/usr/bin/env python3
"""
유명 투자자·기관의 미국 주식 보유 현황(13F) -> data/13f.json

SEC EDGAR 에서 최신 13F-HR 을 받아 종목별 비중을 계산한다.
13F 는 분기마다 내는 공시라 보통 한 분기 늦다 (9월 말 보유분이 11월 중순 공개).

사용법:
    python3 collect_13f.py              # 전체
    python3 collect_13f.py berkshire    # 하나만
    python3 collect_13f.py --verify     # CIK 가 맞는지 SEC 등록명 확인
    python3 collect_13f.py --find 하버드 # 이름으로 CIK 찾기 (영문으로)

표준 라이브러리만 사용한다.
"""

import gzip
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import urllib.error
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta

UA = "fincard personal project heecheoldo@gmail.com"
OUT = "data/13f.json"
TOP_N = 40                 # 종목이 수천 개인 기관도 있어 상위만 저장
NAME_VER = 14
SLEEP = 0.15

# (키, 카드 제목, 공시 주체, CIK)
# CIK 는 --verify 로 SEC 등록명이 맞는지 꼭 확인할 것
FUNDS = [
    ("berkshire",  "워런 버핏",        "Berkshire Hathaway",                  1067983),
    ("ark",        "캐시 우드",        "ARK Investment Management",           1697748),
    ("gates",      "빌 게이츠",        "Gates Foundation Trust",              1166559),
    ("harvard",    "하버드 대학",      "Harvard Management Co",               1082621),
    ("scion",      "마이클 버리",      "Scion Asset Management",              1649339),
    ("duquesne",   "드러켄밀러",       "Duquesne Family Office",              1536411),
    ("pershing",   "빌 애크먼",        "Pershing Square Inc",                 2026053),   # 2026년 2분기부터 상장 모회사가 공시 (옛 1336528)
    ("bridgewater","레이 달리오",      "Bridgewater Associates",              1350694),
    ("rentech",    "르네상스 테크",    "Renaissance Technologies",            1037389),
    ("soros",      "조지 소로스",      "Soros Fund Management",               1029160),
    ("appaloosa",  "데이비드 테퍼",    "Appaloosa LP",                        1656456),
    ("baupost",    "세스 클라만",      "Baupost Group",                       1061768),
    ("thirdpoint", "댄 로브",          "Third Point",                         1040273),
    ("greenlight", "데이비드 아인혼",  "DME Capital Management",              1489933),   # 2024년부터 DME 이름으로 공시 (옛 Greenlight 1079114)
    ("tiger",      "타이거 글로벌",    "Tiger Global Management",             1167483),
    ("citadel",    "켄 그리핀",        "Citadel Advisors",                    1423053),
    ("himalaya",   "리루",             "Himalaya Capital Management",         1709323),
    ("icahn",      "칼 아이칸",        "Icahn Carl C",                        921669),
    ("lonepine",   "론파인",           "Lone Pine Capital",                   1061165),
    ("coatue",     "코튜",             "Coatue Management",                   1135730),
    ("norges",     "노르웨이 국부펀드", "Norges Bank",                        1374170),
    ("nps",        "국민연금",         "National Pension Service",            1608046),
    ("softbank",   "손정의(소프트뱅크)", "SoftBank Group Corp",                 1065521),   # 소프트뱅크그룹 본사 공시 (언론의 '손정의 포트폴리오')
    ("visionfund", "소프트뱅크 비전펀드", "SB Investment Advisers",            1731509),   # 비전펀드 운용사 — 본사와 따로 공시
    ("duan",       "돤융핑",           "H&H International Investment",        1759760),
    ("tci",        "크리스 혼",        "TCI Fund Management",                 1647251),
    ("akre",       "척 아크레",        "Akre Capital Management",             1112520),
    ("elliott",    "폴 싱어",          "Elliott Investment Management",       1791786),
    ("point72",    "스티브 코헨",      "Point72 Asset Management",            1603466),
    ("viking",     "바이킹 글로벌",    "Viking Global Investors",             1103804),
    ("fairfax",    "프렘 왓사",        "Fairfax Financial Holdings",          915191),
    ("markel",     "마켈",             "Markel Group",                        1096343),
    ("pif",        "사우디 국부펀드",  "Public Investment Fund",              1767640),
    ("mubadala",   "아부다비 무바달라", "Mubadala Investment",                1704268),
    ("temasek",    "싱가포르 테마섹",  "Temasek Holdings",                    1021944),
    ("oaktree",    "하워드 막스",      "Oaktree Capital Management",          949509),
    ("fundsmith",  "테리 스미스",      "Fundsmith LLP",                       1569205),
    ("pabrai",     "모니시 파브라이",  "Dalal Street",                        1549575),
    ("trian",      "넬슨 펠츠",        "Trian Fund Management",               1345471),
    ("altimeter",  "브래드 거스너",    "Altimeter Capital Management",        1541617),
    ("thiel",      "피터 틸",          "Thiel Macro",                         1562087),
    ("d1",         "댄 선드하임",      "D1 Capital Partners",                 1747057),
    ("millervalue","빌 밀러",          "Miller Value Partners",               1135778),
    ("russo",      "토마스 루소",      "Gardner Russo & Quinn",               860643),
    ("bok",        "한국은행",         "Bank of Korea",                       1965704),
    ("kic",        "한국투자공사",     "Korea Investment Corp",               1441689),
    ("snb",        "스위스 중앙은행",  "Swiss National Bank",                 1582202),
    ("baillie",    "베일리 기포드",    "Baillie Gifford",                     1088875),
    ("baron",      "론 배런",          "BAMCO",                               1017918),
    ("a16z",       "앤드리슨 호로위츠", "a16z Capital Management",            1540358),
    ("lightspeed", "라이트스피드",     "Lightspeed Management",               1702122),
    ("gmo",        "제레미 그랜섬",    "Grantham Mayo Van Otterloo",          1352662),
    ("paulson",    "존 폴슨",          "Paulson & Co",                        1035674),
    ("tudor",      "폴 튜더 존스",     "Tudor Investment",                    923093),
    ("maverick",   "리 에인슬리",      "Maverick Capital",                    934639),
    ("starboard",  "스타보드 밸류",    "Starboard Value",                     1517137),
    ("mit",        "MIT 대학",         "Massachusetts Institute of Technology", 351051),
    ("wellcome",   "웰컴 트러스트",    "Wellcome Trust",                      1026720),
    ("mirae",      "미래에셋자산운용", "Mirae Asset Global Investments",      1569395),
    # ---- 자산운용사·대형 금융사 (고객 돈을 굴리는 곳 — 지수펀드 비중이 커서 시가총액 순서와 비슷하다) ----
    ("blackrock",  "블랙록",           "BlackRock Inc",                       2012383),   # 2024년 재편 뒤 새 모회사 (옛 1364742)
    ("vanguard",   "뱅가드",           "Vanguard Portfolio Management",       (2100121, 2100119)),   # 2026년부터 지수(VPM)·액티브(VCM) 둘로 나눠 공시 → 합친다 (옛 102909)
    ("statestreet","스테이트 스트리트", "State Street Corp",                  93751),
    ("fidelity",   "피델리티",         "FMR LLC",                             315066),
    ("jpmorgan",   "JP모건",           "JPMorgan Chase & Co",                 19617),
    ("morganstanley","모건스탠리",     "Morgan Stanley",                      895421),
    ("goldman",    "골드만삭스",       "Goldman Sachs Group",                 886982),
    ("bofa",       "뱅크오브아메리카", "Bank of America Corp",                70858),
    ("troweprice", "T. 로우 프라이스", "T. Rowe Price Associates",            80255),
    ("geode",      "지오드 캐피털",    "Geode Capital Management",            1214717),
    ("invesco",    "인베스코",         "Invesco Ltd",                         914208),
    ("northern",   "노던 트러스트",    "Northern Trust Corp",                 73124),
    ("wellington", "웰링턴",           "Wellington Management Group",         902219),
    ("ubs",        "UBS",              "UBS Group AG",                        1610520),
    # ---- 유명 기업 (회사가 직접 들고 있는 상장 주식) ----
    # 애플·MS·메타·테슬라·오라클은 13F 를 내지 않는다 (상장 주식 1억 달러 이상 보유 기관만 의무).
    # 세일즈포스·퀄컴은 2023년 이후 공시가 끊겼다.
    ("alphabet",   "알파벳(구글)",     "Alphabet Inc",                        1652044),
    ("nvidia",     "엔비디아",         "NVIDIA Corp",                         1045810),
    ("amazon",     "아마존",           "Amazon com Inc",                      1018724),
    ("amd",        "AMD",              "Advanced Micro Devices",              2488),
    ("intel",      "인텔",             "Intel Corp",                          50863),
    ("uber",       "우버",             "Uber Technologies",                   1543151),
    ("cisco",      "시스코",           "Cisco Systems",                       858877),
    ("jnj",        "존슨앤드존슨",     "Johnson & Johnson",                   200406),
    ("pfizer",     "화이자",           "Pfizer Inc",                          78003),
    ("merck",      "머크",             "Merck & Co",                          310158),
    ("gilead",     "길리어드",         "Gilead Sciences",                     882095),
    ("regeneron",  "리제네론",         "Regeneron Pharmaceuticals",           872589),
    ("gsk",        "GSK",              "GSK plc",                             1131399),
    ("sanofi",     "사노피",           "Sanofi",                              1121404),
    ("toyota",     "도요타",           "Toyota Motor Corp",                   1094517),
    ("siemens",    "지멘스",           "Siemens AG",                          940418),
    ("alibaba",    "알리바바",         "Alibaba Group Holding",               1577552),
    ("samsungct",  "삼성물산",         "Samsung C&T Corp",                    1928668),
    ("blackstone", "블랙스톤",         "Blackstone Inc",                      1393818),
    ("brookfield", "브룩필드",         "Brookfield Corp",                     1001085),
]
MANAGERS = {"blackrock", "vanguard", "statestreet", "fidelity", "jpmorgan", "morganstanley", "goldman", "bofa",
            "troweprice", "geode", "invesco", "northern", "wellington", "ubs"}
CORPS = {"alphabet", "nvidia", "amazon", "amd", "intel", "uber", "cisco", "jnj", "pfizer",
         "merck", "gilead", "regeneron", "gsk", "sanofi", "toyota", "siemens", "alibaba", "samsungct",
         "blackstone", "brookfield"}

# 카드에 한글로 보이게 — 없는 회사는 영문 이름을 정리해서 쓴다
KO = {
    # 빅테크
    "APPLE": "애플", "MICROSOFT": "MS", "AMAZON": "아마존", "ALPHABET": "알파벳",
    "NVIDIA": "엔비디아", "META PLATFORMS": "메타", "TESLA": "테슬라", "NETFLIX": "넷플릭스",
    "ORACLE": "오라클", "SALESFORCE": "세일즈포스", "ADOBE": "어도비", "BROADCOM": "브로드컴",
    "ADVANCED MICRO DEVICES": "AMD", "INTEL": "인텔", "QUALCOMM": "퀄컴", "MICRON": "마이크론",
    "TAIWAN SEMICONDUCTOR": "TSMC", "ARM HOLDINGS": "ARM", "APPLIED MATERIALS": "어플라이드",
    "LAM RESEARCH": "램리서치", "KLA": "KLA", "TEXAS INSTRUMENTS": "TI", "ANALOG DEVICES": "ADI",
    "SERVICENOW": "서비스나우", "SNOWFLAKE": "스노우", "DATADOG": "데이터독",
    "CROWDSTRIKE": "크라우드", "PALO ALTO": "팔로알토", "FORTINET": "포티넷", "WORKDAY": "워크데이",
    "INTUIT": "인튜이트", "AUTODESK": "오토데스크", "SYNOPSYS": "시놉시스", "CADENCE": "케이던스",
    "UBER": "우버", "DOORDASH": "도어대시",
     "PAYPAL": "페이팔", 
    "ROBLOX": "로블록스", "ROKU": "로쿠", "ZOOM": "줌비디오",  "PINTEREST": "핀터레스트",
    "SNAP": "스냅", "REDDIT": "레딧", "DUOLINGO": "듀오링고", "UNITY": "유니티", "TWILIO": "트윌리오",
    "MONGODB": "몽고DB", "CLOUDFLARE": "클플레어", "OKTA": "옥타", "ZSCALER": "지스케일러",
    "DELL": "DELL", "HEWLETT PACKARD": "HPE", "HP INC": "HP", "IBM": "IBM", "INTERNATIONAL BUSINESS": "IBM",
    "CISCO": "시스코", "ARISTA": "아리스타", "SUPER MICRO": "슈퍼마이크로", "VERTIV": "버티브",
    # 금융
    "BERKSHIRE HATHAWAY": "버크셔", "JPMORGAN": "JP모건", "BANK AMER": "BoA", "BANK AMERICAN": "BoA", "BANK OF AMER": "BoA",
    "BANK OF AMERICA": "BoA", "WELLS FARGO": "웰스파고", "CITIGROUP": "씨티",
    "GOLDMAN SACHS": "골드만삭스", "MORGAN STANLEY": "모건스탠리", "AMERICAN EXPRESS": "아멕스",
    "VISA": "비자", "MASTERCARD": "마스터카드", "CAPITAL ONE": "캐피털원", "BLACKROCK": "블랙록",
    "BLACKSTONE": "블랙스톤", "KKR": "KKR", "APOLLO": "아폴로", "SCHWAB": "슈왑", "CHARLES SCHWAB": "슈왑",
    "S&P GLOBAL": "S&P글로벌", "MOODYS": "무디스", "MSCI": "MSCI", "CME": "CME", "ICE": "ICE",
    "INTERCONTINENTAL EXCH": "ICE", "CHUBB": "처브", "PROGRESSIVE": "프로그레시브", "AON": "에이온",
    "MARSH": "마시맥레넌", "ALLY FINL": "앨리파이낸셜", "ALLY FINANCIAL": "앨리파이낸셜", "NU HOLDINGS": "누뱅크", "NU HOLDINGS": "누뱅크",
    "AMERICAN INTL": "AIG", "METLIFE": "메트라이프", "PRUDENTIAL": "푸르덴셜", "US BANCORP": "US뱅코프",
    "PNC": "PNC", "TRUIST": "트루이스트", "FISERV": "파이서브", "SOFI": "소파이",
    # 소비
    "COCA COLA": "코카콜라", "PEPSICO": "펩시코", "PROCTER & GAMBLE": "P&G", "PROCTER GAMBLE": "P&G",
    "WALMART": "월마트", "COSTCO": "코스트코", "TARGET": "타겟", "HOME DEPOT": "홈디포", "LOWES": "로우스",
    "MCDONALDS": "맥도날드", "STARBUCKS": "스타벅스", "CHIPOTLE": "치폴레", "DOMINOS": "도미노",
    "NIKE": "나이키",  "KRAFT HEINZ": "크래프트", "MONDELEZ": "몬델리즈",
    "CONSTELLATION BRANDS": "컨스텔레이션", "ALTRIA": "알트리아",
    "COLGATE": "콜게이트", "KIMBERLY": "킴벌리", "ESTEE LAUDER": "에스티로더", "KROGER": "크로거",
    "DOLLAR GENERAL": "달러제너럴", "DOLLAR TREE": "달러트리", "TJX": "TJX", "ROSS STORES": "로스스토어",
    "MARRIOTT": "메리어트", "HILTON": "힐튼", "LAS VEGAS SANDS": "샌즈",
    "WALT DISNEY": "디즈니", "DISNEY": "디즈니", "WARNER BROS": "워너브라더스", "COMCAST": "컴캐스트",
    "CHARTER": "차터", "LIVE NATION": "라이브네이션", "SIRIUS XM": "시리우스XM", "LIBERTY MEDIA": "리버티미디어",
    "LIBERTY BROADBAND": "리버티BB", "FORMULA ONE": "포뮬러원", "ATLANTA BRAVES": "브레이브스",
    "TAKE TWO": "테이크투", "ELECTRONIC ARTS": "EA", "FORD": "포드", "GENERAL MOTORS": "GM",
    "RIVIAN": "리비안", "LUCID": "루시드", "CARVANA": "카바나", "AUTOZONE": "오토존", "OREILLY": "오라일리",
    # 헬스케어
    "UNITEDHEALTH": "UNH", "JOHNSON & JOHNSON": "J&J", "JOHNSON JOHNSON": "J&J",
    "PFIZER": "화이자", "ELI LILLY": "일라이릴리", "LILLY ELI": "일라이릴리", "MERCK": "머크",
    "ABBVIE": "애브비", "AMGEN": "암젠", "GILEAD": "길리어드", "BRISTOL MYERS": "BMS", "MODERNA": "모더나",
    "REGENERON": "리제네론", "VERTEX": "버텍스", "THERMO FISHER": "써모피셔", "DANAHER": "다나허",
    "ABBOTT": "애보트", "MEDTRONIC": "메드트로닉", "INTUITIVE SURGICAL": "인튜이티브", "STRYKER": "스트라이커",
    "BOSTON SCIENTIFIC": "보스턴SC", "CVS": "CVS", "CIGNA": "시그나", "HUMANA": "휴매나",
    "ELEVANCE": "엘리번스", "HCA": "HCA", "DAVITA": "다비타", "ZOETIS": "조에티스",
    "CRISPR": "크리스퍼", "ASTRAZENECA": "아스트라",
    # 산업·에너지·소재
    "EXXON MOBIL": "엑슨모빌", "CHEVRON": "셰브론", "OCCIDENTAL": "옥시덴탈", "CONOCOPHILLIPS": "코노코",
    "SCHLUMBERGER": "슐룸베르거",  "EOG": "EOG", "DEVON": "데번에너지",
    "BOEING": "보잉", "LOCKHEED": "록히드마틴", "RTX": "RTX", "RAYTHEON": "RTX", "NORTHROP": "노스롭",
    "GENERAL DYNAMICS": "GD", "GENERAL ELECTRIC": "GE", "GE AEROSPACE": "GE",
    "HONEYWELL": "허니웰", "CATERPILLAR": "캐터필러", "DEERE": "존디어", "3M": "3M", "UNION PACIFIC": "유니언퍼시픽",
    "CSX": "CSX", "NORFOLK": "노퍽서던", "CANADIAN NATL": "CN철도", "CANADIAN NATIONAL": "CN철도",
    "CANADIAN PACIFIC": "CP철도", "FEDEX": "페덱스", "UNITED PARCEL": "UPS", "UPS": "UPS",
    "DELTA AIR": "델타항공", "UNITED AIRLINES": "유나이티드항공", "SOUTHWEST": "사우스웨스트",
    "AMERICAN AIRLINES": "아메리칸항공", "SPIRIT AIRLINES": "스피릿항공", "JETBLUE": "제트블루", "ALASKA AIR": "알래스카항공",
    "WASTE MANAGEMENT": "WM", "REPUBLIC SERVICES": "리퍼블릭", "ECOLAB": "에코랩", "SHERWIN": "셔윈",
    "LINDE": "린데", "AIR PRODUCTS": "에어프로덕츠", "FREEPORT": "프리포트", "NEWMONT": "뉴몬트",
    "NUCOR": "뉴코어", "DOW": "다우케미칼", "DUPONT": "듀폰", "CRH": "CRH", "VULCAN": "벌컨", "MARTIN MARIETTA": "마틴마리에타",
    "LENNAR": "레나", "DR HORTON": "DR호튼", "NVR": "NVR", "PULTE": "풀티", "HEICO": "헤이코",
    "LOUISIANA PACIFIC": "LP", "TRANSDIGM": "트랜스다임", "PARKER HANNIFIN": "파커",
    "EMERSON": "에머슨", "ILLINOIS TOOL": "ITW", "CINTAS": "신타스", "FASTENAL": "패스널",
    # 통신·유틸리티·부동산
    "AT&T": "AT&T", "VERIZON": "버라이즌", "T MOBILE": "T모바일", "TELEPHONE & DATA": "TDS", "TELEPHONE DATA": "TDS",
    "NEXTERA": "넥스트에라", "DUKE ENERGY": "듀크에너지", "SOUTHERN CO": "서던컴퍼니", "DOMINION": "도미니언",
    "CONSTELLATION ENERGY": "컨스텔E", "VISTRA": "비스트라", "VISTA ENERGY": "비스타", "VISTA OIL": "비스타", "AMERICAN TOWER": "아메리칸타워",
    "PROLOGIS": "프로로지스", "EQUINIX": "에퀴닉스", "CROWN CASTLE": "크라운캐슬", "REALTY INCOME": "리얼티인컴",
    "SIMON PROPERTY": "사이먼", "PUBLIC STORAGE": "퍼블릭ST", "WELLTOWER": "웰타워",
    # 중국·기타 해외
    "ALIBABA": "알리바바", "PINDUODUO": "핀둬둬", "PDD": "핀둬둬", "JD COM": "징둥", "BAIDU": "바이두",
    "TENCENT": "텐센트", "NIO": "니오", "XPENG": "샤오펑", "LI AUTO": "리오토", "BILIBILI": "빌리빌리",
    "MERCADOLIBRE": "메르카도", "SPOTIFY": "스포티파이",
    "SHELL": "로열더치셸", "BP": "BP", "MITSUBISHI": "미쓰비시", "MITSUI": "미쓰이",
    "ITOCHU": "이토추", "SUMITOMO": "스미토모", "MARUBENI": "마루베니", "UNILEVER": "유니레버",
    "NOVARTIS": "노바티스", "ROCHE": "로슈", "LVMH": "LVMH",
    # ── 추가: S&P500·나스닥100 나머지 + 13F 단골 ──
    # 기술
    "AMPHENOL": "암페놀", "ANSYS": "앤시스", "AKAMAI": "아카마이",
    "APPLOVIN": "앱러빈",  "AUTOMATIC DATA": "ADP", "BROADRIDGE": "브로드리지",
    "CDW": "CDW", "CHECK POINT": "체크포인트", "COGNIZANT": "코그니전트", 
    "CORNING": "코닝", "COSTAR": "코스타", "CTS": "CTS", "DEXCOM": "덱스콤", "DOCUSIGN": "도큐사인",
    "DROPBOX": "드롭박스", "DYNATRACE": "다이나", "ELASTIC": "일래스틱", "ENPHASE": "엔페이즈",
    "EPAM": "EPAM", "F5": "F5", "FAIR ISAAC": "FICO", "FIRST SOLAR": "퍼스트솔라", "GARMIN": "가민",
    "GARTNER": "가트너", "GEN DIGITAL": "젠디지털", "GITLAB": "깃랩", "GLOBALFOUNDRIES": "GF",
    "GLOBANT": "글로반트", "GODADDY": "고대디", "HUBSPOT": "허브스팟", "JABIL": "제이빌", "JACK HENRY": "잭헨리",
    "JUNIPER": "주니퍼", "KEYSIGHT": "키사이트", "LEIDOS": "레이도스", "MARVELL": "마벨", "MICROCHIP": "마이크로칩",
    "MONOLITHIC POWER": "MPS", "MOTOROLA": "모토로라", "NETAPP": "넷앱", "ON SEMICONDUCTOR": "온세미",
    "PAYCHEX": "페이첵스", "PAYCOM": "페이컴", "PTC": "PTC", "QORVO": "코보", "RINGCENTRAL": "링센트럴",
    "SAMSARA": "삼사라", "SEAGATE": "시게이트", "SKYWORKS": "스카이웍스", "SMARTSHEET": "스마트시트",
    "SQUARESPACE": "스퀘어SP", "TERADYNE": "테라다인", "TRIMBLE": "트림블", "TYLER": "타일러",
    "UIPATH": "유아이패스", "VEEVA": "비바", "VERISIGN": "베리사인", "WESTERN DIGITAL": "웨스턴디지털",
    "ZEBRA": "지브라", "ZILLOW": "질로우", "ASTERA": "아스테라랩스", "CREDO": "크레도테크", "IONQ": "아이온큐",
    "RIGETTI": "리게티", "D WAVE": "디웨이브", "SOUNDHOUND": "사운드하운드", "C3 AI": "C3AI", "BIGBEAR": "빅베어",
    "ROCKET LAB": "로켓랩", "ASTS": "AST", "AST SPACEMOBILE": "AST", "JOBY": "조비", "ARCHER": "아처",
    "TEMPUS": "템퍼스AI", "HIMS": "힘스앤허스", "OKLO": "오클로", "NUSCALE": "뉴스케일", "CAMECO": "카메코",
    "QUANTUM COMPUTING": "퀀텀컴퓨팅", "CIRCLE INTERNET": "서클인터넷",
    "INTER & CO": "인터앤코", "WEBTOON": "웹툰엔터", "SYMBOTIC": "심보틱", "KLARNA": "클라르나", "VTEX": "VTEX",
    "TELEPHONE AND DATA": "TDS", "COMPAGNIE FINANCIERE RICHEMONT": "리치몬트", "KASPI": "카스피", "FACTSET": "팩트셋",
    "AMERICAS CAR": "카마트", "ACACIA RESH": "아카시아리서치", "NU HLDGS": "누홀딩스", "CHIME FINL": "차임", "MICROSTRATEGY": "MSTR",
    "STRATEGY INC": "MSTR", "MARATHON DIGITAL": "마라홀딩스", "MARA": "마라홀딩스", "RIOT": "라이엇플랫폼",
    "CLEANSPARK": "클린스파크", "CORE SCIENTIFIC": "코어SCI", "IREN": "아이렌", "CIPHER MINING": "사이퍼마이닝",
    "NEBIUS": "네비우스", "COREWEAVE": "코어위브", "SANDISK": "샌디스크", "SEALSQ": "실스큐",
    # 금융 추가
    "AFLAC": "아플락", "ALLSTATE": "올스테이트", "AMERIPRISE": "아메리프", "ARCH CAPITAL": "아치캐피털",
    "ARES": "아레스", "ARTHUR J GALLAGHER": "갤러거", "BANK NEW YORK": "BNY멜론", "BANK OF NEW YORK": "BNY멜론",
    "BROWN & BROWN": "브라운", "CBOE": "CBOE", "CINCINNATI FINL": "신시내티", "CITIZENS FINL": "시티즌스",
    "COINBASE": "코인베이스", "DISCOVER": "디스커버", "EQUIFAX": "에퀴팩스", "EVEREST": "에베레스트",
    "FIFTH THIRD": "피프스서드", "FRANKLIN RES": "프랭클린", "GLOBAL PAYMENTS": "글로벌페이",
    "HARTFORD": "하트포드", "HUNTINGTON": "헌팅턴", "INTERACTIVE BROKERS": "IBKR", "INVESCO": "인베스코",
    "KEYCORP": "키코프", "LPL": "LPL", "M&T BANK": "M&T", "MARKETAXESS": "마켓액세스",
    "NASDAQ": "나스닥", "NORTHERN TRUST": "노던트러스트", "PRINCIPAL": "프린시펄", "RAYMOND JAMES": "레이먼드",
    "REGIONS": "리전스", "STATE STREET": "스테이트ST", "SYNCHRONY": "싱크로니", "T ROWE": "T로우",
    "TRAVELERS": "트래블러스", "W R BERKLEY": "WR버클리", "WILLIS": "윌리스타워스", "ROBINHOOD": "로빈후드",
    "CARLYLE": "칼라일", "TPG": "TPG", "STONEX": "스톤엑스", "UPSTART": "업스타트",
    "AFFIRM": "어펌", "TOAST": "토스트", "MARQETA": "마케타", "LEMONADE": "레모네이드", "ROOT": "루트보험",
    # 소비 추가
    "ABERCROMBIE": "아베크롬비", "AMER SPORTS": "아머스포츠", "APTIV": "앱티브", "BATH & BODY": "배스앤바디",
    "BEST BUY": "베스트바이", "BORGWARNER": "보그워너", "BROWN FORMAN": "브라운포먼", "BUNGE": "벙기",
    "BURLINGTON": "벌링턴", "CAESARS": "시저스", "CAMPBELL": "캠벨", "CARMAX": "카맥스", "CARNIVAL": "카니발",
    "CHURCH & DWIGHT": "처치DW", "CLOROX": "클로락스", "CONAGRA": "코나그라", "COPART": "코파트",
    "DARDEN": "다든레스토랑", "DECKERS": "데커스", "DRAFTKINGS": "드래프트킹스", "EBAY": "이베이",
    "ETSY": "엣시", "EXPEDIA": "익스피디아", "GENERAL MILLS": "제너럴밀스", "GENUINE PARTS": "제뉴인파츠",
    "HASBRO": "해즈브로", "HERSHEY": "허쉬", "HORMEL": "호멜", "J M SMUCKER": "스머커", "KELLANOVA": "켈라노바",
    "KEURIG": "큐리그", "LAMB WESTON": "램웨스턴", "LKQ": "LKQ", "MATTEL": "마텔", "MCCORMICK": "맥코믹",
    "MGM": "MGM", "MOHAWK": "모호크", "MOLSON": "몰슨", "MONSTER": "몬스터", "NORWEGIAN": "노르웨지안",
    "PELOTON": "펠로톤", "PHILIP MORRIS": "필립모리스", "POOL": "풀코퍼레이션", "RALPH LAUREN": "랄프로렌",
    "ROYAL CARIBBEAN": "로얄캐리비안", "SKECHERS": "스케쳐스", "SYSCO": "시스코푸드", "TAPESTRY": "태피스트리",
    "TRACTOR SUPPLY": "트랙터SP", "TYSON": "타이슨", "ULTA": "울타", "V F CORP": "VF", "WAYFAIR": "웨이페어",
    "WENDYS": "웬디스", "WHIRLPOOL": "월풀", "WILLIAMS SONOMA": "윌리엄스SN", "WYNN": "윈리조트", "YUM": "얌브랜즈",
    "CAVA": "카바", "SWEETGREEN": "스위트그린", "CELSIUS": "셀시어스", "ON HOLDING": "온러닝", "BIRKENSTOCK": "버켄스탁",
    "CROCS": "크록스", "DUTCH BROS": "더치브로스", "SHAKE SHACK": "쉐이크쉑", "WINGSTOP": "윙스탑",
    "GAP": "갭(GAP)", "FOOT LOCKER": "풋락커", "DICKS": "딕스스포팅", "FIVE BELOW": "파이브빌로우", "OLLIES": "올리스",
    "CHEWY": "츄이", "PETCO": "펫코", "WARBY": "와비파커", "FIGS": "피그스", "REVOLVE": "리볼브",
    "NEWS CORP": "뉴스코프", "NEW YORK TIMES": "NYT", "FOX CORP": "폭스", "PARAMOUNT": "파라마운트",
    "AMC ENTERTAINMENT": "AMC", "CINEMARK": "시네마크", "MADISON SQUARE": "MSG", "ENDEAVOR": "엔데버", "TKO": "TKO",
    "SPHERE": "스피어엔터", "TRADE DESK": "TTD", "MATCH": "매치그룹", "BUMBLE": "범블",
    # 헬스케어 추가
    "AGILENT": "애질런트", "ALIGN": "얼라인", "BAXTER": "박스터", "BECTON": "BD", "BIOGEN": "바이오젠",
    "BIO RAD": "바이오라드", "BIO TECHNE": "바이오테크네", "CARDINAL": "카디널", "CENCORA": "센코라",
    "CHARLES RIVER": "찰스리버", "COOPER": "쿠퍼컴퍼니스", "CORPAY": "코페이", "DENTSPLY": "덴츠플라이", "EDWARDS": "에드워즈",
    "GE HEALTHCARE": "GE헬스케어", "HOLOGIC": "홀로직", "IDEXX": "아이덱스", "ILLUMINA": "일루미나",
    "INCYTE": "인사이트", "INSULET": "인슐렛", "IQVIA": "아이큐비아", "LABCORP": "랩코프", "MCKESSON": "맥케슨",
    "METTLER": "메틀러", "MOLINA": "몰리나", "QUEST": "퀘스트진단",  "REVVITY": "레비티",
    "SOLVENTUM": "솔벤텀", "STERIS": "스테리스", "TELEFLEX": "텔레플렉스", "UNIVERSAL HEALTH": "UHS",
    "VIATRIS": "비아트리스", "WATERS": "워터스", "WEST PHARM": "웨스트파마", "ZIMMER": "짐머",
    "ALNYLAM": "앨나일람", "ARGENX": "아젠엑스", "BIONTECH": "바이오엔텍", "EXACT SCIENCES": "이그잭트",
    "NATERA": "나테라", "NEUROCRINE": "뉴로크린", "SAREPTA": "사렙타", "UNITED THERAPEUTICS": "UTHR",
    "VIKING": "바이킹", "SUMMIT THERAPEUTICS": "서밋", "ROIVANT": "로이반트", "INSMED": "인스메드",
    "GUARDANT": "가던트", "TWIST": "트위스트", "10X GENOMICS": "10X", "PACIFIC BIOSCIENCES": "팩바이오",
    "BEAM": "빔테라퓨틱스", "INTELLIA": "인텔리아", "EDITAS": "에디타스", "RECURSION": "리커전", "SCHRODINGER": "슈뢰딩거",
    "TELADOC": "텔라닥", "OSCAR": "오스카헬스", "CLOVER": "클로버헬스", "HIMS & HERS": "힘스앤허스",
    # 산업·에너지·소재 추가
    "A O SMITH": "AO스미스", "ALBEMARLE": "앨버말", "ALLEGION": "알레지온", "AMCOR": "암코",
    "AMETEK": "아메텍", "APA": "APA", "ARCHER DANIELS": "ADM", "AVERY": "에이버리", "AXON": "액손",
    "BAKER HUGHES": "베이커휴즈", "BALL": "볼코퍼레이션", "CARRIER": "캐리어", "CF INDUSTRIES": "CF", "CHENIERE": "셰니에르",
    "CHART": "차트", "COTERRA": "코테라", "CUMMINS": "커민스", "CELANESE": "셀라니즈", "CORTEVA": "코르테바",
    "DIAMONDBACK": "다이아몬드백", "DOVER": "도버", "EASTMAN": "이스트먼", "EXPEDITORS": "익스페디터스",
    "FORTIVE": "포티브", "GENERAC": "제너락", "GRAINGER": "그레인저", "HALLIBURTON": "할리버튼",
    "HESS": "헤스", "HOWMET": "하우멧", "HUBBELL": "허벨", "HUNTINGTON INGALLS": "헌팅턴잉걸스",
    "IDEX": "IDEX", "INGERSOLL": "잉거솔", "INTL PAPER": "IP", "INTERNATIONAL PAPER": "IP",
    "J B HUNT": "JB헌트", "JOHNSON CONTROLS": "존슨컨트롤스", "KINDER MORGAN": "킨더모건", "L3HARRIS": "L3해리스",
    "LYONDELLBASELL": "라이온델", "MARATHON PETE": "마라톤", "MARATHON PETROLEUM": "마라톤", "MASCO": "마스코",
    "MOSAIC": "모자이크", "NORDSON": "노드슨", "OLD DOMINION": "올드도미니언", "ONEOK": "원오크", "OTIS": "오티스",
    "OWENS CORNING": "오웬스코닝", "PACCAR": "팩카", "PACKAGING CORP": "PCA", "PENTAIR": "펜테어",
    "PHILLIPS 66": "필립스66", "PPG": "PPG", "QUANTA": "콴타", "ROCKWELL": "록웰", "ROLLINS": "롤린스",
    "ROPER": "로퍼", "SMURFIT": "스머핏", "SNAP ON": "스냅온", "STANLEY BLACK": "스탠리", "STEEL DYNAMICS": "스틸DX",
    "TARGA": "타르가", "TEXTRON": "텍스트론", "TRANE": "트레인", "UNITED RENTALS": "URI",
    "VALERO": "발레로", "VERALTO": "베랄토", "W W GRAINGER": "그레인저", "WESTINGHOUSE AIR": "왑텍", "WABTEC": "왑텍",
    "WILLIAMS COS": "윌리엄스", "XYLEM": "자일럼", "GE VERNOVA": "GE버노바", "GEV": "GE버노바",
    "EATON": "이튼", "KRATOS": "크라토스", "AEROVIRONMENT": "AV",
    "PALANTIR": "팔란티어", "BWX": "BWX", "CURTISS": "커티스", "HEXCEL": "헥셀", "SPIRIT AERO": "스피릿",
    "ALCOA": "알코아", "CLEVELAND CLIFFS": "클리프스", "US STEEL": "US스틸", "UNITED STATES STEEL": "US스틸",
    "SOUTHERN COPPER": "서던코퍼", "AGNICO": "아그니코", "WHEATON": "휘튼",
    "FRANCO NEVADA": "프랑코네바다", "ROYAL GOLD": "로열골드", "KINROSS": "킨로스", "SSR MINING": "SSR",
    "MP MATERIALS": "MP", "LITHIUM AMERICAS": "리튬AM", "PIEDMONT": "피드몬트",
    "SUNRUN": "선런", "PLUG POWER": "플러그파워", "BLOOM ENERGY": "블룸에너지", "FLUENCE": "플루언스",
    "TALEN": "탤런에너지", "NRG": "NRG", "AES": "AES", "CENTERPOINT": "센터포인트", "PG&E": "PG&E", "PACIFIC GAS": "PG&E",
    "EDISON INTL": "에디슨", "XCEL": "엑셀", "ENTERGY": "엔터지", "EVERSOURCE": "에버소스", "EXELON": "엑셀론",
    "PUBLIC SERVICE": "PSEG", "SEMPRA": "셈프라", "AMERICAN ELECTRIC": "AEP", "AMERICAN WATER": "아메리칸워터",
    "ATMOS": "아트모스", "CONSOLIDATED EDISON": "콘에디슨", "DTE": "DTE", "FIRSTENERGY": "퍼스트에너지",
    "PPL": "PPL", "WEC": "WEC", "ALLIANT": "얼라이언트", "AMEREN": "아메렌", "CMS": "CMS", "EVERGY": "에버지",
    "NISOURCE": "나이소스", "PINNACLE WEST": "피너클", "PORTLAND GENERAL": "포틀랜드",
    # 부동산 추가
    "ALEXANDRIA": "알렉산드리아", "AVALONBAY": "아발론베이", "BOSTON PROPERTIES": "BXP", "BXP": "BXP",
    "CAMDEN": "캠든", "DIGITAL REALTY": "디지털리얼티", "EQUITY RESIDENTIAL": "에쿼티RE",
    "ESSEX": "에식스", "EXTRA SPACE": "엑스트라", "FEDERAL REALTY": "페더럴리얼티", "HEALTHPEAK": "헬스피크",
    "HOST HOTELS": "호스트호텔", "INVITATION HOMES": "인비테이션", "IRON MOUNTAIN": "아이언마운틴",
    "KIMCO": "킴코", "MID AMERICA APT": "MAA", "REGENCY": "리젠시", "SBA COMMUNICATIONS": "SBA",
    "UDR": "UDR", "VENTAS": "벤타스", "VICI": "VICI", "WEYERHAEUSER": "웨이어하우저", "CBRE": "CBRE",
    "SUN COMMUNITIES": "선커뮤니티", "EQUITY LIFESTYLE": "ELS", "AMERICOLD": "아메리콜드", "OPENDOOR": "오픈도어",
    "REXFORD": "렉스포드", "STAG": "STAG", "W P CAREY": "WP케리", "GAMING & LEISURE": "GLPI",
    # 해외 추가
    "BANCO SANTANDER": "산탄데르", "BBVA": "BBVA", "HSBC": "HSBC", "BARCLAYS": "바클레이즈", "UBS": "UBS",
    "DEUTSCHE BANK": "도이체방크", "ING": "ING", "MITSUBISHI UFJ": "MUFG", "SUMITOMO MITSUI": "SMFG",
    "MIZUHO": "미즈호", "NOMURA": "노무라", "HONDA": "혼다", "NISSAN": "닛산", "TOYOTA": "도요타", "CANON": "캐논",
    "NINTENDO": "닌텐도", "TAKEDA": "다케다", "ORIX": "오릭스", "SONY": "소니", "HITACHI": "히타치",
    "SAMSUNG": "삼성", "SK HYNIX": "SK하이닉스", "KB FINL": "KB금융", "SHINHAN": "신한", "WOORI": "우리",
    "POSCO": "포스코", "LG DISPLAY": "LGD", "COUPANG": "쿠팡", "GRAVITY": "그래비티", "WEBZEN": "웹젠",
    "INFOSYS": "인포시스", "WIPRO": "위프로", "HDFC": "HDFC", "ICICI": "ICICI", "RELIANCE": "릴라이언스",
    "VALE": "발레", "PETROBRAS": "페트로브라스", "ITAU": "이타우", "AMBEV": "암베브", "NUBANK": "누뱅크",
    "STONECO": "스톤코", "PAGSEGURO": "파그세구로", "XP INC": "XP", "COPA": "코파항공", "GRUPO TELEVISA": "텔레비사",
    "AMERICA MOVIL": "아메리카모빌", "FOMENTO": "펨사", "FEMSA": "펨사", "CEMEX": "시멕스", "WALMEX": "월멕스",
    "TSMC": "TSMC", "UNITED MICRO": "UMC", "ASE": "ASE", "CHUNGHWA": "중화텔레콤", "HIMAX": "하이맥스",
    "NETEASE": "넷이즈", "TRIP COM": "트립닷컴", "YUM CHINA": "얌차이나", "ZTO": "ZTO", "FUTU": "푸투",
    "IQIYI": "아이치이", "WEIBO": "웨이보", "KANZHUN": "칸준", "BOSS ZHIPIN": "칸준", "TAL EDUCATION": "TAL",
    "NEW ORIENTAL": "신동방", "VIPSHOP": "VIP샵", "ZAI LAB": "자이랩", "BEIGENE": "베이진", "LEGEND BIOTECH": "레전드",
    "MINISO": "미니소", "ATOUR": "아투어", "H WORLD": "화주그룹", "YUM BRANDS": "얌브랜즈", "SEA": "씨리미티드",
    "SHOPIFY": "쇼피파이", "CANADIAN NATURAL": "CNQ", "SUNCOR": "선코어", "ENBRIDGE": "엔브리지",
    "TC ENERGY": "TC에너지", "FEDEX FREIGHT": "페덱스프레이트", "FEDEX FGHT": "페덱스프레이트", "CHENIERE ENERGY PARTNERS": "셰니에르파트너스", "BROOKFIELD RENEWABLE CORP": "브룩필드재생(BEPC)", "BROOKFIELD": "브룩필드", "BROOKFIELD ASSET": "브룩필드자산운용", "BROOKFIELD BUSINESS": "브룩필드비즈니스", "BROOKFIELD RENEWABLE": "브룩필드재생에너지", "BROOKFIELD INFRASTRUCTURE": "브룩필드인프라", "BROOKFIELD WEALTH": "브룩필드웰스", "THOMSON REUTERS": "톰슨로이터", "WASTE CONNECTIONS": "웨이스트CN",
    "CGI": "CGI", "OPEN TEXT": "오픈텍스트", "BCE": "BCE", "TELUS": "텔러스", "ROGERS": "로저스",
    "ROYAL BANK": "RBC", "TORONTO DOMINION": "TD", "BANK NOVA SCOTIA": "스코샤", "BANK MONTREAL": "BMO",
    "CANADIAN IMPERIAL": "CIBC", "MANULIFE": "매뉴라이프", "SUN LIFE": "선라이프", "FAIRFAX": "페어팩스",
    "RESTAURANT BRANDS": "RBI", "DOLLARAMA": "달라라마", "COUCHE TARD": "쿠쉬타르", "LULULEMON": "룰루레몬",
    "NUTRIEN": "뉴트리엔", "BARRICK": "배릭", "TECK": "텍리소스", "FIRST QUANTUM": "퍼스트퀀텀", "IVANHOE": "아이반호",
    "MAGNA": "마그나", "BOMBARDIER": "봄바디어", "CAE": "CAE", "AIR CANADA": "에어캐나다",
    "NOVO NORDISK": "노보노디스크", "SANOFI": "사노피", "GSK": "GSK", "GLAXO": "GSK", "BAYER": "바이엘",
    "SIEMENS": "지멘스", "SCHNEIDER": "슈나이더", "ABB": "ABB", "AIRBUS": "에어버스", "SAFRAN": "사프란",
    "RHEINMETALL": "라인메탈", "BAE": "BAE", "ROLLS ROYCE": "롤스로이스", "VOLKSWAGEN": "폭스바겐",
    "MERCEDES": "메르세데스", "BMW": "BMW", "STELLANTIS": "스텔란티스", "FERRARI": "페라리", "PORSCHE": "포르쉐",
    "ADIDAS": "아디다스", "PUMA": "푸마", "HERMES": "에르메스", "KERING": "케링", "RICHEMONT": "리치몬트",
    "SWATCH": "스와치", "DIAGEO": "디아지오", "HEINEKEN": "하이네켄", "AB INBEV": "AB인베브", "ANHEUSER": "AB인베브",
    "BRITISH AMERICAN": "BAT", "IMPERIAL BRANDS": "임페리얼", "RIO TINTO": "리오틴토", "BHP": "BHP",
    "GLENCORE": "글렌코어", "ANGLO AMERICAN": "앵글로", "TOTALENERGIES": "토탈에너지스", "ENI": "ENI",
    "EQUINOR": "에퀴노르", "REPSOL": "렙솔", "ORSTED": "오스테드", "VESTAS": "베스타스", "ENEL": "에넬",
    "IBERDROLA": "이베르드롤라", "NATIONAL GRID": "내셔널그리드", "VODAFONE": "보다폰", "DEUTSCHE TELEKOM": "도이체텔레콤",
    "TELEFONICA": "텔레포니카", "ORANGE": "오랑주", "ERICSSON": "에릭슨", "NOKIA": "노키아",
    "ASML": "ASML", "INFINEON": "인피니언", "STMICRO": "ST마이크로", "NXP": "NXP", "ARM": "ARM",
    "SAP": "SAP", "ACCENTURE": "액센츄어", "CAPGEMINI": "캡제미니", "DASSAULT": "다쏘", "AMADEUS": "아마데우스",
    "ADYEN": "아디옌", "WISE": "와이즈", "ALLIANZ": "알리안츠", "AXA": "AXA", "ZURICH": "취리히", "MUNICH RE": "뮌헨리",
    "SWISS RE": "스위스리", "PRUDENTIAL PLC": "푸르덴셜", "LEGAL & GENERAL": "L&G", "AVIVA": "아비바",
    "LLOYDS": "로이즈", "NATWEST": "냇웨스트", "STANDARD CHARTERED": "SC제일", "BNP": "BNP파리바",
    "SOCIETE GENERALE": "소시에테", "CREDIT AGRICOLE": "크레디A", "INTESA": "인테사", "UNICREDIT": "유니크레딧",
    "NESTLE": "네슬레", "DANONE": "다논", "LOREAL": "로레알", "RECKITT": "레킷",
    "AIRBNB": "에어비앤비", "BOOKING": "부킹", "RYANAIR": "라이언에어", "LUFTHANSA": "루프트한자",
    "INTERNATIONAL CONSOLIDATED": "IAG", "IAG": "IAG", "ACCOR": "아코르", "IHG": "IHG",
    "COMPASS GROUP": "컴패스그룹", "COMPASS": "컴퍼스", "SODEXO": "소덱소", "RELX": "RELX", "WOLTERS": "볼터스", "EXPERIAN": "익스피리언",
    "LONDON STOCK": "LSE", "DEUTSCHE BOERSE": "도이체뵈르제", "EURONEXT": "유로넥스트",
    "TENCENT MUSIC": "텐센트뮤직", "KUAISHOU": "콰이쇼우", "MEITUAN": "메이투안", "XIAOMI": "샤오미",
    "BYD": "BYD", "GEELY": "지리", "CATL": "CATL", "PING AN": "핑안", "ICBC": "공상은행", "CHINA CONSTRUCTION": "건설은행",
    "MOUTAI": "마오타이", "KWEICHOW": "마오타이", "CHINA MOBILE": "차이나모바일", "PETROCHINA": "페트로차이나",
    "SINOPEC": "시노펙", "CNOOC": "CNOOC", "LENOVO": "레노버", "SMIC": "SMIC", "HUA HONG": "화홍",
    "SAUDI ARAMCO": "아람코", "ARAMCO": "아람코", "TEMASEK": "테마섹", "DBS": "DBS", "OCBC": "OCBC", "UOB": "UOB",
    "SINGAPORE TELECOM": "싱텔", "SINGTEL": "싱텔", "GRAB": "그랩", "SEA LTD": "씨리미티드", "GARENA": "가레나",
    "COMMONWEALTH BANK": "CBA", "WESTPAC": "웨스트팩", "ANZ": "ANZ", "MACQUARIE": "맥쿼리",
    "CSL": "CSL", "WOOLWORTHS": "울워스", "FORTESCUE": "포테스큐", "WOODSIDE": "우드사이드", "ATLASSIAN": "아틀라시안",
    "WISETECH": "와이즈테크", "XERO": "제로", "REA GROUP": "REA그룹", "COCHLEAR": "코클리어", "RESMED": "레즈메드",
    "TELSTRA": "텔스트라", "QANTAS": "콴타스", "AFTERPAY": "애프터페이", "BLOCK": "블록",
    # ETF
    "SPDR S&P 500": "S&P500", "ISHARES CORE S&P 500": "S&P500", "VANGUARD S&P 500": "S&P500",
    "INVESCO QQQ": "QQQ", "ISHARES TRUST CORE S&P 500": "S&P500", "ISHARES CORE S&P": "S&P500",
    "ISHARES TRUST": "아이셰어즈", "SPDR S&P 500 ETF": "S&P500", "VANGUARD INDEX": "뱅가드",
    "AMERICAN AIRLINES": "아메리칸항공", "SPIRIT AIRLINES": "스피릿항공", "JETBLUE": "제트블루", "ALASKA AIR": "알래스카항공", "SPDR GOLD": "금(GLD)", "ISHARES RUSSELL 2000": "IWM",
    "ISHARES MSCI": "MSCI", "VANGUARD TOTAL": "VTI", "ARK INNOVATION": "ARKK",
    "ISHARES 20": "TLT", "ISHARES BITCOIN": "비트코인", "GRAYSCALE BITCOIN": "비트코인",

    # ETF 운용사 — 공시에는 "…TR", "…FDS" 같은 신탁 이름으로 올라온다
    "SELECT SECTOR SPDR": "SPDR섹터", "SPDR SERIES": "SPDR", "SPDR SER": "SPDR",
    "SPDR INDEX SHS": "SPDR", "SPDR PORTFOLIO": "SPDR",
    "VANGUARD WORLD": "뱅가드", "VANGUARD SCOTTSDALE": "뱅가드",
    "VANGUARD BD INDEX": "뱅가드채권", "VANGUARD BOND INDEX": "뱅가드채권",
    "VANGUARD ADMIRAL": "뱅가드", "VANGUARD STAR": "뱅가드", "VANGUARD TAX": "뱅가드",
    "VANGUARD SPECIALIZED": "뱅가드", "VANGUARD INTL": "뱅가드",
    "ISHARES INC": "아이셰어즈", "ISHARES SILVER": "은(SLV)", "ISHARES GOLD": "금(IAU)",
    "INVESCO EXCH TRADED": "인베스코", "INVESCO EXCHANGE TRADED": "인베스코",
    "FIRST TR EXCHANGE TRADED": "퍼스트TR", "FIRST TRUST EXCHANGE": "퍼스트TR",
    "DIREXION SHARES": "디렉시온", "DIREXION": "디렉시온",
    "PROSHARES": "프로셰어즈", "GLOBAL X": "글로벌X", "WISDOMTREE": "위즈덤트리",
    "VANECK": "반에크", "SCHWAB STRATEGIC": "슈왑ETF", "SCHWAB US": "슈왑ETF",
    "JPMORGAN EXCHANGE TRADED": "JP모건", "GOLDMAN SACHS ETF": "골드만ETF",
    "FIDELITY COVINGTON": "피델리티", "FIDELITY MERRIMACK": "피델리티",
    "DIMENSIONAL ETF": "DFA", "DIMENSIONAL FD": "DFA",
    "AMERICAN CENTURY ETF": "센추리",
    "JANUS DETROIT STREET": "야누스", "JANUS HENDERSON": "야누스",
    "PACER FDS": "페이서", "AMPLIFY ETF": "앰플리파이", "ROUNDHILL": "라운드힐",
    "YIELDMAX": "일드맥스", "DEFIANCE ETFS": "디파이언스", "TIDAL": "타이달",
    "GRAYSCALE": "그레이스케일", "BITWISE": "비트와이즈", "VALKYRIE": "발키리",
    "FRANKLIN TEMPLETON ETF": "프랭클린", "NEUBERGER BERMAN ETF": "뉴버거",
    "KRANESHARES": "크레인셰어즈", "MATTHEWS INTL FDS": "매튜스",
    "XTRACKERS": "X트래커스", "DBX ETF": "X트래커스",

    # 영문으로 남던 중견 기업 — 한글로 읽기 쉽게
    "ENERGIZER": "에너자이저", "CHEESECAKE FACTORY": "치즈케이크",
    "TEXAS ROADHOUSE": "텍사스로드", "BOSTON BEER": "보스턴비어",
    "ELF BEAUTY": "엘프뷰티", "TEMPUR SEALY": "템퍼실리", "SLEEP NUMBER": "슬립넘버",
    "NEWELL BRANDS": "뉴웰브랜즈", "FLOWERS FOODS": "플라워푸드",
    "HENRY SCHEIN": "헨리샤인", "CENTENE": "센틴", "ENCOMPASS HEALTH": "엔컴패스",
    "GLOBUS MEDICAL": "글로버스", "LEGGETT": "레깃플랫", "MASIMO": "마시모",
    "GRACO": "그라코", "POST HOLDINGS": "포스트", "COTY": "코티", "KENVUE": "켄뷰",
    "PENUMBRA": "페넘브라", "TOPBUILD": "탑빌드", "NORDSON": "노드슨",
    "BUILDERS FIRSTSOURCE": "빌더스", "FLOOR & DECOR": "플로어앤데코",
    "INSTALLED BLDG": "IBP", "ADVANCED DRAINAGE": "ADS",
    "WATTS WATER": "와츠워터", "LINCOLN ELECTRIC": "링컨일렉트릭",
    "INSPIRE MEDICAL": "인스파이어", "WEST PHARMACEUTICAL": "웨스트팜",
    "LABORATORY AMERICAN": "랩콥", "LABCORP": "랩콥", "LABORATORY CORP": "랩콥", "LABORATORY": "랩콥",
    "BIOMARIN": "바이오마린", "JAZZ PHARMACEUTICALS": "재즈파마",
    "SPECTRUM BRANDS": "스펙트럼", "REYNOLDS CONSUMER": "레이놀즈",
    "PURPLE INNOVATION": "퍼플", "SPIRIT AEROSYSTEMS": "스피릿에어로",

    # 미국 지방은행 — 큰 기관 13F 에 잔뜩 들어 있어 영문으로 남기 쉽다
    "EAST WEST BANCORP": "이스트웨스트", "EAST WEST BANCORP DEL": "이스트웨스트",
    "ZIONS": "자이온스", "COMERICA": "코메리카", "WEBSTER FINANCIAL": "웹스터",
    "CULLEN FROST": "컬렌프로스트", "PINNACLE FINANCIAL": "피너클",
    "WESTERN ALLIANCE": "웨스턴은행", "FIRST HORIZON": "FHN", "SYNOVUS": "시노버스",
    "VALLEY NATIONAL": "밸리은행", "OLD NATIONAL": "올드내셔널",
    "GLACIER BANCORP": "글레이셔", "UMB FINANCIAL": "UMB",
    "COMMERCE BANCSHARES": "커머스은행", "BOK FINANCIAL": "BOK",
    "WINTRUST": "윈트러스트", "CATHAY GENERAL": "캐세이은행",
    "PROSPERITY BANCSHARES": "프로스페리티", "BANKUNITED": "BKU",
    "SOUTH STATE": "SSB", "UNITED BANKSHARES": "UBSI", "FULTON FINANCIAL": "풀턴",
    "HANCOCK WHITNEY": "핸콕휘트니", "ASSOCIATED BANC": "ASB",
    "FIRST INTERSTATE": "퍼스트인터", "INDEPENDENT BK": "인디펜던트",
    "COLUMBIA BKG": "컬럼비아", "EAGLE BANCORP": "이글", "AXOS FINANCIAL": "액소스",
    "CUSTOMERS BANCORP": "커스터머스", "SEACOAST BKG": "시코스트",

    # 아시아·유럽 기업
    "ZEEKR": "지커", "LUFAX": "루팍스", "SOFTBANK": "소프트뱅크", "NIDEC": "니덱",
    "KEYENCE": "키엔스", "FAST RETAILING": "유니클로", "SHISEIDO": "시세이도",
    "TOTALENERGIES": "토탈에너지", "TOTAL SA": "토탈에너지",
    "FLOWSERVE": "플로우서브", "BEYOND MEAT": "비욘드미트", "OATLY": "오트리",

    # ---- 실제 13F 점검(--names-bad)에서 영문으로 남은 것들 ----
    # 줄임말 때문에 안 맞던 것
    "BANK OF AMERICAN": "BoA", "UNION PACIFIC": "유니언퍼시픽",
    "AMAZONCOM": "아마존", "AMAZON COM": "아마존", "JD COM": "JD닷컴", "JDCOM": "JD닷컴",
    "PETROLEO BRASILEIRO": "페트로브라스", "FIRST CITIZENS": "퍼스트시티즌",
    "NEW YORK COMMUNITY": "뉴욕커뮤니티", "STATE STREET SPDR": "S&P500",
    "VANGUARD INTERNATIONAL": "뱅가드", "SPROUTS FARMERS": "스프라우츠",
    "EAGLE MATERIALS": "이글자재", "FRANCO NEVADA": "프랑코네바다",
    "GOODYEAR": "굿이어", "BAUSCH PLUS LOMB": "바슈롬", "COCA COLA FEMSA": "KOF",
    "D R HORTON": "DR호튼", "DR HORTON": "DR호튼",

    # 한국인이 아는 기업
    "SIRIUSXM": "시리우스XM", "MACYS": "메이시스", "GOPRO": "고프로",
    "HERBALIFE": "허벌라이프", "WOLFSPEED": "울프스피드", "TERAWULF": "테라울프",
    "WEBULL": "위불", "FLEX": "플렉스", "FLUOR": "플루어", "CELESTICA": "셀레스티카",
    "GALAPAGOS": "갈라파고스", "EXELIXIS": "엑셀리시스", "LIVANOVA": "리바노바",
    "RAMBUS": "램버스", "WOODWARD": "우드워드", "VERACYTE": "베라사이트",
    "ITRON": "아이트론", "IDACORP": "아이다코프", "ECHOSTAR": "에코스타",
    "BRUKER": "브루커", "BLACKLINE": "블랙라인", "ALKERMES": "알케르메스",
    "AERCAP": "에어캡", "ALIGHT": "얼라이트", "KATAPULT": "카타펄트",
    "MONRO": "먼로", "MASTEC": "마스텍", "MEDLINE": "메드라인",
    "CONSOL ENERGY": "콘솔에너지", "CLEVELAND CLIFFS": "클리블랜드",
    "TAKE TWO": "테이크투", "TENET HEALTHCARE": "테넷헬스",
    "TEVA PHARMACEUTICAL": "테바", "STMICROELECTRONICS": "ST마이크로",
    "GENEDX": "지네DX", "ABSCI": "앱사이", "ATRENEW": "아트리뉴", "ARGAN": "아르간",
    "BULLISH": "불리시", "CENTURI": "센투리", "EVERPURE": "에버퓨어",
    "SHARONAI": "샤론AI", "TALIS BIOMEDICAL": "탈리스", "DANIMER": "다니머",
    "NEUBASE": "뉴베이스", "APOGEE THERAPEUTICS": "아포지", "PERSONALIS": "퍼스널리스",
    "NUVATION": "누베이션", "VERACYTE INC": "베라사이트", "WEALTHFRONT": "웰스프론트",
    "HOWARD HUGHES": "하워드휴즈", "US FOODS": "US푸드", "BBB FOODS": "BBB푸드",
    "BILL": "BILL", "DNOW": "DNOW", "MPLX": "MPLX", "EROCK": "이록",
    "HUT 8": "HUT8", "NET POWER": "넷파워", "GDS": "GDS",
    "SEADRILL": "시드릴", "SANDRIDGE": "샌드리지", "HERC": "허크",
    "EQUIPMENTSHARE": "이큅먼트쉐어", "FERGUSON": "퍼거슨", "FERVO ENERGY": "퍼보",
    "KYNDRYL": "킨드릴", "JEFFERIES": "제프리스", "WESCO": "웨스코",
    "WEATHERFORD": "웨더포드", "KODIAK GAS": "코디악", "SOTERA HEALTH": "소테라",
    "SOMNIGROUP": "솜니그룹", "PURECYCLE": "퓨어사이클", "LIBERTY GLOBAL": "리버티글로벌",
    "LIBERTY LIVE": "리버티라이브", "LITHIUM ARGENTINA": "리튬아르헨",
    "GRAPHIC PACKAGING": "그래픽패키징", "GREEN BRICK": "그린브릭",
    "GRUPO AEROMEXICO": "아에로멕시코", "GULFPORT ENERGY": "걸프포트",
    "H2O AMERICA": "H2O", "YPF": "YPF", "ICAHN ENTERPRISES": "IEP",
    "BOOZ ALLEN HAMILTON": "부즈앨런", "AXALTA": "악살타",
    "COMFORT SYSTEMS": "컴포트", "CARPENTER TECHNOLOGY": "카펜터",
    "BRIGHTHOUSE": "브라이트하우", "HERTZ": "허츠", "LUMENTUM": "루멘텀",
    "PERFORMANCE FOOD": "퍼포먼스푸드", "STERLING INFRASTRUCTURE": "스털링",
    "TTM TECHNOLOGIES": "TTM", "APPLIED DIGITAL": "APLD",
    "CEREBRAS": "세레브라스", "SPACE EXPLORATION": "스페이스X",
    # 기업 13F 에 나오는 종목 (2026-11 추가)
    "PLANET LABORATORIES": "플래닛랩스", "X ENERGY": "X-에너지", "BETA TECHNOLOGIES": "베타",
    "MOBILEYE": "모빌아이", "WERIDE": "위라이드", "ETHOS TECHNOLOGIES": "에토스", "SANMINA": "산미나",
    "NUTANIX": "뉴타닉스", "COHERENT": "코히런트", "FRESHWORKS": "프레시웍스", "FIGMA": "피그마",
    "PAYPAY": "페이페이", "ALLEGIANT": "얼리전트", "NANOBIOTIX": "나노바이오틱스", "XANADU": "자나두",
    "AST SPACEMOBILE": "AST스페이스모바일", "REVOLUTION MEDICINES": "레볼루션메디슨",
    "CIPHER": "사이퍼", "CHIME": "차임", "CHAMPION HOMES": "챔피언홈즈",
    "CAVCO": "캐브코", "CARIS LIFE": "캐리스", "CORCEPT": "코셉트",
    "COYA": "코야", "CVR ENERGY": "CVR에너지", "CVR PARTNERS": "CVR파트너",
    "DAKTRONICS": "닥트로닉스", "DIGITALBRIDGE": "디지털브릿지",
    "ENERGY TRANSFER": "에너지트랜스", "FLYEXCLUSIVE": "플라이X",
    "FORGENT": "포전트", "GAIN THERAPEUTICS": "게인", "GENERATE BIOMEDICINES": "제너레이트",
    "HYPERLIQUID": "하이퍼리퀴드", "NEWAMSTERDAM": "뉴암스테르담",
    "PROTAGONIST": "프로타고니스", "REVOLUTION MEDICINES": "레볼루션",
    "RHYTHM PHARMACEUTICALS": "리듬", "SEAPORT": "시포트",
    "STRATA CRITICAL": "스트라타", "ADMA BIOLOGICS": "ADMA",
    "ARS PHARMACEUTICALS": "ARS", "AURORA INNOVATION": "오로라",
    "BITDEER": "비트디어", "BITMINE": "비트마인", "ARK 21SHARES": "ARKB",
    "HYPERSCALE": "하이퍼스케일",
}
KO_KEYS = sorted(KO, key=len, reverse=True)

_calls = 0


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def get(url, is_json=True, tries=3):
    global _calls
    last = ""
    for i in range(tries):
        try:
            _calls += 1
            req = urllib.request.Request(url, headers={
                "User-Agent": UA, "Accept-Encoding": "gzip",
                "Accept": "application/json" if is_json else "*/*"})
            with urllib.request.urlopen(req, timeout=30) as r:
                raw = r.read()
                if r.headers.get("Content-Encoding") == "gzip":
                    raw = gzip.decompress(raw)
            time.sleep(SLEEP)
            txt = raw.decode("utf-8", "ignore")
            return (json.loads(txt) if is_json else txt), ""
        except urllib.error.HTTPError as e:
            last = "HTTP %d" % e.code
            if e.code == 404:
                return None, last
            time.sleep(1.5 + i)
        except Exception as e:                # noqa: BLE001
            last = type(e).__name__
            time.sleep(1.5 + i)
    return None, last


def clean_name(raw):
    """SEC 발행사 이름을 카드에 쓸 만하게 다듬는다."""
    # 마침표·하이픈은 공백으로 (AMAZON.COM -> AMAZON COM, EXCHANGE-TRADED -> EXCHANGE TRADED)
    s = raw.upper().replace(".", " ").replace(",", " ").replace("-", " ").replace("/", " ")
    s = re.sub(r"\s+", " ", s).strip()
    # 줄임말을 먼저 푼다 (AIRLS -> AIRLINES) 그래야 한글 목록과 맞는다
    s = " ".join(ABBR.get(w, w) for w in s.split())
    # 긴 키부터, 단어 경계로만 맞춘다 (ARM 이 ARMSTRONG 에 붙지 않게)
    for k in KO_KEYS:
        if s == k or s.startswith(k + " "):
            return KO[k]
    # 회사 형태·주식 종류 꼬리표 제거
    s = re.sub(r"\b(INC|CORP|CORPORATION|CO|COMPANY|LTD|LIMITED|PLC|HOLDINGS?|GROUP|"
               r"TRUST|LP|LLC|SA|NV|AG|ADR|ADS|COM|DEL|CL [ABC]|CLASS [ABC]|"
               r"SHS|SHARES|ORD|ORDINARY|DEP RECPT|SPONSORED|COMMON|STOCK|"
               r"THE|OF|&)\b", " ", s)
    # NEW 는 꼬리표지만 NEW YORK 처럼 앞머리면 살려야 한다
    w = s.split()
    s = " ".join([t for i, t in enumerate(w) if t != "NEW" or i == 0])
    s = re.sub(r"\s+", " ", s).strip()
    # 첫 글자만 대문자
    return " ".join(w if len(w) <= 3 else w.capitalize() for w in s.split())[:22] or raw[:22]


_tickers = None      # [(정규화된 이름, 티커)]

# 13F 에 흔한 줄임말 — 티커 목록의 정식 이름과 맞추려고 푼다
ABBR = {
    "MGMT": "MANAGEMENT", "FINL": "FINANCIAL", "MFG": "MANUFACTURING", "SVCS": "SERVICES",
    "SVC": "SERVICE", "SYS": "SYSTEMS", "INTL": "INTERNATIONAL", "TECH": "TECHNOLOGY",
    "TECHS": "TECHNOLOGIES", "PHARMA": "PHARMACEUTICALS", "HLTH": "HEALTH", "HLTHCARE": "HEALTHCARE",
    "ENTMT": "ENTERTAINMENT", "PWR": "POWER", "RES": "RESOURCES", "PPTYS": "PROPERTIES",
    "PPTY": "PROPERTY", "INDS": "INDUSTRIES", "IND": "INDUSTRIES", "AMER": "AMERICAN",
    "NATL": "NATIONAL", "GENL": "GENERAL", "ELEC": "ELECTRIC", "MTRS": "MOTORS", "MTR": "MOTOR",
    "PETE": "PETROLEUM", "PETROL": "PETROLEUM", "RLTY": "REALTY", "INVT": "INVESTMENT",
    "INVS": "INVESTORS", "CAP": "CAPITAL", "COMMUNICATIONS": "COMMUNICATIONS", "COMM": "COMMUNICATIONS",
    "ENERGY": "ENERGY", "ENRGY": "ENERGY", "PRODS": "PRODUCTS", "PROD": "PRODUCTS",
    "LABS": "LABORATORIES", "BANCORP": "BANCORP", "BK": "BANK", "TR": "TRUST", "SEMICONDUCTOR": "SEMICONDUCTOR",
    "MEDIA": "MEDIA", "ASSOC": "ASSOCIATES", "GRP": "GROUP", "HLDG": "HOLDING",
    "AIRLS": "AIRLINES", "AIRL": "AIRLINES", "RR": "RAILROAD", "RY": "RAILWAY", "STL": "STEEL",
    "CHEM": "CHEMICAL", "CHEMS": "CHEMICALS", "MED": "MEDICAL", "DEV": "DEVELOPMENT", "EQUIP": "EQUIPMENT",
    "SOLTNS": "SOLUTIONS", "SOLUTNS": "SOLUTIONS", "BRDCSTG": "BROADCASTING", "PLATFRMS": "PLATFORMS",
    # 점검에서 영문으로 남은 것들 (Applied Matls, Texas Instrs, Hertz Global Hldgs …)
    "MATLS": "MATERIALS", "MATL": "MATERIAL", "INSTRS": "INSTRUMENTS", "INSTR": "INSTRUMENT",
    "HLDGS": "HOLDINGS", "PAC": "PACIFIC", "STR": "STREET", "CTZNS": "CITIZENS",
    "CMNTY": "COMMUNITY", "FMRS": "FARMERS", "MKT": "MARKET", "MKTS": "MARKETS",
    "NEV": "NEVADA", "RUBR": "RUBBER", "PMTS": "PAYMENTS", "PMT": "PAYMENT",
    "WHSL": "WHOLESALE", "GRDN": "GARDEN", "SPRT": "SPORTS", "CDA": "CANADA",
}

def norm_name(raw):
    t = re.sub(r"[^A-Z0-9& ]", " ", str(raw).upper())
    t = " ".join(ABBR.get(w, w) for w in t.split())
    t = re.sub(r"\b(INC|CORP|CORPORATION|CO|COMPANY|LTD|LIMITED|PLC|HOLDINGS?|HLDGS?|GROUP|"
               r"TRUST|LP|LLC|SA|NV|AG|ADR|ADS|COM|NEW|DEL|CL [ABC]|CLASS [ABC]|SER [ABC]|"
               r"SHS|SHARES|ORD|ORDINARY|SPONSORED|COMMON|STOCK|THE|OF|&|AND)\b", " ", t)
    return re.sub(r"\s+", " ", t).strip()

def ticker_snapshot(cache):
    """새 체크아웃의 수정 시각은 파일을 받은 시각이다. 실행마다 SEC를 한 번 확인한다."""
    try:
        with open(cache, encoding="utf-8") as f:
            old = json.load(f)
        if not isinstance(old, dict):
            old = {}
    except (OSError, ValueError):
        old = {}
    fresh, _ = get("https://www.sec.gov/files/company_tickers.json")
    if (isinstance(fresh, dict) and fresh and len(fresh) * 10 >= len(old) * 9
            and all(isinstance(row, dict) and all(isinstance(row.get(k), str) and row[k].strip()
                    for k in ("title", "ticker")) for row in fresh.values())):
        return fresh
    if not old:
        raise ValueError("SEC 티커 원본과 보관 자료 모두 사용 불가")
    log("::warning::SEC 티커 조회 실패 또는 불완전 응답 — 보관 목록 사용")
    return old


def load_tickers():
    """13F 한 번의 실행에서는 모든 발행사에 같은 티커 표를 사용한다."""
    global _tickers
    if _tickers is not None:
        return _tickers
    j = ticker_snapshot("data/sec_tickers.json")
    _tickers = []
    for v in (j or {}).values():
        try:
            _tickers.append((norm_name(v["title"]), v["ticker"].replace("-", ".")))
        except Exception:                     # noqa: BLE001
            continue
    return _tickers

def find_ticker(raw):
    """13F 발행사 이름으로 티커를 찾는다. 앞부분이 같은 것 중 가장 긴 일치."""
    n = norm_name(raw)
    if len(n) < 4:
        return None
    best, best_len = None, 0
    nw = n.split()
    for name, tk in load_tickers():
        if not name:
            continue
        if name == n:
            return tk
        # 한쪽이 다른 쪽의 앞부분이고, 겹치는 길이가 충분할 때
        if n.startswith(name + " ") or name.startswith(n + " ") or name.startswith(n):
            k = min(len(name), len(n))
            if k >= 6 and k > best_len:
                best, best_len = tk, k
    if best:
        return best
    # 그래도 없으면 앞 두 단어가 정확히 같은 것 (두 단어면 대개 회사가 특정된다)
    if len(nw) >= 2 and len(nw[0]) + len(nw[1]) >= 8:
        head = nw[0] + " " + nw[1]
        cands = [tk for name, tk in load_tickers() if name == head or name.startswith(head + " ")]
        if len(cands) == 1:
            return cands[0]
    return None


# ---- 카드 도넛에 넣을 로고 (logo/us/{티커}.png) ----
# ETF·펀드는 운용사 로고가 붙으면 오해를 사므로 로고를 넣지 않는다
FUND_RE = re.compile(r"\b(ETF|ETC|EXCHANGE[ -]TRADED|FDS?|FUND|FUNDS|ISHARES|SPDR|VANECK|INDEX|SER TR|TR II|GLOBAL X)\b", re.I)
# 이름 규칙으로 못 찾는 유명 종목 (정규화된 이름의 앞부분 -> 티커)
LOGO_FIX = {
    "AON": "AON", "API": "APG", "ARM": "ARM", "BANK AMER": "BAC", "BANK AMERICAN": "BAC",
    "BARRICK": "B", "BAUSCH PLUS LOMB": "BLCO", "CHART INDUSTRIES": "GTLS",
    "CME": "CME", "CRH": "CRH", "CSX": "CSX", "CDW": "CDW", "D R HORTON": "DHI",
    "DHT": "DHT", "ELECTRONIC ARTS": "EA", "EXXON MOBIL": "XOM",
    "FIRST CITIZENS BANCSHARES": "FCNCA", "FOX": "FOXA", "GALAPAGOS": "GLPG",
    "GDS": "GDS", "GE AEROSPACE": "GE", "JD COM": "JD", "KLA": "KLAC",
    "MACYS": "M", "NORFOLK SOUTHN": "NSC", "NORFOLK SOUTHERN": "NSC", "NU": "NU",
    "NVR": "NVR", "ON": "ONON", "OREILLY AUTOMOTIVE": "ORLY", "PDD": "PDD",
    "PETROLEO BRASILEIRO": "PBR", "SEA": "SE", "SIRIUSXM": "SIRI", "SLM": "SLM",
    "ODP": "ODP", "TJX COS": "TJX", "TJX": "TJX", "TKO": "TKO", "UBS": "UBS",
    "WEBSTER FINANCIAL": "WBS",
    # 2026-11 점검: 포트폴리오 상위 10 안인데 로고가 빠졌던 이름들
    "KKR": "KKR", "WENDYS": "WEN", "TELEPHONE DATA SYSTEMS": "TDS", "JANUS HENDERSON": "JHG",
    "WILLIAMS COS": "WMB", "TESLA": "TSLA", "AMERICAS CAR MART": "CRMT", "ACACIA RESH": "ACTG",
    "KASPI KZ": "KSPI", "NESTLE": "NSRGY", "COMPAGNIE FINANCIERE RICHEMONT": "CFRUY", "ORLA MINING": "ORLA",
    "ATS": "ATS", "EVAXION BIOTECH": "EVAX", "HEINEKEN": "HKHHY",
    # 2026-12 점검: 공시 이름 순서·약어가 달라 못 찾던 것
    "DISNEY WALT": "DIS", "FACTSET RESH": "FDS", "FACTSET RESEARCH": "FDS", "PVH": "PVH",
    "HELMERICH & PAYNE": "HP", "HELMERICH AND PAYNE": "HP", "CCC INTELLIGENT SOLUTIONS": "CCCS",
}
_LOGO_KEYS = sorted(LOGO_FIX, key=len, reverse=True)

def logo_ticker(raw):
    """보유 종목의 로고 파일 이름(티커). 로고 파일이 없으면 None."""
    if FUND_RE.search(str(raw)):
        return None
    n = re.sub(r" US$", "", norm_name(raw))      # 'Tesla Inc - US' 처럼 끝에 거래소가 붙는 공시
    t = None
    for k in _LOGO_KEYS:
        if n == k or n.startswith(k + " "):
            t = LOGO_FIX[k]; break
    if not t:
        t = next((tk for name, tk in load_tickers() if name == n), None) or find_ticker(raw)
    if not t:
        return None
    t = t.replace(".", "-").upper()
    return t if os.path.exists(os.path.join("logo", "us", t + ".png")) else None


def add_logos(funds):
    """모든 펀드 보유 종목에 logo 필드를 채운다 (공시가 그대로여도)."""
    for f in funds.values():
        for h in f.get("holdings", []):
            tk = (h.get("ticker") or "").replace(".", "-").upper()
            if h.get("cls") and tk and os.path.exists(os.path.join("logo", "us", tk + ".png")):
                h["logo"] = tk                       # ETF — 티커 로고 (SOXX·SPY·VOO …)
            elif h.get("cls"):
                iss = ETF_ISSUER_LOGO.get((h.get("raw") or "").upper().split(" ")[0])
                h["logo"] = iss if iss and os.path.exists(os.path.join("logo", "us", iss + ".png")) else None   # 운용사 로고
            else:
                h["logo"] = logo_ticker(h.get("raw", ""))


ETF_ISSUER_LOGO = {"ISHARES": "SOXX", "VANGUARD": "VOO", "STATE": "SPY", "SPDR": "SPY", "INVESCO": "IVZ", "JPMORGAN": "JPM"}   # 운용사 브랜드 로고 파일 (SOXX=아이셰어즈 · VOO=뱅가드 · SPY=SPDR)


def local(tag):
    return tag.split("}")[-1].lower()


def parse_infotable(xml_text):
    """13F 정보표 XML -> [(이름, cusip, 금액, 주식수)] (옵션 제외)"""
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return None
    if local(root.tag) != "informationtable":
        # 안에 informationTable 이 들어있는 경우
        found = None
        for el in root.iter():
            if local(el.tag) == "informationtable":
                found = el
                break
        if found is None:
            return None
        root = found
    rows = []
    for it in root:
        if local(it.tag) != "infotable":
            continue
        d = {}
        for el in it.iter():
            d[local(el.tag)] = (el.text or "").strip()
        if d.get("putcall"):
            continue                          # 옵션은 뺀다
        try:
            value = float(d.get("value") or 0)
            shares = float(d.get("sshprnamt") or 0)
        except ValueError:
            continue
        if value <= 0:
            continue
        rows.append((d.get("nameofissuer", ""), d.get("cusip", "")[:6], value, shares,
                     d.get("titleofclass", ""), d.get("cusip", "")))
    return rows


# 운용사 이름만으로는 어떤 ETF 인지 모른다 (한국은행: 아이셰어즈 두 개가 구분되지 않았다).
# 이런 이름이면 종목 종류(titleOfClass) 를 붙이고, CUSIP 전체로 따로 센다.
ETF_BRANDS = {"아이셰어즈", "뱅가드", "SPDR", "SPDR섹터", "인베스코"}


_ETF_TK = None


def etf_ticker(cusip):
    """ETF CUSIP → 티커. OpenFIGI(무료, 키 없이 분당 25번)로 찾고 data/cusip_ticker.json 에 쌓아 둔다.
    미국 상장(US) 한 개로 정해질 때만 — 못 찾으면 None (이름으로 둔다)"""
    global _ETF_TK
    if not cusip or len(cusip) != 9:
        return None
    fp = os.path.join("data", "cusip_ticker.json")
    if _ETF_TK is None:
        try:
            with open(fp, encoding="utf-8") as f:
                _ETF_TK = json.load(f)
        except Exception:                          # noqa: BLE001
            _ETF_TK = {}
    if cusip in _ETF_TK:
        return _ETF_TK[cusip] or None
    tk = None
    try:
        import urllib.request
        req = urllib.request.Request("https://api.openfigi.com/v3/mapping", method="POST",
                                     data=json.dumps([{"idType": "ID_CUSIP", "idValue": cusip, "exchCode": "US"}]).encode(),
                                     headers={"Content-Type": "application/json"})
        res = json.loads(urllib.request.urlopen(req, timeout=20).read().decode())
        data = (res[0] or {}).get("data") or []
        tks = sorted({d.get("ticker") for d in data if d.get("ticker")})
        if len(tks) == 1 and re.fullmatch(r"[A-Z]{2,5}", tks[0]):
            tk = tks[0]
        time.sleep(2.6)
    except Exception as e:                         # noqa: BLE001
        print("   OpenFIGI 못 받음", cusip, e)
        return None                                # 다음에 다시 (쌓지 않는다)
    _ETF_TK[cusip] = tk or ""
    try:
        with open(fp, "w", encoding="utf-8") as f:
            json.dump(_ETF_TK, f, ensure_ascii=False, indent=0, sort_keys=True)
    except Exception:                              # noqa: BLE001
        pass
    return tk


def etf_name(brand, cls):
    s = (cls or "").upper().replace("&AMP;", "&")
    s = re.sub(r"\b(ISHARES|VANGUARD|SPDR|INVESCO)\b", " ", s)          # 종류 칸에 운용사 이름이 또 들어 있으면 뗀다
    s = re.sub(r"\b(ETF|ETFS|SHS|SHARES|TR|TRUST|FD|FDS|FUND|CORE|INDEX|COM|NEW)\b", " ", s)
    s = re.sub(r"S&P\s*500", "S&P500", s)
    s = re.sub(r"S&P TTL STK( MKT)?|TOTAL STOCK( MKT| MARKET)?|TOTAL STK MKT", "토탈마켓", s)
    s = re.sub(r"\s+", " ", s).strip()
    known = ETF_KNOWN.get((brand, s))
    if known:
        return known
    for pat, nm in ETF_WORDS:                                            # 종류 낱말로 무엇에 투자하는 ETF 인지
        if re.search(pat, s):
            return nm
    # 무엇인지 알 수 없는 약어(CMN·SHS 등)는 잘린 영문 대신 '운용사 ETF'
    return brand + " ETF"


ETF_WORDS = [
    (r"BITCOIN", "비트코인 ETF"), (r"ETHER", "이더리움 ETF"), (r"GOLD", "금 ETF"), (r"SILVER", "은 ETF"),
    (r"SEMICDTR|SEMICONDUCTOR", "반도체 ETF"), (r"INF TECH|TECHN", "기술주 ETF"),
    (r"RUS\s*1000\s*GR", "러셀1000 성장 ETF"), (r"RUS\s*1000\s*VAL", "러셀1000 가치 ETF"),
    (r"RUS MID|MRNGSTR MID|MID CAP", "미국 중형주 ETF"),
    (r"MRNGSTR GR|S&P US GWT|GROWTH", "미국 성장주 ETF"), (r"MRNGSTR VAL|S&P US VLU|VALUE", "미국 가치주 ETF"),
    (r"MRNGSTR TTL|TTL STK", "미국 전체 ETF"), (r"EQL WGT|EQUAL", "S&P500 동일비중 ETF"), (r"P500|S&P500", "S&P500 ETF"),
    (r"INT-TERM CORP|IBOXX INV|INV GRDE|CORP", "미국 회사채 ETF"), (r"20 YR|20\+", "미국 장기국채 ETF"),
    (r"TREAS", "미국 국채 ETF"), (r"\bMBS\b", "MBS ETF"),
    (r"BRAZIL", "브라질 ETF(EWZ)"), (r"STH KOR|KOREA", "한국 ETF(EWY)"), (r"FTSE DEV|DEV MKT|EAFE|INTL", "선진국 ETF"),
    (r"EMKT|EMR MKT|EMERGING", "신흥국 ETF"), (r"MSCI TOTAL|ACWI", "전세계 ETF"),
]


# 자주 나오는 ETF 는 '무엇(티커)' 로 짧게
ETF_KNOWN = {
    ("뱅가드", "S&P500"): "S&P500(VOO)", ("아이셰어즈", "S&P500"): "S&P500(IVV)",
    ("SPDR", "S&P500"): "S&P500(SPY)", ("아이셰어즈", "MSCI INTL"): "선진국(IDEV)",
    ("아이셰어즈", "토탈마켓"): "미국전체(ITOT)", ("뱅가드", "토탈마켓"): "미국전체(VTI)",
    ("아이셰어즈", "MSCI EMERGING MKT"): "신흥국(IEMG)", ("아이셰어즈", "MSCI EAFE"): "선진국(IEFA)",
    ("아이셰어즈", "RUSSELL 2000"): "러셀2000(IWM)", ("뱅가드", "FTSE DEV MKT"): "선진국(VEA)",
    ("뱅가드", "FTSE EMR MKT"): "신흥국(VWO)",
    ("아이셰어즈", "S&P MCP"): "미국중형주(IJH)", ("아이셰어즈", "S&P SCP"): "미국소형주(IJR)",
}


def latest_13f(cik):
    """가장 최근 13F-HR 의 (접수번호, 보고기간, 접수일) 을 찾는다."""
    j, why = get("https://data.sec.gov/submissions/CIK%010d.json" % cik)
    if not j:
        return None, None, why
    name = j.get("name", "")
    rec = j.get("filings", {}).get("recent", {})
    forms = rec.get("form", [])
    for i, f in enumerate(forms):
        if f == "13F-HR":
            return {
                "acc": rec["accessionNumber"][i].replace("-", ""),
                "period": rec["reportDate"][i],
                "filed": rec["filingDate"][i],
            }, name, None
    return None, name, "13F-HR 없음"


def fetch_holdings(cik, acc):
    """접수번호로 정보표를 찾아 파싱한다."""
    base = "https://www.sec.gov/Archives/edgar/data/%d/%s/" % (cik, acc)
    idx, why = get(base + "index.json")
    if not idx:
        return None, "목록 " + why
    files = [f["name"] for f in idx.get("directory", {}).get("item", [])
             if f["name"].lower().endswith(".xml")]
    # 정보표는 보통 'infotable' 이름이지만 회사마다 달라 전부 열어본다
    files.sort(key=lambda n: (0 if "info" in n.lower() else 1, n))
    for fn in files:
        txt, _ = get(base + fn, is_json=False)
        if not txt:
            continue
        rows = parse_infotable(txt)
        if rows:
            return rows, None
    return None, "정보표를 못 찾음"


def final_name(raw):
    """카드에 실제로 찍히는 이름. 한글이 아니고 길면 티커로 바꾼다."""
    name = clean_name(raw)
    if not re.search(r"[가-힣]", name) and len(name) > 9:
        t = find_ticker(raw)
        if t and len(t) <= 6:
            return t
    return name


def build(rows):
    """종목별로 합쳐 비중을 낸다."""
    by = {}
    for row in rows:
        name, cusip6, value, shares = row[:4]
        cls, cusip9 = (row[4], row[5]) if len(row) > 5 else ("", "")
        brand = final_name(name) in ETF_BRANDS
        etf = brand or bool(FUND_RE.search(name))       # 'SPDR S&P 500 ETF TRUST'처럼 이름 칸에 ETF 이름을 다 적은 공시도
        key = (cusip9 or name + cls) if etf else (cusip6 or name)
        b = by.setdefault(key, {"raw": name, "value": 0.0, "shares": 0.0,
                                "cls": cls if brand else "", "cusip": cusip9 if etf else "", "etf": etf})
        b["value"] += value
        b["shares"] += shares
        if len(name) > len(b["raw"]):
            b["raw"] = name
    items = sorted(by.values(), key=lambda b: -b["value"])
    # 금액을 천 달러 단위로 적은 공시(예: T. 로우 프라이스)가 있다 — 큰 종목의 '주당 금액'이 2달러도 안 되면 천 배
    px = sorted(b["value"] / b["shares"] for b in items[:15] if b["shares"] > 0)
    if px and px[len(px) // 2] < 2:
        for b in by.values():
            b["value"] *= 1000
    total = sum(b["value"] for b in by.values()) or 1.0
    out = []
    for b in items[:TOP_N]:
        name = final_name(b["raw"])
        ticker = name if name != clean_name(b["raw"]) else None
        if b.get("etf"):
            t = etf_ticker(b.get("cusip"))           # ETF 는 티커로 (SOXX·IVV·SPY …) — CUSIP 로 찾은 것만
            if t:
                name, ticker = t, t
            elif b.get("cls"):
                name, ticker = etf_name(name, b["cls"]), None
        out.append({
            "name": name,
            "raw": b["raw"],
            "cls": b.get("cls") or ("ETF" if b.get("etf") else None),
            "ticker": ticker,
            "weight": round(b["value"] / total * 100, 2),
            "value": round(b["value"]),
        })
    return out, len(by), total


def verify():
    log("CIK 확인 — SEC 등록명이 기대와 다르면 번호가 틀린 것")
    log("-" * 66)
    for key, title, expect, cik0 in FUNDS:
      for cik in (cik0 if isinstance(cik0, tuple) else (cik0,)):
        j, why = get("https://data.sec.gov/submissions/CIK%010d.json" % cik)
        name = (j or {}).get("name", "") if j else ("실패: " + why)
        ok = expect.split()[0].lower() in name.lower()
        log("%-12s %-8d %s  %s" % (key, cik, "OK " if ok else "?? ", name))


def find(q):
    url = ("https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&company=%s"
           "&type=13F-HR&output=atom" % urllib.parse.quote(q))
    txt, why = get(url, is_json=False)
    if not txt:
        return log("검색 실패: " + why)
    # 회사명은 <conformed-name>, 번호는 <cik> 에 들어 있다
    names = re.findall(r"<conformed-name>(.*?)</conformed-name>", txt, re.S)
    ciks = re.findall(r"<cik>(\d+)</cik>", txt, re.S)
    if not ciks:
        # 회사가 하나뿐이면 다른 형식이라 CIK 만 뽑는다
        ciks = list(dict.fromkeys(re.findall(r"CIK=(\d+)", txt)))
        names = [""] * len(ciks)
    if not ciks:
        return log("결과 없음. 영문 이름으로 찾아보세요 (예: harvard)")
    for cik, name in list(zip(ciks, names))[:15]:
        log("  %-10s %s" % (int(cik), name.strip()))


def names(only_bad=False):
    """저장된 data/13f.json 의 모든 종목을 '공시 원문 → 지금 → 바뀜' 으로 찍는다."""
    try:
        with open(OUT, encoding="utf-8") as f:
            funds = json.load(f).get("funds", {})
    except Exception as e:                                  # noqa: BLE001
        return log("%s 를 못 읽었습니다 (%s). 먼저 수집을 돌려주세요." % (OUT, e))

    seen = {}
    for key, fd in funds.items():
        for h in fd.get("holdings", []):
            raw = h.get("raw") or h.get("name")
            rec = seen.setdefault(raw, {"old": h.get("name", ""), "funds": set()})
            rec["funds"].add(key)

    def kind(n):
        """ko 한글 · abbr 일부러 쓴 티커·약칭 · eng 손봐야 할 영문"""
        if re.search(r"[가-힣]", n):
            return "ko"
        if len(n) <= 4 or (len(n) <= 6 and not re.search(r"[a-z]", n)):
            return "abbr"
        return "eng"

    rows = []
    for raw, rec in seen.items():
        new = final_name(raw)               # build() 과 같은 규칙 (티커 대체 포함)
        rows.append((raw, rec["old"], new, kind(new), len(rec["funds"])))

    n_ko = sum(1 for r in rows if r[3] == "ko")
    n_ab = sum(1 for r in rows if r[3] == "abbr")
    n_en = sum(1 for r in rows if r[3] == "eng")
    log("=" * 78)
    log("13F 종목명 점검  |  %d개 기관 · 종목 %d개" % (len(funds), len(rows)))
    log("  한글 %d개 (%.0f%%) · 티커·약칭 %d개 · 손볼 영문 %d개"
        % (n_ko, n_ko * 100.0 / (len(rows) or 1), n_ab, n_en))
    log("=" * 78)

    def pad(s, w):                       # 한글은 두 칸을 차지한다
        s = str(s)
        cut = ""
        used = 0
        for ch in s:
            cw = 2 if ord(ch) > 0x1100 and not ch.isascii() else 1
            if used + cw > w:
                break
            cut += ch
            used += cw
        return cut + " " * (w - used)

    order = {"eng": 0, "abbr": 1, "ko": 2}
    show = [r for r in rows if r[3] == "eng"] if only_bad else rows
    show.sort(key=lambda r: (order[r[3]], -r[4], r[2].lower()))
    log("  %s %s %s %s" % (pad("공시 원문", 34), pad("지금", 22), pad("바뀜", 16), "기관"))
    log("-" * 82)
    for raw, old, new, kd, nf in show:
        mark = "→ " if old != new else "  "
        log("%s%s %s %s %d" % (mark, pad(raw, 34), pad(old, 22), pad(new, 16), nf))
    log("-" * 82)
    log("바뀌는 이름 %d개 · 손볼 영문 %d개"
        % (sum(1 for r in rows if r[1] != r[2]), n_en))
    log("\n손볼 영문만:  python3 collect_13f.py --names-bad")
    log("반영하려면:    python3 collect_13f.py        (NAME_VER=%d 이므로 다시 만듭니다)" % NAME_VER)


def main():
    argv = sys.argv[1:]
    if "--verify" in argv:
        return verify()
    if "--names" in argv:
        return names(False)
    if "--names-bad" in argv:
        return names(True)
    if "--find" in argv:
        i = argv.index("--find")
        return find(argv[i + 1] if i + 1 < len(argv) else "")

    only = [a for a in argv if not a.startswith("--")]
    funds = [f for f in FUNDS if not only or f[0] in only]

    prev = {}
    try:
        with open(OUT, encoding="utf-8") as f:
            prev = json.load(f).get("funds", {})
    except Exception:                         # noqa: BLE001
        pass

    result, fails = dict(prev), []
    for key, title, expect, cik in funds:
        ciks = cik if isinstance(cik, tuple) else (cik,)
        metas = [latest_13f(c) for c in ciks]
        if not all(m[0] for m in metas):
            fails.append((key, next(m[2] for m in metas if not m[0]))); continue
        meta, sec_name = dict(metas[0][0]), metas[0][1]
        meta["acc"] = "+".join(m[0]["acc"] for m in metas)
        old = prev.get(key, {})
        if (old.get("acc") == meta["acc"]
                and old.get("namever") == NAME_VER
                and "--force" not in sys.argv):
            log("  %-12s 변화 없음 (%s 보유분)" % (key, meta["period"]))
            continue
        rows, why = [], None
        for c, m in zip(ciks, metas):
            r, why = fetch_holdings(c, m[0]["acc"])
            if not r:
                rows = None
                break
            rows += r
        if not rows:
            fails.append((key, why)); continue
        holdings, n_all, total = build(rows)
        result[key] = {
            "title": title, "entity": (sec_name or expect) + (" 외 %d곳" % (len(ciks) - 1) if len(ciks) > 1 else ""), "cik": ciks[0],
            "period": meta["period"], "filed": meta["filed"], "acc": meta["acc"],
            "count": n_all, "total_value": round(total), "namever": NAME_VER,
            "kind": "corp" if key in CORPS else "manager" if key in MANAGERS else "investor",
            "holdings": holdings,
        }
        log("  %-12s %s 보유분 · %d종목 · 1위 %s %.1f%%"
            % (key, meta["period"], n_all, holdings[0]["name"], holdings[0]["weight"]))

    add_logos(result)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({
            "updated": datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d"),
            "source": "SEC 13F-HR",
            "funds": result,
        }, f, ensure_ascii=False, separators=(",", ":"))
    log("\n저장 %d개 · 호출 %d회" % (len(result), _calls))
    for key, why in fails:
        log("  실패 %-12s %s" % (key, why))


if __name__ == "__main__":
    main()
