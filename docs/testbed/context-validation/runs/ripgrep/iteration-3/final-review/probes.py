"""Public CLI probes. Run with a candidate directory and pinned rg executable."""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

CANDIDATE = Path(sys.argv[1]).resolve() / "index.mjs"
ORIGINAL = Path(sys.argv[2]).resolve()
CONTROLS = ["--color", "never", "--no-heading", "--no-config", "--no-ignore-global",
            "--no-ignore-parent", "--no-mmap", "--sort", "path"]
CASES = [
    ("final-rg-class-bracket", "core", {"text": "]\na\nb\n"},
     [r"^[]a]$", "text"], "]\na\n"),
    ("final-rg-class-range-dash", "core", {"text": "-\na\nb\nd\ne\n"},
     [r"^[-a-d]$", "text"], "-\na\nb\nd\n"),
    ("final-rg-sorted-path-prefix", "output", {"a/z": "hit\n", "a-file": "hit\n", "z": "hit\n"},
     ["hit", "."], "./a/z:hit\n./a-file:hit\n./z:hit\n"),
    ("final-rg-glob-overrides-ignore", "walk",
     {".ignore": "cache/\n", "cache/keep.txt": "hit\n", "cache/omit.log": "hit\n"},
     ["-g", "*.txt", "hit", "."], None),
    ("final-rg-leading-ignore-indentation", "walk",
     {".ignore": "  lead.txt\n", "  lead.txt": "hit\n", "lead.txt": "hit\n"},
     ["hit", "."], None),
    ("final-rg-invalid-context-value", "context",
     {"a": "one\ntwo\nthree hit\nfour\nfive\n"},
     ["-Bn", "hit", "a"], None),
    ("final-rg-duplicate-stdin", "streams", {},
     ["-H", "hit", "-", "-"], None),
    ("final-rg-hidden-glob", "walk",
     {".dot/keep.txt": "hit\n", ".match.txt": "hit\n", "plain.txt": "hit\n"},
     ["-g", "*.txt", "hit", "."], None),
    ("final-rg-word-alternation", "filters", {"a": "πcat catθ\n猫\n cat!\n"},
     ["-ow", "-e", "cat", "-e", "猫", "a"], "猫\ncat\n"),
    ("final-rg-context-adjacent", "context",
     {"a": "hit\nfirst\nsecond\nhit\n"},
     ["-nC", "1", "hit", "a"], "1:hit\n2-first\n3-second\n4:hit\n"),
    ("final-rg-explicit-file-glob", "walk", {"a": "hit\n"},
     ["-g", "!a", "hit", "a"], None),
    ("final-rg-prefix-explicit-directory", "output", {"dir/a": "hit\n"},
     ["hit", "dir/."], None),
    ("final-rg-nested-quantifiers", "core", {"text": "a\naa\naaa\naaaa\naaaaa\n"},
     [r"^a{2}{2}$", "text"], "aaaa\n"),
    ("final-rg-duplicate-capture-name", "exits", {"text": "ab\n"},
     [r"^(?<dup>a)(?<dup>b)$", "text"], None),
]


def run(command, args, root):
    result = subprocess.run([*command, *CONTROLS, *args], cwd=root,
                            input=b"hit\nmiss\n", capture_output=True, timeout=5)
    return {"code": result.returncode, "stdout": result.stdout.decode(),
            "stderr": result.stderr.decode()}


def comparable(observed):
    return {**observed, "stderr": bool(observed["stderr"])}


results = []
for case_id, entry, fixture, args, expected_stdout in CASES:
    with tempfile.TemporaryDirectory() as temporary:
        root = Path(temporary)
        for name, content in fixture.items():
            path = root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content.encode())
        observed = {
            "candidate": run(["node", str(CANDIDATE)], args, root),
            "original": run([str(ORIGINAL)], args, root),
        }
        expected = ({"code": 0, "stdout": expected_stdout, "stderr": ""}
                    if expected_stdout is not None else None)
        results.append({"id": case_id, "entry": entry, "fixture": fixture, "args": args,
                        "expected": expected, **observed,
                        "agreement": comparable(observed["candidate"]) == comparable(observed["original"])})
print(json.dumps(results, ensure_ascii=False, indent=2))
