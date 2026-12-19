"""시험 (출력만): 프라이머 포트폴리오 노트 — 회사 이름·홈페이지·그림 / 알토스 회사 이름 근처 링크"""
import re, json, urllib.request
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read().decode("utf-8", "ignore")
t = get("https://www.primer.kr")
m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', t, re.S)
print("## NEXT", bool(m), flush=True)
notes = []
def walk(o):
    if isinstance(o, dict):
        if o.get("type") == "note" and isinstance(o.get("note"), dict):
            n = o["note"]; notes.append((n.get("title"), (n.get("customField") or {}), (n.get("profileImage") or {}).get("path") if isinstance(n.get("profileImage"), dict) else None, (n.get("coverImageInfo") or {}) if isinstance(n.get("coverImageInfo"), dict) else None, n.get("emojiType"), n.get("useIcon")))
        for v in o.values(): walk(v)
    elif isinstance(o, list):
        for v in o: walk(v)
if m:
    walk(json.loads(m.group(1)))
print("## NOTES", len(notes), flush=True)
for x in notes[:12]:
    print("## N", json.dumps(x, ensure_ascii=False)[:400], flush=True)
a = get("https://altos.vc")
i = a.find("Danggeun Market"); print("## ALTOS hrefs", re.findall(r'href="(https?://[^"]+)"', a)[:40], flush=True)
