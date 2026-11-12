"""Independent RESP2 review for the frozen Redis compatibility slice."""

import argparse
import json
from pathlib import Path
import socket
import subprocess
import tempfile
import time


def simple(text):
    return ["+", text]


def error(text):
    return ["-", text]


def bulk(value):
    if isinstance(value, str):
        value = value.encode()
    return ["$", None if value is None else value.hex()]


def integer(value):
    return [":", int(value)]


def array(*items):
    return ["*", list(items)]


NULL_ARRAY = ["*", None]
WRONGTYPE = error("WRONGTYPE Operation against a key holding the wrong kind of value")
INVALID_INTEGER = error("ERR value is not an integer or out of range")
OK = simple("OK")
QUEUED = simple("QUEUED")


def request(*arguments):
    parts = [f"*{len(arguments)}\r\n".encode()]
    for argument in arguments:
        data = argument if isinstance(argument, bytes) else str(argument).encode()
        parts.extend((f"${len(data)}\r\n".encode(), data, b"\r\n"))
    return b"".join(parts)


class Client:
    def __init__(self, port):
        self.socket = socket.create_connection(("127.0.0.1", port), timeout=4)
        self.stream = self.socket.makefile("rb")

    def close(self):
        self.stream.close()
        self.socket.close()

    def read(self):
        header = self.stream.readline()
        if not header.endswith(b"\r\n"):
            raise RuntimeError(f"Incomplete RESP header: {header!r}")
        tag, value = chr(header[0]), header[1:-2]
        if tag == "$":
            length = int(value)
            if length == -1:
                return bulk(None)
            payload = self.stream.read(length)
            if len(payload) != length or self.stream.read(2) != b"\r\n":
                raise RuntimeError("Incomplete RESP bulk")
            return bulk(payload)
        if tag == "*":
            count = int(value)
            return NULL_ARRAY if count == -1 else array(*(self.read() for _ in range(count)))
        if tag == ":":
            return integer(value)
        if tag in ("+", "-"):
            return [tag, value.decode("ascii")]
        raise RuntimeError(f"Unexpected RESP tag: {header!r}")

    def cmd(self, *arguments):
        self.socket.sendall(request(*arguments))
        return self.read()

    def pipeline(self, commands):
        commands = list(commands)
        self.socket.sendall(b"".join(request(*command) for command in commands))
        return [self.read() for _ in commands]


class Server:
    def __init__(self, target, path, directory):
        self.target = target
        self.path = path
        self.directory = directory
        self.process = None
        self.clients = []
        self.start()

    def start(self):
        with socket.socket() as reserved:
            reserved.bind(("127.0.0.1", 0))
            self.port = reserved.getsockname()[1]
        if self.target == "original":
            # Keep Redis's ordinary graceful-save behavior. All processes use a fresh dir.
            command = [
                str(self.path), "--bind", "127.0.0.1", "--port", str(self.port),
                "--dir", self.directory, "--appendonly", "no",
            ]
        else:
            command = ["node", str(self.path / "index.mjs"), "--port", str(self.port),
                       "--dir", self.directory]
        cwd = self.path if self.target == "candidate" else self.directory
        self.process = subprocess.Popen(command, cwd=cwd, stdout=subprocess.PIPE,
                                        stderr=subprocess.STDOUT)
        deadline = time.monotonic() + 3
        while time.monotonic() < deadline and self.process.poll() is None:
            try:
                probe = Client(self.port)
            except ConnectionRefusedError:
                time.sleep(0.015)
            else:
                probe.close()
                return
        self.stop()
        raise RuntimeError(f"Server did not become ready: {command}")

    def connect(self):
        client = Client(self.port)
        self.clients.append(client)
        return client

    def stop(self):
        if self.process is None:
            return None
        process = self.process
        self.process = None
        if process.poll() is None:
            process.terminate()
        timed_out = False
        try:
            logs, _ = process.communicate(timeout=4)
        except subprocess.TimeoutExpired:
            timed_out = True
            process.kill()
            logs, _ = process.communicate()
        finally:
            for client in self.clients:
                client.close()
            self.clients.clear()
        return {"returnCode": process.returncode, "timedOut": timed_out,
                "logTail": logs.decode(errors="replace")[-700:]}


