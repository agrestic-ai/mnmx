# Evidence and scope

Pinned public upstream files and revision metadata are in source/. They were fetched on 2026-11-11. Both upstream projects use the MIT license; the full original license is retained. No upstream implementation is disclosed to builders.

This benchmark is an explicitly custom functional adaptation. Upstream is not directly executable against this API; baseline scores are NOT comparable and no upstream baseline pass is claimed. Every goal and acceptance entry is an explicit benchmark requirement, not a claim of upstream compatibility. No unresolved contract conflicts remain.

better-queue README documents priority, retries, persistence, deduplication and concurrency. These motivate priority/dedup/retry/dead/restart. lib/queue.js is observed implementation evidence, not the benchmark oracle. lease/stale/cancel/isolation/stats specify the benchmark's deterministic logical-time state machine; token leases and exact JSON persistence schema/API are custom. Batch workers, events, callbacks and automatic scheduling are excluded. Confidence: high in the disclosed custom contract; no compatibility inference.

Each acceptance key maps one-to-one to the same entryId in both visible-cases.json and heldout-cases.json. probes.mjs executes independent multi-step assertions, with heldout variants using different payloads, timings, graph ordering and failure boundaries.

Heldout compositions differ structurally: priority arrival after claim; duplicate during running/retry/cancel; retry with another running job; restart at zero-delay lease expiry; stale tokens across reopen; mixed retry/cancel/running restart.
