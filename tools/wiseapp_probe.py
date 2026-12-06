#!/usr/bin/env python3
"""시험: 오픈애즈 와이즈앱·리테일 글 목록과 본문 글(숫자) — 매달 자동으로 가져올 수 있는지"""
import html
import re
import urllib.request

UA = {"User-Agent": "Mozilla/5.0 (fincard personal project)"}


def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read().decode("utf-8", "replace")


lst = get("https://www.openads.co.kr/insighter/insighterDetail?authorId=592")
print("목록 길이", len(lst))
ids = []
for m in re.finditer(r"contsId=(\d+)", lst):
    if m.group(1) not in ids:
        ids.append(m.group(1))
print("글 번호", ids[:40])
for m in re.finditer(r"(api[^\"' ]{0,120}(?:list|List)[^\"' ]{0,80})", lst):
    print("  api?", m.group(1))
for cid in ids[:3]:
    t = get("https://www.openads.co.kr/content/contentDetail?contsId=" + cid)
    title = re.search(r"<title>(.*?)</title>", t, re.S)
    body = re.sub(r"<script.*?</script>|<style.*?</style>", " ", t, flags=re.S)
    txt = html.unescape(re.sub(r"<[^>]+>", "\n", body))
    lines = [x.strip() for x in txt.split("\n") if x.strip()]
    print("\n=====", cid, title.group(1).strip() if title else "")
    for x in lines:
        if re.search(r"\d", x) and len(x) < 300:
            print("  ", x)
    imgs = re.findall(r"https://openads-real[^\"' ]+\.(?:png|jpg)", t)
    print("  그림", len(imgs))