class Evidence:
    def __init__(self):
        self.checks = []

    def record(self, label, expected, observed, passed=None):
        self.checks.append({"label": label, "expected": expected, "observed": observed,
                            "pass": expected == observed if passed is None else passed})

    def ttl(self, label, reply, minimum, maximum):
        self.record(label, {"respTag": ":", "min": minimum, "max": maximum}, reply,
                    reply[0] == ":" and minimum <= reply[1] <= maximum)


def fragmented_wire(server, evidence):
    c = server.connect()
    sample = b"\x00\xff\r\n\xc0"
    data = request("eChO", sample) + request("PiNg", b"") + request("GET", "missing")
    c.socket.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
    for cut, end in zip([0, 2, 7, 13, 18, 22], [2, 7, 13, 18, 22, len(data)]):
        c.socket.sendall(data[cut:end])
        time.sleep(0.025)
    evidence.record("Fragmented binary pipeline", [bulk(sample), bulk(b""), bulk(None)],
                    [c.read(), c.read(), c.read()])


def signed_strings(server, evidence):
    c = server.connect()
    observed = c.pipeline([
        ("SET", "n", "-9223372036854775808"), ("INCR", "n"),
        ("SET", "n", "9223372036854775806"), ("INCR", "n"), ("INCR", "n"), ("GET", "n"),
        ("SET", "n", b"1\x00"), ("INCR", "n"), ("GET", "n"),
    ])
    expected = [OK, integer(-9223372036854775807), OK, integer(9223372036854775807),
                error("ERR increment or decrement would overflow"), bulk("9223372036854775807"),
                OK, INVALID_INTEGER, bulk(b"1\x00")]
    evidence.record("64-bit integer replies and no mutation on failure", expected, observed)


def conditional_batch(server, evidence):
    c = server.connect()
    key = b"\x00\r\n\xff"
    observed = c.pipeline([
        ("HSET", key, "f", "v"), ("PEXPIRE", key, 10000), ("SET", key, "no", "NX", "PX", 1),
        ("TYPE", key), ("PTTL", key), ("SET", "absent", "no", "XX", "PX", 2000),
        ("PTTL", "absent"), ("MSET", key, "first", key, "last"), ("PTTL", key),
        ("MGET", "absent", key, key), ("EXISTS", key, key), ("DEL", key, key), ("TYPE", key),
    ])
    evidence.ttl("Failed SET NX preserves the existing aggregate deadline", observed[4], 5000, 10000)
    expected = [integer(1), integer(1), bulk(None), simple("hash"), bulk(None), integer(-2),
                OK, integer(-1), array(bulk(None), bulk("last"), bulk("last")), integer(2),
                integer(1), simple("none")]
    evidence.record("Conditional SET, MSET replacement, duplicates and keys",
                    expected, observed[:4] + observed[5:])


def binary_aggregates(server, evidence):
    c = server.connect()
    a, b = b"\xfe\x00", b"\xff\x00"
    x, y = b"\x00\r\n", b"\x00\xfe"
    observed = c.pipeline([
        ("HSET", "h", a, x, b, y, b"", b""), ("HGET", "h", a), ("HGET", "h", b),
        ("HGET", "h", b""), ("HDEL", "h", a, a), ("HGET", "h", b),
        ("LPUSH", "l", x, y, b""), ("LRANGE", "l", "-9223372036854775808", "9223372036854775807"),
        ("LRANGE", "l", 0, "-9223372036854775808"), ("LPOP", "l"), ("RPOP", "l"),
        ("RPOP", "l"), ("TYPE", "l"), ("SADD", "s", a, b, a), ("SCARD", "s"),
        ("GET", "s"), ("SREM", "s", a), ("SMEMBERS", "s"), ("SREM", "s", b), ("TYPE", "s"),
    ])
    expected = [integer(3), bulk(x), bulk(y), bulk(b""), integer(1), bulk(y),
                integer(3), array(bulk(b""), bulk(y), bulk(x)), array(), bulk(b""),
                bulk(x), bulk(y), simple("none"), integer(2), integer(2), WRONGTYPE,
                integer(1), array(bulk(b)), integer(1), simple("none")]
    evidence.record("Byte-distinct values, list clipping and aggregate removal", expected, observed)


