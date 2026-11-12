"""Independent ripgrep replay checks against the frozen CLI and pinned original."""
import hashlib
import json
import os
from pathlib import Path
import pty
import subprocess
import tempfile

REVIEW = Path(__file__).resolve().parent
RUN = REVIEW.parent
VALIDATION = RUN.parents[2]
SUITES = VALIDATION / "suites/ripgrep"
PROVENANCE = VALIDATION.parent / "large-3/projects/ripgrep/evaluator/provenance.json"
CONTROL_FLAGS = [
    "--color", "never", "--no-heading", "--no-config",
    "--no-ignore-global", "--no-ignore-parent", "--no-mmap",
]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def expectations(stdout="", code=0, stderr=""):
    return {"stdout": stdout, "code": code, "stderr": stderr}


def case(id, entry, description, args, files=None, expected=None, **options):
    return {
        "id": id, "goalId": "ripgrep-cli", "entryId": entry,
        "description": description, "args": args, "files": files or {},
        "expected": expected, **options,
    }


CASES = [
    case("R01", "core", "Terminal stdin defaults to recursive current directory",
         ["--sort", "path", "-I", "hit"], {"z": "hit z", "sub/a": "miss\nhit sub\n"},
         expectations("hit sub\nhit z\n"), tty=True),
    case("R02", "core", "Decimal digit class includes non-ASCII decimal digits",
         [r"^\d+$", "a"], {"a": "2\n٢\n²\nX\n"}, expectations("2\n٢\n")),
    case("R03", "core", "Regex word class includes non-ASCII letters and marks",
         [r"^\w+$", "a"], {"a": "cat\n猫\ne\u0301\n()\n"},
         expectations("cat\n猫\ne\u0301\n")),
    case("R04", "core", "Dot matches Unicode line separator within an LF line",
         ["^left.right$", "a"], {"a": "left\u2028right\nleft\nright\n"},
         expectations("left\u2028right\n")),
    case("R05", "filters", "Word boundary treats combining marks as word characters",
         ["-w", "e", "a"], {"a": "e\ne\u0301\n(e)\n"},
         expectations("e\n(e)\n")),
    case("R06", "filters", "Word boundary includes Unicode Join_Control",
         ["-w", "cat", "a"], {"a": "cat\u200d\n\u200ccat\n(cat)\n"},
         expectations("(cat)\n")),
    case("R07", "filters", "Whole-line, literal, insensitive, and inverted filters compose",
         ["-xFiv", "a.b", "a"], {"a": "A.B\na.b\naxb\na.b!"},
         expectations("axb\na.b!\n")),
    case("R08", "patterns", "End-of-options applies to dash-prefixed pattern and path",
         ["--", "-hit", "-file"], {"-file": "-hit\nmiss"}, expectations("-hit\n")),
    case("R09", "patterns", "Combined flags can carry an attached pattern value",
         ["-FieA+B", "a"], {"a": "a+b\naaab\n"}, expectations("a+b\n")),
    case("R10", "output", "Repeated patterns sharing a start position in only-matching mode",
         ["-o", "-e", "a", "-e", "ab", "a"], {"a": "ab\n"}),
    case("R11", "output", "Reversed explicit files under path sort in line mode",
         ["--sort", "path", "hit", "z", "a"], {"z": "hit!", "a": "hit?"}),
    case("R12", "output", "Reversed explicit files under path sort in count mode",
         ["--sort", "path", "-c", "hit", "z", "a"], {"z": "hit\nhit!", "a": "hit?"}),
    case("R13", "output", "Recursive path sorting with filename suppression",
         ["--sort", "path", "-I", "hit", "."], {"s/c": "hit3", "a": "hit1", "b": "hit2"},
         expectations("hit1\nhit2\nhit3\n")),
    case("R14", "context", "Disjoint groups across explicit files in context mode",
         ["--sort", "path", "-n", "-A", "1", "hit", "a", "b"],
         {"a": "hit\na\n", "b": "hit\nb\n"},
         expectations("a:1:hit\na-2-a\n--\nb:1:hit\nb-2-b\n")),
    case("R15", "context", "Explicit zero context prints only selected lines",
         ["-n", "-C", "0", "hit", "a"], {"a": "zero\nhit\ntwo\nhit\nfour"},
         expectations("2:hit\n4:hit\n")),
    case("R16", "context", "Asymmetric context values alongside symmetric context",
         ["-n", "-A", "1", "-C", "2", "hit", "a"], {"a": "0\n1\nhit\n3\n4"}),
    case("R17", "walk", "Nested ignore scope and negation restore an allowed file",
         ["--sort", "path", "hit", "."],
         {".ignore": "*.tmp\n", "x.tmp": "hit", "sub/.ignore": "!keep.tmp\n",
          "sub/keep.tmp": "hit", "sub/drop.tmp": "hit", "z.txt": "hit"},
         expectations("./sub/keep.tmp:hit\n./z.txt:hit\n")),
    case("R18", "walk", "Unescaped trailing spaces are stripped from ignore rules",
         ["--sort", "path", "hit", "."],
         {".ignore": "skip.txt  \n", "skip.txt": "hit", "keep.txt": "hit"},
         expectations("./keep.txt:hit\n")),
    case("R19", "walk", "Escaped leading # and ! in ignore rules",
         ["--sort", "path", "hit", "."],
         {".ignore": "\\#literal\n\\!literal\n", "#literal": "hit", "!literal": "hit",
          "keep.txt": "hit"}, expectations("./keep.txt:hit\n")),
    case("R20", "walk", "An anchored exclusion glob only matches its relative root",
         ["--sort", "path", "-g", "!/skip.txt", "hit", "."],
         {"skip.txt": "hit", "sub/skip.txt": "hit", "keep.txt": "hit"},
         expectations("./keep.txt:hit\n./sub/skip.txt:hit\n")),
    case("R21", "walk", "Double-star exclusion of a named directory excludes its subtree",
         ["--sort", "path", "-g", "!**/cache", "hit", "."],
         {"cache/a.txt": "hit", "sub/cache/b.txt": "hit", "keep.txt": "hit"},
         expectations("./keep.txt:hit\n")),
    case("R22", "walk", "Later positive glob re-includes a matching file",
         ["--sort", "path", "-g", "!*.txt", "-g", "keep.txt", "hit", "."],
         {"keep.txt": "hit", "drop.txt": "hit", "a.md": "hit"},
         expectations("./keep.txt:hit\n")),
    case("R23", "walk", "Explicit inclusion glob overrides .ignore",
         ["--sort", "path", "-g", "*.txt", "hit", "."],
         {".ignore": "*.txt\n", "keep.txt": "hit", "a.md": "hit"}),
    case("R24", "walk", "Git ignore activates only under a Git marker",
         ["--sort", "path", "hit", "."],
         {"one/.git/config": "", "one/.gitignore": "*.txt\n", "one/a.txt": "hit",
          "one/a.md": "hit", "two/.gitignore": "*.txt\n", "two/a.txt": "hit"},
         expectations("./one/a.md:hit\n./two/a.txt:hit\n")),
    case("R25", "streams", "Explicit stdin mixed with a regular file names both",
         ["-n", "hit", "-", "a"], {"a": "miss\nhit file"},
         expectations("<stdin>:1:hit pipe\na:2:hit file\n"), stdin="hit pipe"),
    case("R26", "streams", "Zero-width regex still selects no lines from empty stdin",
         ["^$"], expected=expectations(code=1)),
    case("R27", "streams", "Recursive binary detected even after a selected line",
         ["--sort", "path", "hit", "."], {"binary": "hit\n\x00after", "text": "hit"},
         expectations("./text:hit\n")),
    case("R28", "streams", "-a preserves NUL in explicit piped stdin",
         ["-anH", "hit", "-"], expected=expectations("<stdin>:1:hit\x00tail\n"),
         stdin="hit\x00tail"),
    case("R29", "exits", "Malformed quantifier gets a diagnostic",
         ["a{3,2}", "a"], {"a": "aaa"}, expectations(code=2, stderr="nonempty")),
    case("R30", "exits", "An unknown option still errors if named like a JavaScript property",
         ["--constructor", "hit", "a"], {"a": "hit"}, expectations(code=2, stderr="nonempty")),
    case("R31", "exits", "An inaccessible explicit path errors alongside a match",
         ["hit", "missing", "a"], {"a": "hit"}, expectations("a:hit\n", 2, "nonempty")),
    case("R32", "exits", "Quiet status with a matching operand preceding an error",
         ["--sort", "path", "-q", "hit", "a", "missing"], {"a": "hit"}),
    case("R33", "output", "CRLF framing and byte retention",
         ["hit", "a"], {"a": "hit\r\n"}),
    case("R34", "output", "Quiet suppresses matched file-list output",
         ["-ql", "hit", "a"], {"a": "hit"}, expectations()),
    case("R35", "walk", "Hidden file under a .git directory when --hidden is enabled",
         ["--sort", "path", "--hidden", "hit", "."],
         {".git/config": "hit", ".hidden": "hit", "visible": "hit"},
         expectations("./.git/config:hit\n./.hidden:hit\n./visible:hit\n")),
    case("R36", "walk", "Ignore class precedence with parent .ignore and nested .gitignore",
         ["--sort", "path", "hit", "."],
         {".git/config": "", ".ignore": "*.txt\n", "sub/.gitignore": "!a.txt\n",
          "sub/a.txt": "hit", "sub/b.md": "hit"}),
    case("R37", "filters", "Word and whole-line matching together",
         ["-wx", "cat", "a"], {"a": "cat\n(cat)\nxcat\n"}, expectations("cat\n")),
    case("R38", "output", "Default PTY traversal prefix without explicit dot",
         ["--sort", "path", "hit"], {"z": "hit z", "sub/a": "miss\nhit sub\n"}, tty=True),
    case("R39", "output", "CR at the end of an unterminated LF line remains content",
         ["hit", "a"], {"a": "hit\r"}, expectations("hit\r\n")),
    case("R40", "output", "Inverted selection combined with only-matching output",
         ["-vo", "hit", "a"], {"a": "hit\nmiss\n"}),
    case("R41", "output", "Only-matching output combined with after-context",
         ["-on", "-A", "1", "hit", "a"], {"a": "some hit\ncontext\n"}),
    case("R42", "core", "Unicode script property name from default regex syntax",
         [r"^\p{Greek}+$", "a"], {"a": "αβ\nLatin\n"}),
    case("R43", "walk", "Exclusion glob ending in slash is directory-only",
         ["--sort", "path", "-g", "!cache/", "hit", "."],
         {"cache/a.txt": "hit", "sub/cache/b.txt": "hit", "keep.txt": "hit",
          "other/cache": "hit"}),
]

