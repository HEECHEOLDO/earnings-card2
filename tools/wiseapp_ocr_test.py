#!/usr/bin/env python3
"""시험: 와이즈앱 순위 그림을 글자 인식(tesseract)으로 읽을 수 있는지 — 26년 10월 엔터 앱 사용자·사용시간 그림"""
import re
import subprocess
import urllib.request

subprocess.run("sudo apt-get -qq update && sudo apt-get -qq install -y tesseract-ocr tesseract-ocr-kor >/dev/null", shell=True, check=True)
U = {"users": "https://openads-real.s3.amazonaws.com/openadsAdmin/smart-editor/images/20261112164159419_57e9681f-c70e-4747-8c98-b7632adcf202.png",
     "time": "https://openads-real.s3.amazonaws.com/openadsAdmin/smart-editor/images/20261112164239996_cb8c73fd-1b3f-4c51-b71b-36212deaa666.png"}
for k, u in U.items():
    raw = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()
    open("/tmp/%s.png" % k, "wb").write(raw)
    out = subprocess.run(["tesseract", "/tmp/%s.png" % k, "-", "-l", "kor+eng", "--psm", "6"], capture_output=True, text=True).stdout
    print("=====", k)
    for line in out.splitlines():
        if re.search(r"\d", line):
            print("  ", line)
