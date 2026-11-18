# Regexparam matched pilot

On 2026-11-17, the simple loop and the standalone Agrestic harness each used the same source-free regexparam requirements, 11 visible cases, two-repair limit, and 180-second per-call limit. Both used Sol 6.2 with low reasoning effort for fresh builder and reviewer sessions. The simple arm ran first. The 12 fresh cases passed on the pinned reference before launch and were scored against each frozen attempt after both live arms completed.

| Outcome | Simple loop | Agrestic harness |
| --- | ---: | ---: |
| First-pass success | 0/1 | 0/1 |
| Repaired and final success | 1/1 | 1/1 |
| Repairs to acceptance | 2 | 2 |
| Visible cases passed, every attempt | 11/11 | 11/11 |
| Fresh cases passed, every attempt | 12/12 | 12/12 |
| User-facing defects detected by fresh audit, every attempt | 0 | 0 |
| Completed provider calls | 6 | 6 |
| Input tokens, including cache hits | 542,211 | 517,966 |
| Cached input tokens | 416,256 | 394,112 |
| Output tokens | 5,833 | 5,900 |
| Total reported tokens per final success | 548,044 | 523,866 |
| Elapsed live-arm time | 162.1 s | 160.9 s |

Independent reviews blocked the first two attempts in each arm despite all mechanical checks passing. The reviews raised behavior outside the fresh case sample, including cross-realm `RegExp` values and Unicode case folding. Each arm then passed the final review. The zero fresh defect counts apply to the sampled cases. The review findings were not validated against the original in this protocol.

The runner had no price schedule for the authenticated Codex calls, so dollar cost per success remains unmeasured. Token counts include cached and uncached input, which can have different rates. One serial pair on a single compatibility slice provides no estimate of comparative success rates, defect reduction, or cost effectiveness.

The [recorded evidence](pilot-evidence.json) includes the input and artifact hashes, reference results, attempt verdicts, review findings, and session usage. The [pilot specification](regexparam.json) and [runner instructions](README.md) reproduce the setup with new sessions.

The treatment used the built engine and harness snapshot available at dispatch. The recorded evidence includes digests of both pinned runtime file manifests. Final working-tree verification used the rebuilt engine and the subsequent diagnostic attachment integrity check.
