set -eu
out="$1"
python3 -I hosting/package.py "$2" "$out" "$3" "${4:-$2}"
cp hosting/dev.mjs "$out"/dev.mjs
echo '{"private":true,"type":"module","scripts":{"dev":"node dev.mjs"}}' > "$out"/package.json
node --check "$out"/dist/server/index.js
