"""Run the revised regex examples and adjacent cases through the public CLI."""

import argparse
import json
from pathlib import Path
import subprocess
import tempfile


FIXTURE = b"aa\naaaa\naaaaaa\nab\nabab\nb\n(?<dup>a)\n(?<dup>b)\n"
CASES = [
    ("nested-braced", ["^a{2}{2}$"], 0, b"aaaa\n"),
    ("nested-group-and-optional", ["^(ab){2}?{1}$"], 0, b"abab\n"),
    ("nested-unbounded-and-braced", ["^a+{2}$"], 0, b"aa\naaaa\naaaaaa\n"),
    ("nested-question-and-braced", ["^a?{2}b$"], 0, b"ab\nb\n"),
    ("literal-leading-bracket", ["^[]a]+$"], 0, b"aa\naaaa\naaaaaa\n"),
    ("duplicate-within-pattern", ["^(?<dup>a)(?<dup>b)$"], 2, b""),
    ("duplicate-across-patterns", ["-e", "(?<dup>a)", "-e", "(?<dup>b)"], 2, b""),
    ("duplicate-mixed-spellings", ["-e", "(?P<dup>a)", "-e", "(?<dup>b)"], 2, b""),
    ("duplicate-in-disjoint-branches", ["^(?:(?<dup>aa)|(?<dup>ab))$"], 2, b""),
    ("distinct-names-across-patterns", ["-e", "^(?P<first>aa)$", "-e", "^(?<second>b)$"], 0, b"aa\nb\n"),
    ("capture-like-literals", ["-F", "-e", "(?<dup>a)", "-e", "(?<dup>b)"], 0, b"(?<dup>a)\n(?<dup>b)\n"),
    ("capture-name-superscript-number", ["^(?<alpha²>aa)$"], 0, b"aa\n"),
    ("capture-name-other-number", ["-e", "^(?<first>aa)$", "-e", "^(?<a𐩀>b)$"], 0, b"aa\nb\n"),
]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("target", choices=["candidate", "original"])
    parser.add_argument("path", type=Path)
    args = parser.parse_args()
    path = args.path.resolve()
    command = ["node", str(path / "index.mjs")] if args.target == "candidate" else [str(path)]
    observations = []
    with tempfile.TemporaryDirectory(prefix="rg-revised-probes-") as directory:
        for trial in range(1, 3):
            for name, argv, status, stdout in CASES:
                result = subprocess.run(command + ["--no-config", "--color", "never"] + argv,
                                        input=FIXTURE, capture_output=True, cwd=directory, timeout=5)
                diagnostic = bool(result.stderr.strip())
                observations.append({
                    "id": name, "trial": trial, "argv": argv,
                    "pass": result.returncode == status and result.stdout == stdout
                            and diagnostic == (status == 2),
                    "expected": {"status": status, "stdoutHex": stdout.hex(), "diagnostic": status == 2},
                    "observed": {"status": result.returncode, "stdoutHex": result.stdout.hex(),
                                 "stdout": result.stdout.decode(errors="replace"),
                                 "stderr": result.stderr.decode(errors="replace")},
                })
    print(json.dumps({"target": args.target, "command": command, "fixtureHex": FIXTURE.hex(),
                      "observations": observations}, indent=2))


if __name__ == "__main__":
    main()
