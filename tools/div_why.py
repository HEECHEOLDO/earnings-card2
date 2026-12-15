"""배당 원본 응답 보기 (출력만, 저장 안 함). CODES=종목코드, YEARS 기본 2016~2025"""
import os, sys
sys.path.insert(0, os.getcwd())
import collect as C
C.API_KEY = C.get_key()
m = C.load_corp_map()
for code in (os.environ.get("CODES") or "").split(","):
    for y in range(2016, 2026):
        try:
            C.show_dividend(m, code.strip(), y)
        except Exception as e:
            print(code, y, "오류", repr(e))
