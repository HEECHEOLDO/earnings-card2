#!/usr/bin/env python3
"""와이즈앱·리테일 새 글 지켜보기 (오픈애즈 글쓴이 592) — 깃허브에서만 닿는다
새 글이면 본문 글과 그림을 wa_out/{글번호}/ 에 받아 둔다 (워크플로가 '아티팩트'로 올림 · 저장소에는 그림을 올리지 않는다)
data/wiseapp/seen.json 에 {글번호: {title, date, status}} — status: pending(옮겨 적기 기다림) / done / skip
숫자 옮겨 적기는 예약 작업(Claude)이 그림을 보고 하고, 본문에 적힌 숫자와 맞는지 맞춰 본 뒤 data/wiseapp/latest.json 에 넣는다."""
import html
import json
import os
import re
import urllib.request

UA = {"User-Agent": "Mozilla/5.0 (fincard personal project)"}
SEEN = "data/wiseapp/seen.json"


def get(u, raw=False):
    b = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
    return b if raw else b.decode("utf-8", "replace")


def main():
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
        body = re.sub(r"<script.*?</script>|<style.*?</style>", " ", t, flags=re.S)
        txt = "\n".join(x.strip() for x in html.unescape(re.sub(r"<[^>]+>", "\n", body)).split("\n") if x.strip())
        d = os.path.join("wa_out", cid)
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "body.txt"), "w", encoding="utf-8").write("%s\n%s\nhttps://www.openads.co.kr/content/contentDetail?contsId=%s\n\n%s" % (title, date, cid, txt))
        imgs = []
        for u in re.findall(r"https://openads-real[^\"' ]+/smart-editor/images/[^\"' ]+\.(?:png|jpe?g)", t):
            if u not in imgs:
                imgs.append(u)
        for k, u in enumerate(imgs):
            try:
                open(os.path.join(d, "%02d%s" % (k + 1, os.path.splitext(u)[1])), "wb").write(get(u, True))
            except Exception as e:                                    # noqa: BLE001
                print("  ! 그림", u, e)
        seen[cid] = {"title": title, "date": date, "imgs": len(imgs), "status": "pending"}
        print("  %s %s %s 그림 %d" % (cid, date, title, len(imgs)))
    json.dump(seen, open(SEEN, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
