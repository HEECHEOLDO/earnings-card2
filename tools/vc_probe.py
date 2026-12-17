"""VC·액셀러레이터 공식 홈페이지 포트폴리오 화면에서 회사 이름이 읽히는지 (출력만) — 인포그래픽 'VC가 찍은 회사' 시안용"""
import re, sys, urllib.request, html
SITES = [
    ("프라이머", "https://www.primer.kr"),
    ("알토스벤처스", "https://altos.vc"),
    ("알토스벤처스", "https://altos.vc/portfolio"),
    ("카카오벤처스", "https://www.kakao.vc/portfolio"),
    ("카카오벤처스", "https://kakao.vc/portfolio"),
    ("스파크랩", "https://www.sparklabs.co.kr/portfolio"),
    ("본엔젤스", "https://www.bonangels.net/portfolio"),
    ("본엔젤스", "http://www.bonangels.net"),
    ("매쉬업벤처스", "https://www.mashupventures.co/portfolio"),
    ("퓨처플레이", "https://futureplay.co/portfolio"),
    ("SBVA", "https://www.sbva.com/portfolio"),
    ("한국투자파트너스", "https://www.koreainvestment.com/portfolio"),
    ("DSC인베스트먼트", "https://www.dscinvestment.com/portfolio"),
    ("스톤브릿지벤처스", "https://www.stonebridge.co.kr/portfolio"),
    ("베이스인베스트먼트", "https://www.baseinvest.co.kr/portfolio"),
]
for nm, url in SITES:
    try:
        rq = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        t = urllib.request.urlopen(rq, timeout=25).read().decode("utf-8", "ignore")
        txt = html.unescape(re.sub(r"<script.*?</script>|<style.*?</style>", " ", t, flags=re.S))
        alts = re.findall(r'alt="([^"]{2,40})"', t)
        words = re.sub(r"<[^>]+>", " ", txt); words = re.sub(r"\s+", " ", words)
        print("##", nm, url, "len", len(t), "| alt:", alts[:400], flush=True)
        print("## TXT", nm, words[:12000], flush=True)
    except Exception as e:  # noqa
        print("##", nm, url, "오류", str(e)[:100], flush=True)