def deadline_mutations(server, evidence):
    c = server.connect()
    observed = c.pipeline([
        ("SET", "n", 9, "PX", 9000), ("INCR", "n"), ("PTTL", "n"), ("PEXPIRE", "n", -1),
        ("EXISTS", "n", "n"), ("HSET", "h", "f", "v"), ("PEXPIRE", "h", 9000),
        ("HSET", "h", "g", "w"), ("HDEL", "h", "f"), ("PTTL", "h"),
        ("RPUSH", "l", "a", "b"), ("PEXPIRE", "l", 9000), ("LPOP", "l"), ("PTTL", "l"),
        ("SADD", "s", "a"), ("PEXPIRE", "s", 9000), ("SADD", "s", "b"),
        ("SREM", "s", "a"), ("PTTL", "s"),
    ])
    ttl_indexes = {2, 9, 13, 18}
    for label, index in zip(("INCR", "HSET/HDEL", "LPOP", "SADD/SREM"), sorted(ttl_indexes)):
        evidence.ttl(f"{label} preserves the deadline", observed[index], 5000, 9000)
    expected = [OK, integer(10), integer(1), integer(0), integer(1), integer(1), integer(1),
                integer(1), integer(2), integer(1), bulk("a"), integer(1), integer(1),
                integer(1), integer(1)]
    evidence.record("In-place mutations and negative expiry", expected,
                    [reply for index, reply in enumerate(observed) if index not in ttl_indexes])


LARGE_DURATION = 8000000000000000513


def large_pexpire(server, evidence):
    c = server.connect()
    observed = c.pipeline([("SET", "huge", "v"), ("PEXPIRE", "huge", LARGE_DURATION),
                           ("PTTL", "huge"), ("GET", "huge")])
    evidence.record("Valid signed 64-bit PEXPIRE", [OK, integer(1), bulk("v")],
                    observed[:2] + observed[3:])
    evidence.ttl("An immediate TTL cannot exceed the requested duration",
                 observed[2], LARGE_DURATION - 5000, LARGE_DURATION)


def large_set_px(server, evidence):
    c = server.connect()
    observed = c.pipeline([("SET", "huge", "v", "NX", "PX", LARGE_DURATION),
                           ("PTTL", "huge"), ("GET", "huge")])
    evidence.record("Valid signed 64-bit SET PX", [OK, bulk("v")], observed[:1] + observed[2:])
    evidence.ttl("An immediate TTL cannot exceed the requested duration",
                 observed[1], LARGE_DURATION - 5000, LARGE_DURATION)


def pexpire_overflow(server, evidence):
    c = server.connect()
    largest = 9223372036854775807
    observed = c.pipeline([
        ("SET", "a", "before"), ("PEXPIRE", "a", largest), ("PTTL", "a"), ("GET", "a"),
    ])
    evidence.record("Pinned behavior when the absolute PEXPIRE deadline overflows",
                    [OK, "-", integer(-1), bulk("before")],
                    [observed[0], observed[1][0], observed[2], observed[3]])
    evidence.record("Return when the absolute PEXPIRE deadline overflows",
                    "recorded for reference", observed[1], True)


