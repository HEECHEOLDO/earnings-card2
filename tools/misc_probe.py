"""시험 (출력만): 알토스 CMS — 회사 줄마다 그림 칸(칸 이름, 주소)"""
import re, urllib.request
u = "https://framerusercontent.com/cms/44nd3g4MxkTPNSUGrFuU/KRJMYCKYxi0haGeENcjB/owvGahTaa-chunk-default-0.framercms"
t = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=40).read().decode("utf-8", "ignore")
recs = re.split(r"\x00\x00\x00\x02id\x0c", t)
for r in recs[1:40]:
    nm = re.search(r"zS8FaZ3BI\x0c\x00\x00\x00.([^\x00]+)", r)
    imgs = re.findall(r"([A-Za-z0-9_-]{9})[^A-Za-z0-9{]{1,10}\{\"src\":\"https://framerusercontent\.com/images/([A-Za-z0-9]{6})", r)
    print("## R", nm.group(1) if nm else None, imgs, flush=True)
