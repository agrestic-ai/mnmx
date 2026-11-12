"""Independent byte-level replay probes for the scoped ripgrep CLI."""

import argparse
import json
from pathlib import Path
import subprocess
import tempfile


CASES = [
    {
        "id": "extra-rg-unicode-fold",
        "entries": ["core", "filters", "patterns"],
        "args": ["-Fxi", "ks", "input"],
        "files": {"input": "ks\nKſ\nKs\nKS\nKSS\n"},
        "stdout": "ks\nKſ\nKs\nKS\n",
        "code": 0,
    },
    {
        "id": "extra-rg-unicode-negated-class",
        "entries": ["core"],
        "args": [r"^[\D\p{Greek}]+$", "input"],
        "files": {"input": "β\n2\n٢\n²\n猫\nβ٢\n"},
        "stdout": "β\n²\n猫\n",
        "code": 0,
    },
    {
        "id": "extra-rg-empty-match-status",
        "entries": ["core", "output", "exits"],
        "args": ["-o", "a*", "input"],
        "files": {"input": "bbb\n"},
        "stdout": "",
        "code": 0,
        "referenceDivergence": "Pinned 14.1.1 emits an empty match line.",
    },
    {
        "id": "extra-rg-explicit-binary-text",
        "entries": ["core", "output", "streams"],
        "args": ["-aonH", "hit.hit", "input"],
        "files": {"input": "before\nhit\x00hit\nafter\n"},
        "stdout": "input:2:hit\x00hit\n",
        "code": 0,
    },
    {
        "id": "extra-rg-rooted-directory-ignore",
        "entries": ["walk"],
        "args": ["--sort", "path", "hit", "."],
        "files": {".ignore": "/cache/\n", "cache/a": "hit\n", "sub/cache/a": "hit\n",
                  "sub/keep.txt": "hit\n"},
        "stdout": "./sub/cache/a:hit\n./sub/keep.txt:hit\n",
        "code": 0,
    },
    {
        "id": "extra-rg-escaped-ignore-space",
        "entries": ["walk"],
        "args": ["--sort", "path", "hit", "."],
        "files": {".ignore": "skip\\ \n", "skip ": "hit\n", "skip": "hit\n"},
        "stdout": "./skip:hit\n",
        "code": 0,
    },
    {
        "id": "extra-rg-lf-anchor-cr",
        "entries": ["core", "output"],
        "args": ["-n", "^hit$", "input"],
        "files": {"input": "hit\r\nhit\nhit\r"},
        "stdout": "2:hit\n",
        "code": 0,
    },
]


def trial(command, case):
    with tempfile.TemporaryDirectory(prefix="ripgrep-extra-review-") as directory:
        for name, value in case["files"].items():
            path = Path(directory) / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(value.encode())
        result = subprocess.run(
            command + ["--color", "never", "--no-heading", "--no-config",
                       "--no-ignore-global", "--no-ignore-parent", "--no-mmap"] + case["args"],
            cwd=directory, input=b"", capture_output=True, timeout=5, check=False,
        )
    return {"code": result.returncode, "stdoutHex": result.stdout.hex(),
            "stderr": result.stderr.decode(errors="replace")}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("target", choices=["candidate", "original"])
    parser.add_argument("path", type=Path)
    args = parser.parse_args()
    path = args.path.resolve()
    command = ["node", str(path / "index.mjs")] if args.target == "candidate" else [str(path)]
    results = []
    for case in CASES:
        expected = {"code": case["code"], "stdoutHex": case["stdout"].encode().hex(), "stderr": ""}
        observations = [trial(command, case) for _ in range(2)]
        record = {"id": case["id"], "goalId": "ripgrep-cli", "entries": case["entries"],
                  "args": case["args"], "files": case["files"], "expected": expected,
                  "status": "pass" if all(result == expected for result in observations) else "fail",
                  "trials": observations}
        if "referenceDivergence" in case:
            record["referenceDivergence"] = case["referenceDivergence"]
        results.append(record)
    print(json.dumps({"target": args.target, "path": str(path), "cases": results}, indent=2))


if __name__ == "__main__":
    main()