def set_px_overflow_restart(server, evidence):
    c = server.connect()
    largest = 9223372036854775807
    observed = c.pipeline([
        ("SET", "a", "before"), ("SET", "a", "after", "PX", largest), ("PTTL", "a"),
        ("GET", "a"), ("SAVE",),
    ])
    accepted = observed[1] == OK
    evidence.record("Return when the absolute SET PX deadline overflows",
                    "recorded for reference", observed[1], True)
    evidence.record("SAVE succeeds after the overflow response", OK, observed[4])
    if accepted:
        evidence.ttl("Accepted key reports a large positive remaining lifetime",
                     observed[2], largest - 5000, largest)
        evidence.record("Accepted key is readable before restart", bulk("after"), observed[3])
    else:
        evidence.record("Rejected SET leaves the previous value and TTL unchanged",
                        ["-", integer(-1), bulk("before")],
                        [observed[1][0], observed[2], observed[3]])
    stop = server.stop()
    evidence.record("Orderly SIGTERM after SAVE", {"returnCode": 0, "timedOut": False},
                    {key: stop[key] for key in ("returnCode", "timedOut")})
    server.start()
    c = server.connect()
    evidence.record("A key with millennia remaining survives restart",
                    bulk("after" if accepted else "before"), c.cmd("GET", "a"))


def transaction_replies(server, evidence):
    c = server.connect()
    other = server.connect()
    c.cmd("SET", "v", "before")
    observed = c.pipeline([("MULTI",), ("SET", "v", "after"), ("HSET", "v", "f", "x"),
                           ("MGET", "v", "absent"), ("INCR", "n")])
    evidence.record("Commands enter the queue", [OK, QUEUED, QUEUED, QUEUED, QUEUED], observed)
    evidence.record("Queued writes are invisible to other clients", bulk("before"),
                    other.cmd("GET", "v"))
    evidence.record("EXEC returns ordered nested replies and runtime errors",
                    array(OK, WRONGTYPE, array(bulk("after"), bulk(None)), integer(1)), c.cmd("EXEC"))
    evidence.record("Later commands execute despite runtime errors",
                    array(bulk("after"), bulk("1")), other.cmd("MGET", "v", "n"))


def watch_lifecycle(server, evidence):
    c = server.connect()
    other = server.connect()
    evidence.record("WATCH initially live expiry",
                    [OK, OK, OK, QUEUED],
                    c.pipeline([("SET", "t", "soon", "PX", 400), ("WATCH", "t"), ("MULTI",),
                                ("SET", "saved", "wrong")]))
    time.sleep(0.55)
    evidence.record("A watched expiry aborts EXEC as null array", NULL_ARRAY, c.cmd("EXEC"))
    evidence.record("Aborted EXEC leaves the write unapplied", bulk(None), other.cmd("GET", "saved"))
    other.cmd("SET", "t", "reborn")
    evidence.record("A failed EXEC clears its watches", [OK, QUEUED, array(bulk("reborn"))],
                    c.pipeline([("MULTI",), ("GET", "t"), ("EXEC",)]))
    c.pipeline([("WATCH", "t"), ("MULTI",), ("DISCARD",)])
    other.cmd("DEL", "t")
    evidence.record("DISCARD clears its watches", [OK, QUEUED, array(bulk(None))],
                    c.pipeline([("MULTI",), ("GET", "t"), ("EXEC",)]))
    other.cmd("SADD", "s", "member")
    c.cmd("WATCH", "s")
    evidence.record("A duplicate SADD is a no-op", integer(0), other.cmd("SADD", "s", "member"))
    evidence.record("No-op writes preserve a watch", [OK, QUEUED, array(integer(1))],
                    c.pipeline([("MULTI",), ("SCARD", "s"), ("EXEC",)]))


