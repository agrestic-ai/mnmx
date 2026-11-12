"""Verify SAVE durability using a copy taken while the source server is live."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parents[4] / "suites-v4" / "redis"))
from independent import Evidence, OK, Server, array, bulk, integer, simple


def run(target, path):
    evidence = Evidence()
    with tempfile.TemporaryDirectory(prefix="redis-save-ack-") as directory:
        base = Path(directory)
        live, saved = base / "live", base / "saved"
        live.mkdir()
        source = Server(target, path, str(live))
        restored = None
        try:
            client = source.connect()
            a, b = b"\x00\xfe\r\n", b"\x00\xff\r\n"
            h, l, s = (prefix + a for prefix in (b"h", b"l", b"s"))
            replies = client.pipeline([
                ("SET", a, b), ("HSET", h, a, b, b, a),
                ("RPUSH", l, a, b"", b), ("SADD", s, a, b),
                ("SET", "remove", b), ("DEL", "remove"), ("SAVE",),
            ])
            evidence.record("All writes, deletion and SAVE were acknowledged",
                            [OK, integer(2), integer(3), integer(2), OK, integer(1), OK], replies)

            shutil.copytree(live, saved)
            persisted_files = {
                file.relative_to(saved).as_posix(): hashlib.sha256(file.read_bytes()).hexdigest()
                for file in saved.rglob("*") if file.is_file()
            }
            evidence.record("The data directory contains durable files at the SAVE reply",
                            "one or more files", persisted_files, bool(persisted_files))
            evidence.record("The live server accepts an overwrite and a deletion after the copy",
                            [OK, integer(1)], client.pipeline([("SET", a, a), ("DEL", h)]))

            restored = Server(target, path, str(saved))
            observed = restored.connect().pipeline([
                ("GET", a), ("HGET", h, a), ("HGET", h, b), ("LRANGE", l, 0, -1),
                ("SMEMBERS", s), ("TYPE", "remove"),
            ])
            if observed[4][0] == "*" and observed[4][1] is not None:
                observed[4][1].sort(key=str)
            expected = [bulk(b), bulk(b), bulk(a), array(bulk(a), bulk(b""), bulk(b)),
                        array(bulk(a), bulk(b)), simple("none")]
            evidence.record("The copied directory restores all four saved types and the deletion",
                            expected, observed)
            evidence.record("The source process is still alive", True, source.process.poll() is None)
        finally:
            if restored:
                restored.stop()
            source.stop()
    return evidence.checks


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("target", choices=["candidate", "original"])
    parser.add_argument("path", type=Path)
    args = parser.parse_args()
    trials = []
    for number in range(1, 3):
        try:
            checks = run(args.target, args.path.resolve())
        except Exception as error:
            trials.append({"trial": number, "status": "infrastructure", "error": repr(error)})
        else:
            trials.append({"trial": number, "status": "pass" if all(c["pass"] for c in checks) else "fail",
                           "checks": checks})
    print(json.dumps({"target": args.target, "path": str(args.path.resolve()), "trials": trials}, indent=2))


if __name__ == "__main__":
    main()