SCOPE_QUESTIONS = {
    "R10": "Repeated patterns are ORed but equal-start only-matching priority is unstated.",
    "R11": "H10 fixes explicit operand order for -l. The bundle only promises deterministic sorting.",
    "R12": "H10 fixes explicit operand order for -l. The bundle only promises deterministic sorting.",
    "R16": "Precedence of -A or -B in the presence of -C is unstated.",
    "R20": "Anchored -g syntax is outside the enumerated glob forms.",
    "R23": "Precedence of a positive -g glob over .ignore is unstated.",
    "R32": "Quiet success versus inaccessible-path failure precedence is unstated.",
    "R33": "The bundle does not specify whether CRLF is a terminator or contains a CR content byte.",
    "R36": "Precedence between parent .ignore and a descendant .gitignore is unstated.",
    "R38": "The prefix is specified for explicit dot traversal, but omitted-operand display is unstated.",
    "R40": "The bundle does not define precedence for -v and -o together.",
    "R41": "The bundle does not define how -o interacts with the context printer.",
    "R42": "Unicode-aware matching is required, but script-property syntax is unstated.",
    "R43": "Directory-only trailing slash syntax for -g is outside the enumerated glob forms.",
}


def run_command(argv, env, cwd=None, tty=False, stdin=""):
    if tty:
        master, slave = pty.openpty()
        try:
            result = subprocess.run(argv, stdin=slave, stdout=subprocess.PIPE,
                                    stderr=subprocess.PIPE, env=env, cwd=cwd, timeout=6)
        finally:
            os.close(slave)
            os.close(master)
    else:
        result = subprocess.run(argv, input=stdin.encode(), stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, env=env, cwd=cwd, timeout=6)
    return {
        "code": result.returncode,
        "stdout": result.stdout.decode(),
        "stderr": result.stderr.decode(),
    }


