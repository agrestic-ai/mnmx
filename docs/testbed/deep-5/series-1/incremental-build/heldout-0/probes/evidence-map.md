# Evidence and scope

Pinned public upstream files and revision metadata are in source/. They were fetched on 2026-11-11. Both upstream projects use the MIT license; the full original license is retained. No upstream implementation is disclosed to builders.

This benchmark is an explicitly custom functional adaptation. Upstream is not directly executable against this API; baseline scores are NOT comparable and no upstream baseline pass is claimed. Every goal and acceptance entry is an explicit benchmark requirement, not a claim of upstream compatibility. No unresolved contract conflicts remain.

esbuild README and lib/shared/types.ts describe build contexts, rebuild, disposal, output and dependency metadata. Official https://esbuild.github.io/api/#rebuild documentation was read for context. order/cache/invalidate/output-key are custom graph-cache semantics motivated by incremental compilation; missing/cycle/transaction/mutation/isolation/dispose are explicit benchmark choices. Graph source strings, compiler callbacks and exact cache keys are custom. Real JS parsing, resolution, bundling and file watching are excluded. Confidence: high in disclosed custom contract; no compatibility inference.

Each acceptance key maps one-to-one to the same entryId in both visible-cases.json and heldout-cases.json. probes.mjs executes independent multi-step assertions, with heldout variants using different payloads, timings, graph ordering and failure boundaries.

Heldout compositions differ structurally: duplicate multi-target traversal and repeated dependencies; empty successful build retains cache; diamond leaf invalidation; remove/readd with identical output reuses parent; multi-target failure rolls back previously committed source changes; rewiring after remove/readd.
