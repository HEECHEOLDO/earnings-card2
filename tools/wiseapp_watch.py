#!/usr/bin/env python3
"""와이즈앱·리테일 새 글 지켜보기 (오픈애즈 글쓴이 592) — 깃허브에서만 닿는다
새 글이면 seen.json 에 'pending' 으로 적는다. 그림은 저장소에 올리지 않는다.
  python3 tools/wiseapp_watch.py --dump 21282   그 글의 본문과 그림(줄인 JPEG, base64)을 로그에 찍는다
      — 예약 작업이 로그를 받아 그림을 풀어 보고 숫자를 옮겨 적는다 (이 작업 환경에서는 오픈애즈·아티팩트에 직접 닿지 않는다)
data/wiseapp/seen.json 에 {글번호: {title, date, status}} — status: pending(옮겨 적기 기다림) / done / skip
숫자 옮겨 적기는 예약 작업(Claude)이 그림을 보고 하고, 본문에 적힌 숫자와 맞는지 맞춰 본 뒤 data/wiseapp/latest.json 에 넣는다."""
import base64
import html
import io
import json
import sys
import os
import re
import urllib.request

UA = {"User-Agent": "Mozilla/5.0 (fincard personal project)"}
SEEN = "data/wiseapp/seen.json"


def get(u, raw=False):
    b = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
    return b if raw else b.decode("utf-8", "replace")


def dump(cid):
    from PIL import Image
    t = get("https://www.openads.co.kr/content/contentDetail?contsId=" + cid)
    body = re.sub(r"<script.*?</script>|<style.*?</style>", " ", t, flags=re.S)
    txt = "\n".join(x.strip() for x in html.unescape(re.sub(r"<[^>]+>", "\n", body)).split("\n") if x.strip())
    for line in txt.split("\n"):
        print("@@TXT " + line)
    imgs = []
    for u in re.findall(r"https://openads-real[^\"' ]+/smart-editor/images/[^\"' ]+\.(?:png|jpe?g)", t):
        if u not in imgs:
            imgs.append(u)
    for k, u in enumerate(imgs):
        im = Image.open(io.BytesIO(get(u, True))).convert("RGB")
        if im.width > 1000:
            im = im.resize((1000, int(im.height * 1000 / im.width)), Image.LANCZOS)
        b = io.BytesIO()
        im.save(b, "JPEG", quality=88)
        e = base64.b64encode(b.getvalue()).decode()
        for j in range(0, len(e), 4000):
            print("@@IMG %02d %s" % (k + 1, e[j:j + 4000]))


def main():
    if "--dump" in sys.argv:
        return dump(sys.argv[sys.argv.index("--dump") + 1])
    seen = json.load(open(SEEN, encoding="utf-8")) if os.path.exists(SEEN) else {}
    page = get("https://www.openads.co.kr/insighter/insighterDetail?authorId=592")
    ids = []
    for m in re.finditer(r"contsId=(\d+)", page):
        if m.group(1) not in ids:
            ids.append(m.group(1))
    new = [i for i in ids if i not in seen]
    print("목록", ids, "· 새 글", new)
    for cid in new:
        t = get("https://www.openads.co.kr/content/contentDetail?contsId=" + cid)
        title = html.unescape((re.search(r"<title>(.*?)</title>", t, re.S) or [None, ""])[1]).strip()
        date = (re.search(r"(20\d\d\.\d\d\.\d\d) \d\d:\d\d", t) or [None, ""])[1]
        imgs = set(re.findall(r"https://openads-real[^\"' ]+/smart-editor/images/[^\"' ]+\.(?:png|jpe?g)", t))
        seen[cid] = {"title": title, "date": date, "imgs": len(imgs), "status": "pending"}
        print("  %s %s %s 그림 %d" % (cid, date, title, len(imgs)))
    json.dump(seen, open(SEEN, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
