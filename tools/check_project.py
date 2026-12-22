"""저장소 구조와 실행 경로를 검사한다. --write-map은 자동화 안내서만 갱신한다."""
import argparse
import ast
from collections import defaultdict
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import urlsplit

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import add_tab


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []
        self.scripts = []
        self.active = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script":
            if attrs.get("src"):
                self.refs.append(attrs["src"])
            elif attrs.get("type", "text/javascript") in ("text/javascript", "application/javascript"):
                self.active = True
        if tag == "link" and attrs.get("rel") == "stylesheet":
            self.refs.append(attrs["href"])

    def handle_data(self, data):
        if self.active:
            self.scripts.append(data)

    def handle_endtag(self, tag):
        if tag == "script":
            self.active = False


def check_pages(files, config):
    versions = defaultdict(set)
    registered = {t["id"] for t in config["tabs"] + config["utility"]}
    missing = registered - {f.stem for f in files}
    if missing:
        raise ValueError(f"등록한 화면이 없음: {sorted(missing)}")
    scripts = []
    for f in files:
        raw = f.read_text(encoding="utf-8")
        if f.stem not in registered and not f.stem.startswith("logos_check_"):
            raise ValueError(f"{f.name}: config/tabs.json에 등록 필요")
        parser = Page()
        parser.feed(raw)
        scripts.extend((f.name, code) for code in parser.scripts)
        seen = set()
        for ref in parser.refs:
            url = urlsplit(ref)
            if url.netloc or url.scheme:
                continue
            asset = (f.parent / url.path).resolve()
            if not asset.is_relative_to(ROOT) or not asset.is_file():
                raise ValueError(f"{f.name}: 잘못된 파일 경로 {ref}")
            if asset in seen:
                raise ValueError(f"{f.name}: 중복으로 불러온 파일 {ref}")
            seen.add(asset)
            versions[asset.name].add(url.query)
    for name, versions_used in versions.items():
        if len(versions_used) > 1:
            raise ValueError(f"{name}: 탭별 버전 불일치 {versions_used}")
    return scripts


def check_workflows():
    lines = ["# GitHub Actions 실행 경로", "",
             "각 파일의 실제 트리거와 실행 명령에서 생성한다. 일정은 UTC이며 한국 시각은 9시간을 더한다. "
             "스크립트 열은 경로를 확인할 수 있는 직접 호출만 담는다. 변수나 셸로 실행하는 세부 작업은 파일 링크에서 확인한다.", "",
             "| 작업 | 실행 조건 | 예약 (UTC) | 직접 호출 | 쓰기 권한 |",
             "| --- | --- | --- | --- | --- |"]
    policy = json.loads((ROOT / 'config/collectors.json').read_text(encoding='utf-8'))
    publishers = set()
    jobs = 0
    for file in sorted((ROOT / ".github/workflows").glob("*.y*ml")):
        # BaseLoader는 YAML 1.1에서 on을 참/거짓으로 바꾸지 않는다.
        obj = yaml.load(file.read_text(encoding="utf-8"), Loader=yaml.BaseLoader)
        if not obj.get("jobs") or not obj.get("on"):
            raise ValueError(f"{file.name}: jobs 또는 on 누락")
        jobs += len(obj["jobs"])
        triggers = obj["on"]
        events = ", ".join(triggers) if not isinstance(triggers, str) else triggers
        cron = [s["cron"] for s in triggers.get("schedule", [])] if isinstance(triggers, dict) else []
        scripts = set()
        for job in obj["jobs"].values():
            for step in job.get("steps", []):
                for key in re.findall(r'tools/publish_data\.py\s+([\w-]+)', step.get("run", "")):
                    if not policy.get(key):
                        raise ValueError(f"{file.name}: 게시 담당 경로 미등록 {key}")
                    publishers.add(key)
                for path in re.findall(r'(?:^|\s)(?:python3?|node|bash)\s+(?:-[Iu]+\s+)*([\w./-]+\.(?:py|js|sh))\b', step.get("run", "")):
                    if not (ROOT / path).is_file():
                        raise ValueError(f"{file.name}: {path} 파일이 없음")
                    scripts.add(path)
        access = obj.get("permissions", {})
        write = ", ".join(k for k, v in access.items() if v == "write") if isinstance(access, dict) else access
        paths = "<br>".join(f"[`{s}`](../{s})" for s in sorted(scripts))
        times = "<br>".join(f"`{s}`" for s in cron)
        lines.append(f"| [{obj.get('name', file.stem)}](../.github/workflows/{file.name}) | {events} | {times or '—'} | {paths or '—'} | {write or '—'} |")
    if policy.keys() - publishers:
        raise ValueError(f"게시 작업이 없는 담당 경로: {sorted(policy.keys() - publishers)}")
    print(f"워크플로 {len(lines)-6}개 · 작업 {jobs}개")
    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write-map", action="store_true")
    args = parser.parse_args()
    stale = add_tab.plan(ROOT)
    if stale:
        raise ValueError("python3 add_tab.py 실행 필요: " + ", ".join(p.name for p in stale))
    config = json.loads((ROOT / "config/tabs.json").read_text(encoding="utf-8"))
    pages = sorted(ROOT.glob("*.html"))
    scripts = check_pages(pages, config)
    code = [p for folder in ("tools", "lib", "assets") for p in (ROOT / folder).rglob("*")
            if p.suffix in (".js", ".py") and "node_modules" not in p.parts]
    code += list(ROOT.glob("*.py")) + list(ROOT.glob("*.js"))
    for f in code:
        if f.suffix == ".py":
            ast.parse(f.read_bytes(), filename=str(f))
        else:
            scripts.append((str(f.relative_to(ROOT)), f.read_text(encoding="utf-8")))
    # 파일을 실행하거나 외부 자료를 호출하지 않고, HTML 안의 코드까지 한 번에 파싱한다.
    program = """const vm = require('node:vm');
    for(const [filename, code] of JSON.parse(require('node:fs').readFileSync(0, 'utf8'))) {
      new vm.Script(code, {filename});
    }"""
    subprocess.run(["node", "-e", program], input=json.dumps(scripts), text=True, check=True)
    print(f"화면 {len(pages)}개 · Python {sum(f.suffix == '.py' for f in code)}개 · JS {len(scripts)}개(인라인 포함)")
    guide = check_workflows()
    dest = ROOT / "docs/workflows.md"
    if args.write_map:
        dest.write_text(guide, encoding="utf-8")
    elif not dest.exists() or dest.read_text(encoding="utf-8") != guide:
        raise ValueError("자동화 안내서 갱신 필요: python3 -I tools/check_project.py --write-map")
    tests = sorted((ROOT / "tools").glob("test_*.py"))
    for test in tests:
        subprocess.run([sys.executable, "-I", str(test)], cwd=ROOT, check=True)
    print("프로젝트 검사 통과")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, yaml.YAMLError, SyntaxError, subprocess.CalledProcessError) as e:
        sys.exit(f"프로젝트 검사 실패 — {e}")
