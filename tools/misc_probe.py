"""시험 (출력만): 비상장 후보 회사의 DART 회사코드·상장 여부·최근 감사보고서"""
import io, json, os, time, urllib.parse, urllib.request, zipfile, xml.etree.ElementTree as ET
K = os.environ["DART_API_KEY"]
z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen("https://opendart.fss.or.kr/api/corpCode.xml?crtfc_key=" + K, timeout=60).read()))
root = ET.fromstring(z.read(z.namelist()[0]))
rows = [(e.findtext("corp_code"), e.findtext("corp_name"), (e.findtext("stock_code") or "").strip()) for e in root.iter("list")]
N = ["파리크라상","한국인삼공사","크림","네이버웹툰","토스뱅크","토스증권","케이뱅크","신한카드","하나카드","케이비국민카드","우리카드","카버코리아","난다","하고하우스","디스이즈네버댓","아디다스코리아","케이투코리아","에스케이매직","잡코리아","팀블라인드","닥터나우","쏘스뮤직","플레디스엔터테인먼트","아우디폭스바겐코리아","한국토요타자동차","포르쉐코리아","테슬라코리아","할리스","알볼로에프앤씨","핫시즌","혜인식품","한국일오삼","뤼이드","퓨리오사에이아이","메쉬코리아","한국맥도날드","케이에프씨코리아","한국피자헛","코스트코코리아","홈플러스","현대카드","교보생명","쿠팡","컬리","투썸플레이스","컴포즈커피","무신사","야놀자","비바리퍼블리카","에이피알","신전푸드시스","서브웨이","케이지씨인삼공사","더블유컨셉코리아","엔에이치엔벅스","카카오페이지"]
for n in N:
    hit = [r for r in rows if r[1] == n] or [r for r in rows if r[1].replace("(주)", "").replace("주식회사", "").strip() == n]
    if not hit:
        part = [r for r in rows if n in r[1]][:4]
        print("## MISS", n, part, flush=True); continue
    for cc, nm, sc in hit[:2]:
        last = ""
        try:
            j = json.loads(urllib.request.urlopen("https://opendart.fss.or.kr/api/list.json?" + urllib.parse.urlencode({"crtfc_key": K, "corp_code": cc, "bgn_de": "20250101", "pblntf_ty": "F", "page_count": 3}), timeout=30).read())
            last = [(x["rcept_dt"], x["report_nm"]) for x in j.get("list", [])][:2]
        except Exception as e:
            last = "ERR %s" % e
        print("## HIT", n, cc, nm, "상장" if sc else "비상장", sc, last, flush=True)
        time.sleep(0.3)
