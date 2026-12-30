import json
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent.parent / "skills/human-review/scripts/review_page.py"


class HumanReviewTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.repo = self.root / "repo"
        self.out = self.root / "out.html"
        self.plan_path = self.root / "plan.json"
        self.repo.mkdir()
        self.git("init", "-q")
        self.write("a.txt", "one\ntwo\nthree\n")
        self.write("old name.txt", "same\n" * 20)
        self.write("x.test.js", "test('x')\n")
        self.base = self.commit()
        self.write("a.txt", "one\n<script>alert(1)</script> {{TITLE}}\nthree\n")
        self.git("mv", "old name.txt", "mới.txt")
        (self.repo / "x.test.js").unlink()
        self.write("src/auth/guard.js", "export const ok = true;\n")
        self.write("src/list.js", "if (isAdmin) show();\n")
        self.write("y.test.js", "isAdmin\n")
        self.write("package-lock.json", "jwt\n")
        for i in range(6):
            self.write(f"text/{i}.txt", "word\n")
        self.head = self.commit()
        self.units = self.list_units()
        self.plan = {
            "label": "PR #1",
            "title": "T <b>",
            "changes": [{"what": "Empty", "before": "Yes", "after": "No", "basis": "ran", "units": [self.unit("a.txt")]}],
            "cases": [{"title": "All", "rows": [["Empty", "Yes", "No", "asked"]]}],
            "decisions": [{"question": "Q?", "context": "C", "options": ["A", "B"], "units": [self.unit("src/auth/guard.js")]}],
            "fix": ["Broken `x`"],
            "unchecked": [],
            "added": [],
            "groups": [
                {"title": "Rest", "why": "Mechanical", "files": ["mới.txt", "x.test.js", "src/list.js", "y.test.js", "package-lock.json"]},
                {"title": "Texts", "why": "Words", "files": [f"text/{i}.txt" for i in range(6)]},
            ],
            "review": {"source": "review-pr", "head": self.head},
        }

    def git(self, *args):
        config = ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false"]
        done = subprocess.run(["git", "-C", str(self.repo), *config, *args], check=True, stdout=subprocess.PIPE)
        return done.stdout.decode().strip()

    def write(self, name, content):
        path = self.repo / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")

    def commit(self):
        self.git("add", "-A")
        self.git("commit", "-qm", "c")
        return self.git("rev-parse", "HEAD")

    def run_script(self, command, *extra):
        args = [command, "--repo", self.repo, "--base", self.base, "--head", self.head, *extra]
        return subprocess.run([sys.executable, "-B", str(SCRIPT), *map(str, args)], stdout=subprocess.PIPE, stderr=subprocess.PIPE)

    def list_units(self):
        result = self.run_script("list")
        self.assertEqual(result.returncode, 0, result.stderr.decode())
        return [line for line in result.stdout.decode().splitlines() if re.match(r"U\d+ ", line)]

    def unit(self, path):
        return next(line.split()[0] for line in self.units if f" {path} " in line)

    def build(self):
        self.plan_path.write_text(json.dumps(self.plan), encoding="utf-8")
        return self.run_script("build", "--plan", self.plan_path, "--output", self.out)

    def page(self):
        result = self.build()
        self.assertEqual(result.returncode, 0, result.stderr.decode())
        return self.out.read_text(encoding="utf-8")

    def assert_refused(self, message):
        result = self.build()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(message, result.stderr.decode())
        self.assertFalse(self.out.exists())

    def test_every_changed_unit_is_on_the_page(self):
        page = self.page()
        self.assertEqual(set(re.findall(r'data-unit="(U\d+)"', page)), {line.split()[0] for line in self.units})
        self.assertEqual(page.count('<section class="step"'), 3)

    def test_code_and_text_are_escaped(self):
        page = self.page()
        self.assertIn("+&lt;script&gt;alert(1)&lt;/script&gt; {{TITLE}}", page)
        self.assertNotIn("<script>alert(1)", page)
        self.assertIn("T &lt;b&gt;", page)
        self.assertIn("Broken <code>x</code>", page)
        self.assertIn("old name.txt → mới.txt", page)

    def test_missing_and_unknown_code_is_refused(self):
        self.plan["groups"].pop()
        self.plan["changes"][0]["units"] = ["U99"]
        self.assert_refused("changed code not on the page: text/0.txt")
        self.assert_refused("changed code not on the page: a.txt")
        self.assert_refused("unknown unit: U99")

    def test_long_or_unmarked_text_is_refused(self):
        self.plan["decisions"][0]["question"] = "q" * 71
        self.plan["changes"][0]["basis"] = "guess"
        self.assert_refused("question is 71 characters, over 70")
        self.assert_refused('basis must be "ran" or "read": Empty')

    def test_missing_fields_are_named(self):
        del self.plan["added"], self.plan["decisions"][0]["context"], self.plan["changes"][0]["after"]
        self.plan["review"] = {"source": "review-pr"}
        self.assert_refused("plan is missing: added")
        self.assert_refused("decisions item 1 is missing: context")
        self.assert_refused("changes item 1 is missing: after")
        self.assert_refused("review is missing: head")

    def test_images_outside_the_plan_folder_are_refused(self):
        folder = self.root / "plan"
        folder.mkdir()
        (self.root / "private.png").write_bytes(b"x")
        self.plan["decisions"][0]["image"] = "../private.png"
        self.plan_path = folder / "plan.json"
        self.assert_refused("Image must be a PNG, JPEG, or WebP inside the plan folder")

    def test_too_many_decisions_are_refused(self):
        self.plan["decisions"] *= 6
        self.assert_refused("more than 5 decisions")

    def test_results_that_were_not_run_are_marked(self):
        self.assertNotIn("chưa chạy thử", self.page())
        self.plan["changes"][0]["basis"] = "read"
        self.assertIn("chưa chạy thử", self.page())

    def test_risky_code_is_shown_open(self):
        self.assertNotIn("<details open>", self.page())
        self.plan["decisions"][0]["open_code"] = True
        self.assertRegex(self.page(), r"<details open>.*?src/auth/guard\.js")

    def test_review_state_is_shown(self):
        self.assertNotIn("Chưa kiểm tra", self.page())
        self.plan["review"]["head"] = self.base
        self.assertIn("Kết quả review-pr là của commit cũ", self.page())
        self.plan["review"] = None
        self.assertIn("Chưa có agent nào review", self.page())


if __name__ == "__main__":
    unittest.main()