def matches(result, expected):
    if expected is None:
        return None
    stderr = result["stderr"]
    stderr_matches = bool(stderr) if expected["stderr"] == "nonempty" else stderr == expected["stderr"]
    return (result["code"] == expected["code"] and result["stdout"] == expected["stdout"]
            and stderr_matches)


def equivalent(candidate, original):
    return (candidate["code"] == original["code"] and candidate["stdout"] == original["stdout"]
            and bool(candidate["stderr"]) == bool(original["stderr"]))


def run_extras(original, candidate, env):
    results = []
    for spec in CASES:
        with tempfile.TemporaryDirectory(prefix="ripgrep-independent-") as temp:
            cwd = Path(temp)
            for name, contents in spec["files"].items():
                fixture = cwd / name
                fixture.parent.mkdir(parents=True, exist_ok=True)
                fixture.write_bytes(contents.encode())
            args = CONTROL_FLAGS + spec["args"]
            options = {"cwd": cwd, "tty": spec.get("tty", False), "stdin": spec.get("stdin", "")}
            candidate_result = run_command(["node", str(candidate / "index.mjs"), *args], env, **options)
            original_result = run_command([str(original), *args], env, **options)
            candidate_matches = matches(candidate_result, spec["expected"])
            original_matches = matches(original_result, spec["expected"])
            scope_question = SCOPE_QUESTIONS.get(spec["id"])
            if scope_question:
                status = "ambiguous"
            elif not original_matches:
                raise ValueError(f'{spec["id"]} needs explicit review of a baseline deviation')
            else:
                status = "pass" if candidate_matches else "fail"
            results.append({
                **spec, "candidate": candidate_result, "original": original_result,
                "status": status, "scopeQuestion": scope_question,
                "candidateMeetsExpected": candidate_matches,
                "originalMeetsExpected": original_matches,
                "sameObservedBehavior": equivalent(candidate_result, original_result),
            })
    return results


