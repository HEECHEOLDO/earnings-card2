#!/usr/bin/env python3
"""로고가 없는 회사(대부분 상장 폐지된 옛 회사) 로고를 위키데이터 '로고 이미지(P154)'에서 받는다.
   python3 tools/logo_wiki.py            (tools/logo_wiki_targets.json 의 회사)

찾는 법: 위키백과(국내는 한국어, 미국은 영어) 문서 제목 = 회사 이름 → 그 문서의 위키데이터 항목
       → 항목이 회사·은행 등 기업이고(P31) 로고 이미지(P154)가 있을 때만 → 위키미디어 공용의 그 파일
엉뚱한 회사 로고를 막으려고: 위키데이터 항목이 기업이 아니면(동음이의·인물·지명) 받지 않는다.
받은 것·못 받은 것을 모두 적는다 (logo/_wiki_log.json).
"""
import io, json, os, re, sys, time, urllib.parse, urllib.request

UA = {"User-Agent": "earnings-card2 logo bot (github.com/HEECHEOLDO/earnings-card2)"}
COMPANY = {"Q4830453", "Q6881511", "Q783794", "Q891723", "Q22687", "Q1664720", "Q43229", "Q167037", "Q658255", "Q2085381",
           "Q210167", "Q1589009", "Q18388277", "Q15265344", "Q1631129", "Q650241", "Q5225895", "Q1416206", "Q219577", "Q3477381",
           "Q1361864", "Q1058914", "Q207320", "Q4539", "Q431289", "Q1137109", "Q726870", "Q1371849", "Q1952852"}


def get(url, binary=False):
    for i in range(3):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40).read()
            return b if binary else json.loads(b)
        except Exception as e:                       # noqa: BLE001
            if "404" in str(e):
                return None
            time.sleep(2 + 3 * i)
    return None


def item_of(lang, title):
    j = get("https://%s.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageprops&ppprop=wikibase_item&titles=%s"
            % (lang, urllib.parse.quote(title)))
    for p in ((j or {}).get("query") or {}).get("pages", {}).values():
        q = (p.get("pageprops") or {}).get("wikibase_item")
        if q:
            return q, p.get("title")
    return None, None


def logo_of(q):
    j = get("https://www.wikidata.org/wiki/Special:EntityData/%s.json" % q)
    ent = ((j or {}).get("entities") or {}).get(q) or {}
    cl = ent.get("claims") or {}
    p31 = {c["mainsnak"].get("datavalue", {}).get("value", {}).get("id") for c in cl.get("P31", [])}
    if not (p31 & COMPANY) and "P414" not in cl and "P249" not in cl:   # 기업이 아니면(상장 정보도 없으면) 받지 않는다
        return None, "기업 항목 아님 %s" % sorted(x for x in p31 if x)[:3]
    fs = [c["mainsnak"].get("datavalue", {}).get("value") for c in cl.get("P154", []) if c["mainsnak"].get("datavalue")]
    if not fs:
        return None, "로고 항목 없음"
    return fs[-1], "ok"                              # 여러 개면 가장 나중에 적힌 것(보통 최신)


def save(fname, path):
    url = "https://commons.wikimedia.org/wiki/Special:FilePath/%s" % urllib.parse.quote(fname.replace(" ", "_"))
    raw = get(url + ("?width=600" if fname.lower().endswith(".svg") else ""), binary=True)
    if not raw:
        return False
    from PIL import Image
    im = Image.open(io.BytesIO(raw)).convert("RGBA")
    bb = im.getbbox()
    if bb:
        im = im.crop(bb)
    w, h = im.size
    if max(w, h) < 64:
        return False
    s = 512 / max(w, h)
    im = im.resize((max(1, int(w * s)), max(1, int(h * s))), Image.LANCZOS)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, optimize=True)
    return True


def main():
    T = json.load(open("tools/logo_wiki_targets.json", encoding="utf-8"))
    log, got = {}, 0
    jobs = [("kr", c, n, "ko") for c, n in T.get("kr", [])] + [("us", c, n, "en") for c, n in T.get("us", [])]
    for mk, code, name, lang in jobs:
        path = "logo/%s/%s.png" % (mk, code)
        if os.path.exists(path):
            continue
        names = [name]
        if lang == "en":
            names += [re.sub(r",?\s+(Inc\.?|Corp\.?|Corporation|LLC|Ltd\.?|Holdings.*)$", "", name, flags=re.I)]
        else:
            names += [name + " (기업)", name + " (회사)"]
        res = "문서 없음"
        for nm in names:
            q, title = item_of(lang, nm)
            if not q:
                continue
            f, res = logo_of(q)
            if f and save(f, path):
                got += 1
                res = "받음 %s ← %s (%s)" % (f, title, q)
                break
            time.sleep(0.3)
        log[mk + "/" + code] = name + " : " + res
        print(mk, code, name, "→", res, flush=True)
        time.sleep(0.3)
    json.dump(log, open("logo/_wiki_log.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("위키데이터 로고 %d / %d" % (got, len(jobs)))


if __name__ == "__main__":
    main()
