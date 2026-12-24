#!/usr/bin/env python3
"""와이즈앱 카드용 앱 아이콘 — 애플 앱스토어(한국) 검색 API 의 아이콘을 원형으로  ->  logo/app/{slug}.png
data/wiseapp/apps.json 의 앱 중 로고가 없는 것만 (have 가 있으면 그 파일을 그대로 복사).
고른 앱 이름·개발사를 로그에 찍는다 — 엉뚱한 앱이면 apps.json 검색어(q)·개발사(dev)를 고친다."""
import io
import json
import os
import shutil
import sys
import urllib.parse
import urllib.request

sys.path.insert(0, os.getcwd())
SIZE = 256
UA = {"User-Agent": "Mozilla/5.0 (fincard personal project)"}


def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read()


def circle(raw):
    from PIL import Image, ImageDraw

    im = Image.open(io.BytesIO(raw)).convert("RGBA")
    k = int(min(im.size) * 0.06)                       # 둥근 네모 아이콘 — 귀퉁이를 조금 걷고 원으로 채운다
    im = im.crop((k, k, im.width - k, im.height - k)).resize((SIZE, SIZE), Image.LANCZOS)
    bg = Image.new("RGBA", (SIZE, SIZE), (255, 255, 255, 255))
    bg.alpha_composite(im)
    mask = Image.new("L", (SIZE, SIZE), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, SIZE - 1, SIZE - 1), fill=255)
    out = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    out.paste(bg, (0, 0), mask)
    b = io.BytesIO()
    out.save(b, "PNG")
    return b.getvalue()


def main():
    with open("data/wiseapp/apps.json", encoding="utf-8") as f:
        apps = json.load(f)["apps"]
    force = "--force" in sys.argv
    os.makedirs("logo/app", exist_ok=True)
    for name, a in apps.items():
        if a.get("none") is True:  # 검수에서 제외한 로고는 강제 갱신 때도 요청하지 않는다.
            continue
        dst = os.path.join("logo/app", a["slug"] + ".png")
        if os.path.exists(dst) and not force:
            continue
        if a.get("have") and os.path.exists(a["have"]):
            shutil.copy(a["have"], dst)
            print("  %-10s 있는 로고 %s" % (name, a["have"]))
            continue
        if not a.get("q"):
            print("  %-10s 검색어 없음" % name)
            continue
        try:
            res = json.loads(get("https://itunes.apple.com/search?" + urllib.parse.urlencode(
                {"term": a["q"], "country": a.get("country", "kr"), "entity": "software", "limit": 10})))["results"]
        except Exception as e:                          # noqa: BLE001
            print("  %-10s 검색 실패 %s" % (name, e))
            continue
        dev = (a.get("dev") or "").lower()
        nm = (a.get("name") or "").lower()
        pick = next((r for r in res if (not dev or dev in (r.get("sellerName", "") + r.get("artistName", "")).lower())
                     and (not nm or r.get("trackName", "").lower().startswith(nm))), None if (dev or nm) else (res[0] if res else None))   # 개발사·앱 이름(앞부분)을 적었으면 맞는 것만
        if not pick:
            print("  %-10s 못 찾음 (검색 결과: %s)" % (name, " / ".join("%s·%s" % (r.get("trackName"), r.get("sellerName")) for r in res[:5])))
            continue
        url = pick.get("artworkUrl512") or pick.get("artworkUrl100")
        open(dst, "wb").write(circle(get(url)))
        print("  %-10s ← %s · %s" % (name, pick.get("trackName"), pick.get("sellerName")))


if __name__ == "__main__":
    main()
