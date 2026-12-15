#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""로고 후보 사냥 — 홈페이지를 실제 브라우저로 열어 로고 요소를 그대로 찍어 온다.

tools/logo_targets.txt 한 줄:  종류|코드|이름|홈페이지(비우면 DART 기업개황 주소)
  종류: kr(상장, 종목코드) · ul(비상장, DART 회사코드) · app(앱 slug)
결과: logo_cand/{코드}/ 에 후보 그림(c0.png …)과 manifest.json — 사람이 보고 고른다.
깃허브 Actions '로고 후보 찾기' 로 돌린다 (결과는 logo-cand 가지에 올라간다).
"""
import json
import os
import re
import sys
import urllib.parse

sys.path.insert(0, os.getcwd())
OUT = "logo_cand"
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")

_cm = None


def dart_home(kind, code):
    global _cm
    try:
        import collect as C
        C.API_KEY = C.API_KEY or C.get_key()
        corp = code
        if kind == "kr":
            if _cm is None:
                _cm = C.load_corp_map()
            corp = (_cm.get(code) or {}).get("corp_code")
        if not corp:
            return None
        res = C.api_get("company.json", {"corp_code": corp}) or {}
        u = (res.get("hm_url") or "").strip()
        if not u:
            return None
        return u if u.startswith("http") else "http://" + u
    except Exception as e:                            # noqa: BLE001
        print("  DART 홈페이지 못 받음", code, e)
        return None


JS_FIND = r"""
() => {
  const out = [];
  const re = /logo|로고|brand|ci_|_ci|symbol/i;
  const els = Array.from(document.querySelectorAll('img,svg,a,div,span,h1,i'));
  for (const el of els) {
    const s = [el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className,
               el.id, el.getAttribute('alt'), el.getAttribute('src'), el.getAttribute('title'),
               el.getAttribute('aria-label')].join(' ');
    if (!re.test(s)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 24 || r.height < 12 || r.width > 700 || r.height > 400) continue;
    if (r.top > 900 || r.bottom < 0) continue;
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || +st.opacity === 0) continue;
    out.push({tag: el.tagName, top: r.top, left: r.left, w: r.width, h: r.height,
              src: el.getAttribute('src') || '', s: s.slice(0, 120)});
  }
  if (out.length < 2) {
    for (const el of document.querySelectorAll('header img, header svg, a[href="/"] img, a[href="./"] img, a[href="/"] svg, h1 img, #header img, .header img')) {
      const r = el.getBoundingClientRect();
      if (r.width < 24 || r.height < 12 || r.top > 300) continue;
      out.push({tag: el.tagName, top: r.top, left: r.left, w: r.width, h: r.height, src: el.getAttribute('src') || '', s: 'header'});
    }
  }
  out.sort((a, b) => (a.top - b.top) || (a.left - b.left));
  return out.slice(0, 40);
}
"""


def hunt(page, url, d):
    found = []
    try:
        page.goto(url, wait_until="domcontentloaded", timeout=40000)
        page.wait_for_timeout(6000)
    except Exception as e:                            # noqa: BLE001
        print("  열기 실패", url, str(e)[:120])
        return found
    # 프레임 안에 본문이 있는 옛 홈페이지
    frames = [page.main_frame] + [f for f in page.frames if f != page.main_frame]
    n = 0
    seen = set()
    for fr in frames[:4]:
        try:
            cands = fr.evaluate(JS_FIND)
        except Exception:                             # noqa: BLE001
            continue
        for c in cands:
            key = (round(c["top"]), round(c["left"]), round(c["w"]), round(c["h"]))
            if key in seen:
                continue
            seen.add(key)
            # 같은 자리를 겹쳐 덮는 큰 상자는 한 번만
            try:
                fe = fr.frame_element() if fr != page.main_frame else None
                off = fe.bounding_box() if fe else {"x": 0, "y": 0}
                clip = {"x": max(0, c["left"] + off["x"] - 2), "y": max(0, c["top"] + off["y"] - 2),
                        "width": c["w"] + 4, "height": c["h"] + 4}
                fn = os.path.join(d, "c%d.png" % n)
                page.screenshot(path=fn, clip=clip, omit_background=True)
                found.append({"file": "c%d.png" % n, "from": url, "tag": c["tag"], "src": c["src"][:200], "s": c["s"]})
                n += 1
            except Exception as e:                    # noqa: BLE001
                print("  찍기 실패", str(e)[:100])
            if n >= 8:
                break
        if n >= 8:
            break
    # 원본 그림 파일도 (해상도가 더 좋을 수 있다)
    m = 0
    for f in found[:]:
        src = f.get("src") or ""
        if not src or src.startswith("data:"):
            continue
        try:
            u = urllib.parse.urljoin(page.url, src)
            r = page.context.request.get(u, timeout=20000)
            if r.ok and len(r.body()) > 200:
                ext = (os.path.splitext(urllib.parse.urlparse(u).path)[1] or ".bin").lower()[:5]
                fn = "o%d%s" % (m, ext)
                open(os.path.join(d, fn), "wb").write(r.body())
                found.append({"file": fn, "from": u, "tag": "orig"})
                m += 1
        except Exception:                             # noqa: BLE001
            pass
        if m >= 4:
            break
    # 사이트 아이콘(apple-touch-icon·큰 파비콘)과 대표 그림(og:image) — 로고 요소를 못 찾는 사이트용 (2026-12)
    try:
        page.wait_for_load_state("networkidle", timeout=15000)
    except Exception:                                 # noqa: BLE001
        pass
    try:
        icons = page.evaluate("""() => {
          const out = [];
          for (const l of document.querySelectorAll('link[rel*="icon"]')) out.push([l.getAttribute('href'), +((l.getAttribute('sizes') || '0x0').split('x')[0]) || (l.rel.includes('apple') ? 180 : 0)]);
          const og = document.querySelector('meta[property="og:image"]'); if (og) out.push([og.getAttribute('content'), 1]);
          return out.filter(x => x[0]); }""")
        icons.sort(key=lambda x: -x[1])
        k = 0
        for href, sz in icons:
            u = urllib.parse.urljoin(page.url, href)
            try:
                r = page.context.request.get(u, timeout=20000)
                if r.ok and len(r.body()) > 400:
                    ext = (os.path.splitext(urllib.parse.urlparse(u).path)[1] or ".png").lower()[:5]
                    fn = "i%d%s" % (k, ext)
                    open(os.path.join(d, fn), "wb").write(r.body())
                    found.append({"file": fn, "from": u, "tag": "icon" if sz != 1 else "og"})
                    k += 1
            except Exception:                         # noqa: BLE001
                pass
            if k >= 3:
                break
    except Exception:                                 # noqa: BLE001
        pass
    # 머리 부분 통째로 (후보가 없을 때 보고 자르려고)
    try:
        page.screenshot(path=os.path.join(d, "head.png"), clip={"x": 0, "y": 0, "width": 1280, "height": 220})
        found.append({"file": "head.png", "from": page.url, "tag": "head"})
    except Exception:                                 # noqa: BLE001
        pass
    return found


def main():
    from playwright.sync_api import sync_playwright
    rows = []
    for ln in open("tools/logo_targets.txt", encoding="utf-8"):
        ln = ln.split("#")[0].strip()
        if not ln:
            continue
        p = [x.strip() for x in ln.split("|")] + ["", "", "", ""]
        rows.append(p[:4])
    os.makedirs(OUT, exist_ok=True)
    summary = {}
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = br.new_context(viewport={"width": 1280, "height": 900}, user_agent=UA, locale="ko-KR",
                             device_scale_factor=3, ignore_https_errors=True)
        for kind, code, name, url in rows:
            d = os.path.join(OUT, code)
            os.makedirs(d, exist_ok=True)
            urls = [u for u in (url.split(" ") if url else []) if u]
            if kind in ("kr", "ul"):
                h = dart_home(kind, code)
                if h and h not in urls:
                    urls.append(h)
            print("==", kind, code, name, urls)
            got = []
            if urls and urls[0].startswith("itunes?"):        # 앱스토어 검색 (앱 이름) — 첫 결과의 공식 아이콘
                try:
                    r = ctx.request.get("https://itunes.apple.com/search?country=kr&entity=software&limit=1&term=" + urllib.parse.quote(urls[0][7:].replace("+", " ")), timeout=20000)
                    res = (r.json().get("results") or [{}])[0]
                    if res.get("trackId"):
                        urls[0] = "itunes:%s" % res["trackId"]
                        print("  앱스토어 검색:", res.get("trackName"), res.get("sellerName"))
                except Exception as e:                    # noqa: BLE001
                    print("  앱스토어 검색 실패", e)
            if urls and urls[0].startswith("itunes:"):        # 앱스토어 공식 아이콘
                try:
                    r = ctx.request.get("https://itunes.apple.com/lookup?id=%s&country=kr" % urls[0][7:], timeout=20000)
                    res = (r.json().get("results") or [{}])[0]
                    art = res.get("artworkUrl512") or res.get("artworkUrl100")
                    if art:
                        b = ctx.request.get(art, timeout=20000).body()
                        open(os.path.join(d, "o0.png"), "wb").write(b)
                        got.append({"file": "o0.png", "from": art, "tag": "orig", "s": res.get("trackName", "")})
                except Exception as e:                    # noqa: BLE001
                    print("  앱스토어 실패", e)
                urls = urls[1:]
            page = ctx.new_page()
            for u in urls[:3]:
                if len([g for g in got if g["tag"] not in ("head", "orig", "icon", "og")]) >= 1:
                    break                             # 첫 주소에서 후보를 찾았으면 다음 주소는 안 본다
                u = u if u.startswith("http") else "https://" + u
                sub = os.path.join(d, "u%d" % len(got)) if got else d
                os.makedirs(sub, exist_ok=True)
                got += [dict(x, file=os.path.relpath(os.path.join(sub, x["file"]), d)) for x in hunt(page, u, sub)]
            page.close()
            summary[code] = {"kind": kind, "name": name, "urls": urls, "cands": got}
            json.dump(summary[code], open(os.path.join(d, "manifest.json"), "w"), ensure_ascii=False, indent=1)
            print("   후보", len(got))
        br.close()
    json.dump(summary, open(os.path.join(OUT, "summary.json"), "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