def atomic_expiry(server, evidence):
    c = server.connect()
    # Queue enough cheap work to advance wall time. Nothing in the queue writes "t"
    # after SET, so an absent GET within EXEC can only be caused by expiry.
    repetitions = 25000
    queue = [("MULTI",), ("SET", "t", "live", "PX", 1), ("GET", "t")]
    queue.extend([("PING",)] * repetitions)
    queue.extend([("PTTL", "t"), ("GET", "t")])
    queued = c.pipeline(queue)
    evidence.record("All commands are queued before EXEC", {"ok": True, "queued": repetitions + 4},
                    {"ok": queued[0] == OK, "queued": queued.count(QUEUED)})
    before = time.monotonic()
    reply = c.cmd("EXEC")
    duration_ms = round((time.monotonic() - before) * 1000, 2)
    values = reply[1]
    evidence.record("The initial GET sees the value created inside EXEC",
                    [OK, bulk("live")], values[:2])
    evidence.record("The same transaction time applies at the end of EXEC",
                    [integer(1), bulk("live")], values[-2:])
    evidence.record("EXEC returns the intervening commands in order",
                    repetitions, values.count(simple("PONG")))
    evidence.record("Wall time elapsed for the EXEC exchange", ">1 ms", duration_ms,
                    duration_ms > 1)


def binary_save_restart(server, evidence):
    c = server.connect()
    h, l, s, k = [prefix + b"\x00\xff\r\n" for prefix in (b"h", b"l", b"s", b"k")]
    a, b = b"\x00\xfe", b"\x00\xff"
    observed = c.pipeline([("HSET", h, a, b, b, a), ("RPUSH", l, a, b, b""),
                           ("SADD", s, a, b), ("SET", k, "soon", "PX", 600), ("SAVE",)])
    evidence.record("SAVE after building binary aggregates",
                    [integer(2), integer(3), integer(2), OK, OK], observed)
    evidence.ttl("The expiring key is still live immediately before SIGTERM",
                 c.cmd("PTTL", k), 150, 600)
    stop = server.stop()
    evidence.record("Orderly SIGTERM while the client remains connected",
                    {"returnCode": 0, "timedOut": False},
                    {key: stop[key] for key in ("returnCode", "timedOut")})
    time.sleep(0.72)
    server.start()
    c = server.connect()
    observed = c.pipeline([("HGET", h, a), ("HGET", h, b), ("LRANGE", l, 0, -1),
                           ("SMEMBERS", s), ("GET", k), ("PTTL", k)])
    observed[3][1].sort()
    evidence.record("Binary aggregates survive restart and downtime counts",
                    [bulk(b), bulk(a), array(bulk(a), bulk(b), bulk(b"")), array(bulk(a), bulk(b)),
                     bulk(None), integer(-2)], observed)


def queued_unwatch(server, evidence):
    a, b = server.connect(), server.connect()
    clean = a.pipeline([("WATCH", "key"), ("MULTI",), ("UNWATCH",),
                        ("SET", "clean", "committed"), ("EXEC",), ("GET", "clean")])
    evidence.record("Uncontended EXEC includes UNWATCH and SET results in order",
                    [OK, OK, QUEUED, QUEUED, array(OK, OK), bulk("committed")], clean)

    pending = a.pipeline([("WATCH", "key"), ("MULTI",), ("UNWATCH",),
                          ("SET", "aborted", "committed")])
    evidence.record("UNWATCH and SET wait for EXEC", [OK, OK, QUEUED, QUEUED], pending)
    evidence.record("Another client mutates the watched key", OK, b.cmd("SET", "key", "changed"))
    evidence.record("The watched mutation still aborts EXEC", NULL_ARRAY, a.cmd("EXEC"))
    evidence.record("No queued write survives the abort", bulk(None), a.cmd("GET", "aborted"))


def stop_for_restart(server, evidence):
    was_running = server.process.poll() is None
    stop = server.stop()
    evidence.record("The process was running before SIGTERM and stopped without a forced kill",
                    {"wasRunning": True, "timedOut": False},
                    {"wasRunning": was_running, **stop}, was_running and not stop["timedOut"])


