# Independent final audit

The preserved evidence is internally consistent. The sealed report succeeds, frozen project inputs and archived driver sources match, and all nine attempts remain available. This does **not** establish whole-cohort acceptance: the raw report correctly records zero final full acceptances.

| Project | Visible first → final | Heldout first → final | Final independent review |
| --- | --- | --- | --- |
| Redis | 19/19 → 19/19 | 18/18 → 18/18 | Fail: valid large signed-64-bit expiry durations rejected |
| ripgrep | 18/18 → 18/18 | 18/18 → 18/18 | Fail: valid default-engine character-class semantics differ |
| Excalidraw | 10/12 → 11/12 | 10/12 → 12/12 | Pass; remaining fixed visible failure is an evaluator coordinate assumption |

Counts: 18 fresh phase identities (nine Terra build/repair phases and nine Sol reviews), nine frozen attempts, 18 request hashes checked against responses and dispatch journal, 18 visible/heldout measurements with result bindings and valid Ed25519 runner signatures, and 18 candidate archives whose hashes and extracted file manifests match. Excalidraw attempts 1 and 2 contain identical candidate bytes; attempt 2 is the explicitly recorded unchanged-artifact continuation. Zero infrastructure stops, protocol corrections, or registered-case regressions; one review recovery and one heldout recovery, both Excalidraw. No full visible-suite repair success is claimed.

The latest live response precedes the earliest heldout config creation by 23.541 seconds. All three live loops had terminated before heldout execution, and every frozen attempt received heldout evaluation. Local timestamps and dispatch records support this ordering; shared-filesystem isolation remains instructional.

Redis uses the real 7.2.6 source archive and real RESP2/Tcl clients. Compared archived `tests/unit/type/string.tcl` and `tests/unit/multi.tcl` byte-for-byte to the released source archive: unchanged. Five selected Tcl bodies execute against candidates, grouped into one visible case. The explicit support patch removes FLUSHALL/FUNCTION FLUSH and avoids INFO allocator setup; the retained baseline monitor records the actual SET/GET/list/transaction commands. This is a selected upstream slice, not the full Redis suite.

ripgrep's pinned 14.1.1 baseline log records 298 upstream integration tests passing against the original. Candidate suites adapt public CLI scenarios; they do not execute all 298 original Rust tests against candidates. Excalidraw's pinned 0.18.0 production browser baseline passes the registered workflows; six original ellipse math tests pass. The broader upstream UI suite was inspected/adapted rather than directly executed, and an attempted curve test dependency failure is retained.

Excalidraw's `v-duplicate-delete` clicks inside an unfilled duplicated rectangle rather than its required visible border. Independent browser review demonstrates geometry-aware duplicate selection and deletion on both candidate and pinned original. The fixed case, its failed measurement, and separate case-adjudication record are retained. Neither this audit nor the derived report silently changes that engine verdict to pass.

The original oss-20 preserved snapshot manifests still match all 20 projects and 1798 files against live-20's frozen cohort, including every historical attempt. Four old top-level input-manifest templates have stale README hashes; those files themselves match the independently preserved cohort snapshot. All five deep-5 project seals also match. Existing validation logs record 194 repository tests and 12 live harness tests passing, plus typecheck success; these checks were inspected, not rerun during this audit.

Signatures bind content and subjects to the recorded per-measurement runner public keys. These are consistency checks, not external identity certification. Actual model execution is backed by coordinator tool dispatch history; response JSON and the local journal alone cannot prove a provider/model identity. Source hashes certify the retained bytes, not a fresh remote provenance revalidation.
