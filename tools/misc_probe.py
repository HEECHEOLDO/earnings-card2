"""시험 (출력만): mp4-muxer 5.1.3 (MIT) 빌드 파일을 받아 base64 로 찍는다 — 영상 저장을 사이트에 넣으려고"""
import base64, hashlib, io, json, tarfile, urllib.request
meta = json.loads(urllib.request.urlopen("https://registry.npmjs.org/mp4-muxer/5.1.3", timeout=60).read())
tgz = urllib.request.urlopen(meta["dist"]["tarball"], timeout=60).read()
print("## SHA", meta["dist"].get("shasum"), hashlib.sha1(tgz).hexdigest(), meta.get("license"), flush=True)
tf = tarfile.open(fileobj=io.BytesIO(tgz))
print("## NAMES", [n for n in tf.getnames() if "build" in n], flush=True)
nm = [n for n in tf.getnames() if n.endswith(".min.js") and "build" in n] or [n for n in tf.getnames() if n.endswith("mp4-muxer.js")]
b = tf.extractfile(nm[0]).read()
lic = tf.extractfile("package/LICENSE").read() if "package/LICENSE" in tf.getnames() else b""
print("## LEN", len(b), flush=True)
s = base64.b64encode(b).decode()
for i in range(0, len(s), 3000):
    print("## B64 %05d %s" % (i // 3000, s[i:i + 3000]), flush=True)
print("## LIC", base64.b64encode(lic).decode(), flush=True)
