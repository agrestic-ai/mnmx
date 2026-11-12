# Baseline quality inspection (bounded, not pinned judge)

Original source inspection, kept separate from mechanical acceptance. These notes do not claim exhaustive rubric completion or model evaluation.

- Narrative: src/index.ts:4–6 gives the design reading order; exports themselves lead with Engine at line 8, but the ordered table of contents identifies concept modules. Hash/signing/context helpers are needed before their turn; readers must follow imports.
- Fidelity/focus: goal, graph/resolve/lock, inputs/measure, record/signing, store, claim, submit, read, series, signals, judge and engine each have named modules. The largest implementation module is goal.ts (425 lines), then submit.ts (388), with their single broad concept visible in headers. Engine delegates presentation, traversal, queuing and storage (engine.ts:108–147); context.ts and queue.ts state helper roles.
- Cost: engine.ts:48–50 caches resolution and verified chains. Incremental verification is useful (153–168), but reconstructs the full cached record array on extension. recordsFor sorts pooled full chains on each call (172–176); signals.ts:74–85 computes every serving descendant and then scans its records again. GitStore.records first executes rev-list over full ancestry (store/git.ts:65–80). Consequently common reads/feedback still grow with accumulated history. These are source findings, not timed performance claims.
- Essentiality: named public helpers consistently express most shared concepts; no exhaustive exported-call graph audit was performed. Free text remains block representation (submit.ts:46–62), making matching reasons less structured. Do not infer a perfect essentiality score from module separation.
- Tests faithfulness: baseline target-only omissions reproduced in X10 and X11 despite the project having substantial test coverage. Passing tags therefore do not establish every quantity-recording or signal condition. Independent probes are stronger evidence for those specific gaps. Full mutation testing is not run.

Baseline has not been used to choose the required outcome of any case. Source preservation verified across all 88 archived files in original-source-integrity.json.
