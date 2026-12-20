"""시험 (출력만): 알토스 CMS 묶음 파일(.framercms)에 회사 이름·로고 주소가 있는지"""
import re, urllib.request
H = {"User-Agent": "Mozilla/5.0"}
for u in ["https://framerusercontent.com/cms/OawiGpLBqEbIl4PwNfFH/iaOwRjzQO1AgCd4vPuCJ/Ca4xWqUiz-chunk-default-0.framercms",
          "https://framerusercontent.com/cms/44nd3g4MxkTPNSUGrFuU/KRJMYCKYxi0haGeENcjB/owvGahTaa-chunk-default-0.framercms"]:
    try:
        b = urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=40).read()
    except Exception as e:
        print("## ERR", u, e, flush=True); continue
    t = b.decode("latin-1")
    print("## LEN", u[-40:], len(b), "achilles", t.find("Achilles"), "imgs", len(re.findall(r"framerusercontent\.com/images/[A-Za-z0-9]+\.\w+", t)), flush=True)
    i = t.find("Achilles")
    if i >= 0:
        print("## CTX", repr(t[max(0, i - 300):i + 900]), flush=True)
    print("## IMGS", re.findall(r"(?:https://framerusercontent\.com)?/?images/[A-Za-z0-9]{10,}\.\w+", t)[:5], flush=True)
