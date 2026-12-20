"""시험 (출력만): 옛 회사 로고 — 네이버 증권·토스 종목 로고가 남아 있는지"""
import urllib.request, base64, time
UA = {"User-Agent": "Mozilla/5.0"}
C = "000130 033030 022870 027350 089480 030700 032380 053660 019930 026950 031800 033510 057330 026260 013690 034600 033300 035430 074000 071660 065410 000380 031390 046000 151910 008580 013200 033880 020860 011860 048660 034820 036550 018590 007020 056850 039870 032420 032930 027890 007640 089240 031950 021060 012460 268600 036020 039540 900150 001850 049000 021960 007830 034960 004790 096640 007850 003860 015060 042340 041550 027840 013780 001990 008670 034260 008800 034330 035330 035470 026180 052540 038420 088960 004510 027450 024920 017620 000870 024930 034160 034340 036910 037240 036820 045280 080000 038920 299900".split()
for c in C:
    for name, u in (("naver_svg", "https://ssl.pstatic.net/imgstock/fn/real/logo/stock/Stock%s.svg" % c),
                    ("naver_png", "https://ssl.pstatic.net/imgstock/fn/real/logo/stock/Stock%s.png" % c),
                    ("toss", "https://static.toss.im/png-icons/securities/icn-sec-fill-A%s.png" % c)):
        try:
            raw = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=20).read()
            if len(raw) > 200:
                print("## IMG", c, name, len(raw), base64.b64encode(raw).decode(), flush=True); break
        except Exception as e:
            pass
    else:
        print("## NONE", c, flush=True)
    time.sleep(0.2)