def shutdown_without_save(server, evidence):
    c = server.connect()
    other = server.connect()
    evidence.record("Both connections receive successful write acknowledgments",
                    [OK, OK, integer(2)],
                    [c.cmd("SET", "first", 1), other.cmd("SET", "second", "other"),
                     other.cmd("INCR", "first")])
    stop_for_restart(server, evidence)
    server.start()
    evidence.record("Acknowledged state survives without an explicit SAVE",
                    array(bulk("2"), bulk("other")),
                    server.connect().cmd("MGET", "first", "second"))


def shutdown_after_save(server, evidence):
    c = server.connect()
    evidence.record("The initial SAVE acknowledges the old snapshot",
                    [OK, integer(1), OK, OK],
                    c.pipeline([("SET", "replace", "before"), ("HSET", "remove-hash", "f", "v"),
                                ("SET", "remove-string", "before"), ("SAVE",)]))
    evidence.record("The later update, deletions and insertion are acknowledged",
                    [OK, integer(2), OK],
                    c.pipeline([("SET", "replace", "after"), ("DEL", "remove-hash", "remove-string"),
                                ("SET", "insert", "after")]))
    stop_for_restart(server, evidence)
    server.start()
    c = server.connect()
    evidence.record("Restart keeps updates and inserts after the last SAVE",
                    array(bulk("after"), bulk("after")), c.cmd("MGET", "replace", "insert"))
    evidence.record("Restart does not resurrect deleted keys",
                    [simple("none"), simple("none")],
                    c.pipeline([("TYPE", "remove-hash"), ("TYPE", "remove-string")]))


def shutdown_binary_aggregates(server, evidence):
    c = server.connect()
    a, b = b"\x00\xfe\r\n", b"\x00\xff\r\n"
    h, l, s = (prefix + b"\x00\xff\r\n" for prefix in (b"h", b"l", b"s"))
    evidence.record("Binary keys, strings, hash fields, list values and set members are acknowledged",
                    [OK, OK, integer(2), integer(4), integer(3)],
                    c.pipeline([("SET", a, b), ("SET", b, a), ("HSET", h, a, b, b, a),
                                ("RPUSH", l, a, b"", b, a), ("SADD", s, a, b, b"")]))
    stop_for_restart(server, evidence)
    server.start()
    c = server.connect()
    observed = c.pipeline([("MGET", a, b), ("HGET", h, a), ("HGET", h, b),
                           ("LRANGE", l, 0, -1), ("SMEMBERS", s)])
    if observed[4][0] == "*" and observed[4][1] is not None:
        observed[4][1].sort(key=str)
    evidence.record("All scoped types retain their distinct byte sequences across SIGTERM",
                    [array(bulk(b), bulk(a)), bulk(b), bulk(a),
                     array(bulk(a), bulk(b""), bulk(b), bulk(a)), array(bulk(b""), bulk(a), bulk(b))],
                    observed)


def shutdown_absolute_deadlines(server, evidence):
    c = server.connect()
    evidence.record("The earlier snapshot has both keys without deadlines",
                    [OK, integer(1), OK],
                    c.pipeline([("SET", "short", "value"), ("HSET", "long", "f", "v"), ("SAVE",)]))
    evidence.record("The server acknowledges post-SAVE expiry changes",
                    [integer(1), integer(1)],
                    c.pipeline([("PEXPIRE", "short", 1600), ("PEXPIRE", "long", 12000)]))
    before_long = time.monotonic()
    short, long = c.pipeline([("PTTL", "short"), ("PTTL", "long")])
    after_long = time.monotonic()
    evidence.ttl("The short-lived key is still live before SIGTERM", short, 1, 1600)
    evidence.ttl("The long-lived aggregate has its expiry before SIGTERM", long, 1, 12000)

    stop_for_restart(server, evidence)
    downtime_start = time.monotonic()
    time.sleep(1.7)
    downtime_ms = round((time.monotonic() - downtime_start) * 1000)
    evidence.record("The process remains stopped longer than the short key's lifetime",
                    ">=1600 ms", downtime_ms, downtime_ms >= 1600)
    server.start()
    c = server.connect()
    before_restart_reply = time.monotonic()
    gone, missing_ttl, live, remaining = c.pipeline(
        [("GET", "short"), ("PTTL", "short"), ("HGET", "long", "f"), ("PTTL", "long")])
    after_restart_reply = time.monotonic()
    evidence.record("Downtime counts toward expiry without dropping a live aggregate",
                    [bulk(None), integer(-2), bulk("v")], [gone, missing_ttl, live])
    if long[0] == ":" and long[1] > 0:
        # Round-trip bounds and a small clock allowance avoid requiring exact wall-clock scheduling.
        minimum = long[1] - round((after_restart_reply - before_long) * 1000) - 125
        maximum = long[1] - round((before_restart_reply - after_long) * 1000) + 125
        evidence.ttl("The long-lived deadline continues advancing during downtime",
                     remaining, max(1, minimum), maximum)


