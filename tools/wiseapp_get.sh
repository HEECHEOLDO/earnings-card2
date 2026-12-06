#!/bin/bash
# 예약 작업용: 와이즈앱 글 하나의 본문·그림을 받아 $2 폴더에 (body.txt · 01.jpg …)
#   bash tools/wiseapp_get.sh 21282 /tmp/wa
set -e
CID=$1; OUT=${2:-/tmp/wa_$CID}; R=HEECHEOLDO/earnings-card2
mkdir -p "$OUT"
before=$(gh run list -R $R -w wiseapp_watch.yml -L 1 --json databaseId -q '.[0].databaseId')
gh api -X POST repos/$R/actions/workflows/wiseapp_watch.yml/dispatches -f ref=main -f "inputs[dump]=$CID"
for i in $(seq 1 60); do sleep 10; id=$(gh run list -R $R -w wiseapp_watch.yml -L 1 --json databaseId,status -q '.[0] | select(.status=="completed") | .databaseId'); [ -n "$id" ] && [ "$id" != "$before" ] && break; done
gh run view "$id" -R $R --log | cut -f3- | sed 's/^[0-9TZ:.-]* //' > "$OUT/log.txt"
python3 - "$OUT" <<'PY'
import base64, collections, sys
out = sys.argv[1]; txt = []; img = collections.OrderedDict()
for l in open(out + "/log.txt", encoding="utf-8"):
    l = l.rstrip("\n")
    if l.startswith("@@TXT "): txt.append(l[6:])
    elif l.startswith("@@IMG "): _, k, d = l.split(" ", 2); img.setdefault(k, []).append(d)
open(out + "/body.txt", "w", encoding="utf-8").write("\n".join(txt))
for k, v in img.items(): open("%s/%s.jpg" % (out, k), "wb").write(base64.b64decode("".join(v)))
print("본문 %d줄 · 그림 %d장 → %s" % (len(txt), len(img), out))
PY