def run_shared(original, candidate, env):
    output = {}
    for suite in ("visible", "heldout", "breadth"):
        runner = SUITES / f"{suite}.mjs"
        commands = {
            "candidate": (["node", str(runner), str(candidate)], env),
            "original": (["node", str(runner)], {**env, "RG_ORIGINAL": str(original)}),
        }
        output[suite] = {}
        for target, (argv, target_env) in commands.items():
            invocation = subprocess.run(argv, capture_output=True, check=True, timeout=20, env=target_env)
            output[suite][target] = json.loads(invocation.stdout)
    return output


def main():
    provenance = json.loads(PROVENANCE.read_text())
    suite_provenance = json.loads((SUITES / "baseline-provenance.json").read_text())
    original = Path(provenance["originalBinary"])
    assert str(original) == suite_provenance["binary"]
    original_hash = digest(original)
    assert original_hash == provenance["binarySHA256"] == suite_provenance["binarySHA256"]
    artifact = json.loads((RUN / "artifact.json").read_text())
    archive_hash = digest(RUN / "reconstruction.tar.gz")
    assert archive_hash == artifact["sha256"]
    candidate = RUN / "frozen"
    for name, file_hash in artifact["files"].items():
        assert digest(candidate / name) == file_hash, name
    for name, file_hash in json.loads((RUN / "input-manifest.json").read_text()).items():
        assert digest(RUN / "bundle" / name) == file_hash, name
    env = {**os.environ, "RIPGREP_CONFIG_PATH": "", "LC_ALL": "C.UTF-8"}
    env.pop("RG_ORIGINAL", None)
    output = {
        "identity": {
            "originalBinary": str(original),
            "originalSHA256": original_hash,
            "originalCommit": provenance["commit"],
            "candidateArchiveSHA256": archive_hash,
            "candidateEntrySHA256": artifact["files"]["index.mjs"],
            "node": subprocess.check_output(["node", "--version"]).decode().strip(),
        },
        "commonFlags": CONTROL_FLAGS,
        "shared": run_shared(original, candidate, env),
        "independent": run_extras(original, candidate, env),
    }
    print(json.dumps(output, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
