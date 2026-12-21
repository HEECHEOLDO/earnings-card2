"""로컬 임시 Git 저장소에서만 카드 목록 충돌을 재현한다."""
from pathlib import Path
import subprocess
import tempfile
import unittest

SCRIPT = Path(__file__).with_name("publish_catalog.sh").resolve()


def git(folder, *args):
    return subprocess.check_output(["git", *args], cwd=folder, text=True, stderr=subprocess.STDOUT).strip()


def change(repo, filename, text):
    (repo / filename).write_text(text, encoding="utf-8")
    git(repo, "add", "--", filename)
    git(repo, "commit", "-qm", "로컬 충돌 시험")


class Publish(unittest.TestCase):
    def test_concurrent_update(self):
        for filename in ("catalog.json", "index.html", "cash.json"):
            with self.subTest(filename=filename), tempfile.TemporaryDirectory() as folder:
                root = Path(folder)
                writer, job = root / "writer", root / "job"
                git(root, "init", "-q", "-b", "main", "writer")
                git(writer, "config", "user.name", "test")
                git(writer, "config", "user.email", "test@example.invalid")
                change(writer, "catalog.json", "기존")
                git(root, "clone", "-q", "--bare", "writer", "remote")
                git(writer, "remote", "add", "origin", str(root / "remote"))
                git(root, "clone", "-q", "--depth=1", (root / "remote").as_uri(), "job")
                git(job, "config", "user.name", "test")
                git(job, "config", "user.email", "test@example.invalid")
                change(job, "catalog.json", "목록 생성")
                change(writer, filename, "다른 변경")
                git(writer, "push", "-q", "origin", "main")
                result = subprocess.run(["bash", str(SCRIPT)], cwd=job, capture_output=True, text=True)
                self.assertEqual(result.returncode, 0 if filename == "cash.json" else 1, result.stderr)
                self.assertEqual(git(root / "remote", "show", "main:" + filename), "다른 변경")
                if filename == "cash.json":
                    self.assertEqual(git(root / "remote", "show", "main:catalog.json"), "목록 생성")


if __name__ == "__main__":
    unittest.main()
