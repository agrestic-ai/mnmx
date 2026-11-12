"""Extra replay probes through the scoped Redis RESP2 launch contract."""

import importlib.util
from pathlib import Path
import sys


def load_harness():
    root = Path(__file__).resolve().parents[4]
    path = root / "suites-v3" / "redis" / "independent.py"
    spec = importlib.util.spec_from_file_location("redis_resp_harness", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


resp = load_harness()


def binary_watch_identity(server, evidence):
    key, alias = b"\x80\x00\r\n", b"\x81\x00\r\n"
    watcher, writer = server.connect(), server.connect()
    evidence.record("Distinct binary keys receive distinct values",
                    [resp.OK, resp.array(resp.bulk("left"), resp.bulk("right"))],
                    writer.pipeline([("MSET", key, "left", alias, "right"),
                                     ("MGET", key, alias)]))
    evidence.record("Track only the watched binary key",
                    [resp.OK, resp.OK, resp.QUEUED],
                    watcher.pipeline([("WATCH", key), ("MULTI",), ("GET", key)]))
    evidence.record("Writing a distinct key succeeds", resp.OK,
                    writer.cmd("SET", alias, "updated"))
    evidence.record("Writing a distinct key does not abort EXEC",
                    resp.array(resp.bulk("left")), watcher.cmd("EXEC"))

    evidence.record("Queue a write with an exact binary watch",
                    [resp.OK, resp.OK, resp.QUEUED],
                    watcher.pipeline([("WATCH", key), ("MULTI",),
                                      ("SET", "abort-marker", "bad")]))
    evidence.record("The exact watched key is removed", resp.integer(1),
                    writer.cmd("DEL", key))
    evidence.record("Deleting the watched key aborts EXEC and preserves the other key",
                    [resp.NULL_ARRAY, resp.bulk(None), resp.bulk("updated")],
                    watcher.pipeline([("EXEC",), ("GET", "abort-marker"), ("GET", alias)]))


def conditional_watch(server, evidence):
    watcher, writer = server.connect(), server.connect()
    evidence.record("Install and watch a live value",
                    [resp.OK, resp.OK, resp.OK, resp.QUEUED],
                    watcher.pipeline([("SET", "key", "before", "PX", 10000),
                                      ("WATCH", "key"), ("MULTI",), ("GET", "key")]))
    evidence.record("Rejected SET NX leaves the watched key untouched", resp.bulk(None),
                    writer.cmd("SET", "key", "rejected", "NX", "PX", 1))
    evidence.record("The rejected write does not abort EXEC",
                    resp.array(resp.bulk("before")), watcher.cmd("EXEC"))
    evidence.ttl("The rejected write preserves the original deadline",
                 writer.cmd("PTTL", "key"), 5000, 10000)
    evidence.record("Watch the live value again",
                    [resp.OK, resp.OK, resp.QUEUED],
                    watcher.pipeline([("WATCH", "key"), ("MULTI",),
                                      ("SET", "abort-marker", "bad")]))
    evidence.record("Successful PERSIST removes the deadline", resp.integer(1),
                    writer.cmd("PERSIST", "key"))
    evidence.record("The deadline change aborts EXEC",
                    [resp.NULL_ARRAY, resp.bulk(None), resp.integer(-1)],
                    watcher.pipeline([("EXEC",), ("GET", "abort-marker"), ("PTTL", "key")]))


def save_large_deadlines(server, evidence):
    client = server.connect()
    duration = resp.LARGE_DURATION
    px, pexpire = b"key\xff", b"key\xfe"
    evidence.record("Set independent large deadlines and durably save them",
                    [resp.OK, resp.OK, resp.integer(1), resp.OK],
                    client.pipeline([("SET", px, b"\x00\r\n", "PX", duration),
                                     ("SET", pexpire, "value"),
                                     ("PEXPIRE", pexpire, duration), ("SAVE",)]))
    before = client.pipeline([("PTTL", px), ("PTTL", pexpire)])
    stop = server.stop()
    evidence.record("SIGTERM exits normally after SAVE", (0, False),
                    (stop["returnCode"], stop["timedOut"]))
    server.start()
    client = server.connect()
    evidence.record("Both values survive a clean restart",
                    resp.array(resp.bulk(b"\x00\r\n"), resp.bulk("value")),
                    client.cmd("MGET", px, pexpire))
    after = client.pipeline([("PTTL", px), ("PTTL", pexpire)])
    for label, old, new in zip(("SET PX", "PEXPIRE"), before, after):
        evidence.ttl(f"{label} has an exact deadline before restart", old,
                     duration - 10000, duration)
        upper_bound = min(old[1], duration) if old[0] == ":" else duration
        evidence.ttl(f"{label} remains a positive exact integer after restart", new,
                     duration - 10000, upper_bound)


resp.CASES = [
    ("extra-redis-binary-watch", ["wire", "strings", "atomic-durable"], binary_watch_identity),
    ("extra-redis-conditional-watch", ["strings", "expiry", "atomic-durable"], conditional_watch),
    ("extra-redis-save-large-deadlines", ["expiry", "atomic-durable"], save_large_deadlines),
]


def save_in_multi(server, evidence):
    client = server.connect()
    observed = client.pipeline([("MULTI",), ("SET", "key", "value"), ("SAVE",),
                                ("EXEC",), ("GET", "key")])
    evidence.record("SAVE issued within MULTI", "scope observation", observed, True)


def unsaved_shutdown(server, evidence):
    client = server.connect()
    setup = client.pipeline([("SET", "key", "saved"), ("SAVE",),
                             ("SET", "key", "after-save")])
    evidence.record("Make a change after the last SAVE", [resp.OK] * 3, setup)
    stop = server.stop()
    evidence.record("SIGTERM exits normally", (0, False),
                    (stop["returnCode"], stop["timedOut"]))
    server.start()
    observed = server.connect().cmd("GET", "key")
    evidence.record("Value after shutdown with unsaved changes", "scope observation",
                    observed, True)


if __name__ == "__main__":
    if "--scope" in sys.argv:
        sys.argv.remove("--scope")
        resp.CASES = [
            ("scope-redis-save-inside-multi", ["atomic-durable"], save_in_multi),
            ("scope-redis-unsaved-shutdown", ["atomic-durable"], unsaved_shutdown),
        ]
    resp.main()
