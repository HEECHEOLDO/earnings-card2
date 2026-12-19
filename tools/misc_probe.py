"""시험 (출력만): VC 공식 포트폴리오 화면에서 회사 이름과 로고 그림 주소가 어떻게 붙어 있는지"""
import re, urllib.request
for nm, url, key in (("알토스", "https://altos.vc", "Danggeun Market"), ("매쉬업", "https://www.mashupventures.co/portfolio", "버킷플레이스"),
                     ("프라이머", "https://www.primer.kr", "번개장터"), ("프라이머2", "https://www.primer.kr/portfolio", "번개장터")):
    try:
        t = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read().decode("utf-8", "ignore")
    except Exception as e:  # noqa
        print("##", nm, "오류", e); continue
    i = t.find(key)
    print("##", nm, "len", len(t), "pos", i, flush=True)
    if i >= 0:
        print("## SNIP", nm, re.sub(r"\s+", " ", t[max(0, i - 1500): i + 600]), flush=True)
    imgs = re.findall(r'<img[^>]+>', t)
    print("## IMGS", nm, len(imgs), imgs[:6], flush=True)
