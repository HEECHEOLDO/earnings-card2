"""시험 (출력만): 비상장 후보 회사의 DART 회사코드·상장 여부·최근 감사보고서"""
import io, json, os, time, urllib.parse, urllib.request, zipfile, xml.etree.ElementTree as ET
K = os.environ["DART_API_KEY"]
z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen("https://opendart.fss.or.kr/api/corpCode.xml?crtfc_key=" + K, timeout=60).read()))
root = ET.fromstring(z.read(z.namelist()[0]))
rows = [(e.findtext("corp_code"), e.findtext("corp_name"), (e.findtext("stock_code") or "").strip()) for e in root.iter("list")]
N = ["SK매직","에스케이매직","디스이즈네버댓","팀블라인드","닥터나우","폭스바겐그룹코리아","할리스에프앤비","핫시즌","뤼이드","부릉","서브웨이인터내셔날","한화이글스","케이티스포츠","에이치디현대축구단","울산에이치디","케이티위즈","씨제이씨지브이","롯데컬처웍스","메가박스중앙","씨제이이엔엠스튜디오스","티빙","콘텐츠웨이브","왓챠","라이엇게임즈코리아","에이블리코퍼레이션","오늘의집","버킷플레이스","엘지유플러스","에스케이텔레콤","케이티","카카오페이","카카오뱅크","교보생명보험","미래에셋생명","토스인슈어런스","토스플레이스","토스페이먼츠","컬리페이","네이버파이낸셜","배민","우아한형제들","쿠팡이츠서비스","쿠팡페이","쿠팡풀필먼트서비스"]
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
