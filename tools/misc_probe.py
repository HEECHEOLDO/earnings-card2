"""시험 (출력만): 알토스 CMS 자료(회사 사이트 주소) 찾기"""
import re, urllib.request
H = {"User-Agent": "Mozilla/5.0"}
g = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=30).read().decode("utf-8", "ignore")
t = g("https://altos.vc")
seen, q = set(), re.findall(r'https://framerusercontent\.com/[^"\' )]+\.mjs', t)
i = t.find("Achilles Systems"); j = t.find("Achilles Systems", i + 10)
print("## OCC", t.count("Achilles Systems"), flush=True)
k = t.find('accordion content', i); print("## OPEN", re.sub(r"\s+"," ",t[i:i+3000]), flush=True)
n = 0
while q and n < 40:
    u = q.pop(0)
    if u in seen: continue
    seen.add(u); n += 1
    try: s = g(u)
    except Exception as e: print("## ERR", u, e); continue
    q += [x for x in re.findall(r'(?:https://framerusercontent\.com)?/[^"\' ]+\.(?:mjs|framercms)', s) if x.startswith("https")]
    q += ["https://framerusercontent.com" + x for x in re.findall(r'"(/modules/[^"]+)"', s)]
    if "Achilles" in s or "achilles" in s:
        m = s.lower().find("achilles"); print("## HIT", u, len(s), re.sub(r"\s+"," ",s[max(0,m-600):m+800]), flush=True)
print("## CMS", [u for u in seen if "cms" in u.lower()][:20], flush=True)