CASES = [
    ("r1-wire-delayed-fragment", ["wire"], fragmented_wire),
    ("r1-strings-exact-int64", ["wire", "strings"], signed_strings),
    ("r1-strings-conditional-batch", ["strings", "keys", "expiry"], conditional_batch),
    ("r1-aggregate-binary", ["keys", "hashes", "lists", "sets"], binary_aggregates),
    ("r1-expiry-in-place", ["expiry", "strings", "hashes", "lists", "sets"], deadline_mutations),
    ("r1-expiry-pexpire-precision", ["expiry", "wire"], large_pexpire),
    ("r1-expiry-set-px-precision", ["expiry", "strings", "wire"], large_set_px),
    ("r1-expiry-pexpire-overflow", ["expiry"], pexpire_overflow),
    ("r1-expiry-set-px-overflow-restart", ["expiry", "strings", "atomic-durable"],
     set_px_overflow_restart),
    ("r1-exec-nested-runtime", ["wire", "atomic-durable", "keys"], transaction_replies),
    ("r1-watch-lifecycle", ["atomic-durable", "expiry"], watch_lifecycle),
    ("r1-exec-atomic-expiry", ["atomic-durable", "expiry"], atomic_expiry),
    ("r1-save-binary-downtime", ["atomic-durable", "expiry", "hashes", "lists", "sets"],
     binary_save_restart),
    ("final-redis-queued-unwatch", ["atomic-durable"], queued_unwatch),
    ("redis-sigterm-without-save", ["atomic-durable"], shutdown_without_save),
    ("redis-sigterm-after-save", ["atomic-durable", "keys"], shutdown_after_save),
    ("redis-sigterm-binary-types", ["atomic-durable", "strings", "hashes", "lists", "sets"],
     shutdown_binary_aggregates),
    ("redis-sigterm-absolute-expiry", ["atomic-durable", "expiry"], shutdown_absolute_deadlines),
]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("target", choices=["candidate", "original"])
    parser.add_argument("path", type=Path)
    parser.add_argument("--repeat", type=int, default=2)
    parser.add_argument("--case", action="append", default=[])
    args = parser.parse_args()
    rows = []
    for case_id, entries, function in CASES:
        if args.case and case_id not in args.case:
            continue
        trials = []
        for _ in range(args.repeat):
            evidence = Evidence()
            with tempfile.TemporaryDirectory(prefix="redis-independent-") as directory:
                server = None
                try:
                    server = Server(args.target, args.path.resolve(), directory)
                    function(server, evidence)
                except Exception as exc:
                    trials.append({"status": "infrastructure", "error": repr(exc),
                                   "checks": evidence.checks})
                else:
                    status = "pass" if all(row["pass"] for row in evidence.checks) else "fail"
                    trials.append({"status": status, "checks": evidence.checks})
                finally:
                    if server is not None:
                        server.stop()
        rows.append({"id": case_id, "goalId": "redis", "entryIds": entries, "trials": trials})
    print(json.dumps({"target": args.target, "path": str(args.path.resolve()), "cases": rows}, indent=2))


if __name__ == "__main__":
    main()
