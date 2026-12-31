"""시험 (출력만, probe 가지에서만): 우리 로고와 원본(네이버 증권·companiesmarketcap) 현재 로고 비교 — 다른 것만 작은 그림으로"""
import os, io, sys, base64, urllib.request, ssl, subprocess, concurrent.futures as cf
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "cairosvg", "pillow"], check=False)
import cairosvg
from PIL import Image, ImageChops, ImageOps
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"}
CTX = ssl.create_default_context()
MODE = os.environ.get("CODES", "kr")
def get(u, t=15):
    try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t, context=CTX).read()
    except Exception: return None
def load(raw):
    if raw is None or len(raw) < 100: return None
    try:
        if b"<svg" in raw[:800].lower(): raw = cairosvg.svg2png(bytestring=raw, output_width=160, output_height=160)
        im = Image.open(io.BytesIO(raw)); im.seek(0); im = im.convert("RGBA")
        bg = Image.new("RGBA", im.size, (255, 255, 255, 255)); bg.alpha_composite(im)
        return bg.convert("RGB")
    except Exception: return None
def norm(im):
    # 원 안쪽 내용만 비교: 가장자리 흰 여백 잘라 정사각형 64
    g = im.convert("L"); inv = ImageOps.invert(g)
    box = inv.point(lambda v: 255 if v > 24 else 0).getbbox() or (0, 0) + im.size
    im = im.crop(box); w, h = im.size; s = max(w, h)
    sq = Image.new("RGB", (s, s), (255, 255, 255)); sq.paste(im, ((s - w) // 2, (s - h) // 2))
    return sq.resize((48, 48))
def score(a, b):
    a, b = norm(a), norm(b)
    d = ImageChops.difference(a, b).convert("L"); px = list(d.getdata())
    return sum(px) / len(px)
def thumb(im):
    t = im.copy(); t.thumbnail((56, 56)); bio = io.BytesIO(); t.save(bio, "PNG"); return base64.b64encode(bio.getvalue()).decode()
def job(code):
    ours = os.path.join(ROOT, "logo", MODE, code + ".png")
    a = load(open(ours, "rb").read())
    if MODE == "kr":
        urls = ["https://ssl.pstatic.net/imgstock/fn/real/logo/stock/Stock%s.svg" % code, "https://ssl.pstatic.net/imgstock/fn/real/logo/stock/Stock%s.png" % code]
    else:
        t = code.replace(".", "-")
        urls = ["https://companiesmarketcap.com/img/company-logos/256/%s.png" % t, "https://financialmodelingprep.com/image-stock/%s.png" % t]
    for u in urls:
        b = load(get(u))
        if b is not None and a is not None:
            return code, score(a, b), a, b, u
    return code, None, a, None, None
codes = sorted(f[:-4] for f in os.listdir(os.path.join(ROOT, "logo", MODE)) if f.endswith(".png"))
res = []
with cf.ThreadPoolExecutor(16) as ex:
    for r in ex.map(job, codes): res.append(r)
none = [r[0] for r in res if r[1] is None]
print("## NOSRC", len(none), " ".join(none), flush=True)
got = sorted([r for r in res if r[1] is not None], key=lambda r: -r[1])
for r in got: print("## SC %s %.1f" % (r[0], r[1]), flush=True)
for r in got[:int(os.environ.get("TOP", "400"))]:
    print("## TH %s %.1f %s %s" % (r[0], r[1], thumb(r[2]), thumb(r[3])), flush=True)
