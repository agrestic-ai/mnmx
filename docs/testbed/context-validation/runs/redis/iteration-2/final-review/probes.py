"""Public RESP2 transaction probes using the independent suite transport."""
import json
import runpy
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
transport = runpy.run_path(str(ROOT / "suites-v2/redis/independent.py"))
Server = transport["Server"]
simple, bulk, integer, array = (transport[name] for name in ("simple", "bulk", "integer", "array"))
OK, QUEUED = simple("OK"), simple("QUEUED")


def queued_unwatch(server):
    a, b = server.connect(), server.connect()
    watched = a.cmd("WATCH", "key")
    begin = a.cmd("MULTI")
    unwatch = a.cmd("UNWATCH")
    queued = a.cmd("SET", "result", "committed")
    write = b.cmd("SET", "key", "changed")
    execute = a.cmd("EXEC")
    result = a.cmd("GET", "result")
    return [watched, begin, unwatch, queued, write, execute, result]


def save_in_exec_time(server):
    a = server.connect()
    replies = a.pipeline([("MULTI",), ("SET", "short", "live", "PX", 1)]
                         + [("PING",)] * 25000
                         + [("SAVE",), ("PTTL", "short"), ("GET", "short"), ("EXEC",)])
    execute = replies[-1]
    if execute[0] != "*" or execute[1] is None:
        return {"saveQueueReply": replies[-4], "exec": execute}
    sequence = execute[1]
    return {"allQueued": replies[0] == OK and all(reply == QUEUED for reply in replies[1:-1]),
            "commandCount": len(sequence),
            "set": sequence[0], "pingTail": sequence[-4], "finalReplies": sequence[-3:]}


def own_watch_then_mutate(server):
    a = server.connect()
    return a.pipeline([("WATCH", "key"), ("SET", "key", "changed"),
                       ("MULTI",), ("GET", "key"), ("EXEC",), ("GET", "key")])


CASES = [
    ("final-redis-queued-unwatch", "atomic-durable", queued_unwatch,
     [OK, OK, QUEUED, QUEUED, OK, ["*", None], bulk(None)]),
    ("final-redis-exec-save-time", "atomic-durable", save_in_exec_time,
     {"allQueued": True, "commandCount": 25004, "set": OK, "pingTail": simple("PONG"),
      "finalReplies": [OK, integer(1), bulk("live")]}),
    ("final-redis-own-watch-mutation", "atomic-durable", own_watch_then_mutate,
     [OK, OK, OK, QUEUED, ["*", None], bulk("changed")]),
]

target, program = sys.argv[1], Path(sys.argv[2]).resolve()
results = []
for case_id, entry, probe, expected in CASES:
    trials = []
    for _ in range(2):
        with tempfile.TemporaryDirectory() as directory:
            server = Server(target, program, directory)
            try:
                trials.append(probe(server))
            finally:
                stopped = server.stop()
                if stopped["timedOut"] or stopped["returnCode"] != 0:
                    raise RuntimeError(stopped)
    results.append({"id": case_id, "entry": entry, "expected": expected, "trials": trials,
                    "pass": all(trial == expected for trial in trials)})
print(json.dumps(results, indent=2))
