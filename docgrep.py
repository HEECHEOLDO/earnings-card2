import re, sys, collect as C, probe_audit as P
C.API_KEY = C.get_key()
doc = P.fetch_doc(sys.argv[1]) or ""
txt = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " | ", doc))
print("길이", len(txt))
for w in sys.argv[2:]:
    for m in list(re.finditer(re.escape(w), txt))[:4]:
        print("\n###", w, "@", m.start(), ":", txt[max(0, m.start() - 200):m.start() + 1500])
