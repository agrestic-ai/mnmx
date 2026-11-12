# Original behavioral baseline

Independent frozen snapshot extracted to `/private/tmp/agrestic-original-10-8w7VJf`. No original tests or fixtures were used in these probes. The stable suite's datasets and assertions are unchanged. Current original API differs from the historical adapter: store mutations now use `write`, result measure ids are structured objects, signed records name their engine, `verifyChain` takes a prior hash instead of an engine id, and judgment provenance lives under `against`. `original-adapter.mjs` translates those contracts; old harness crashes are retained in `original-raw.log` for audit and are not product failures.

The stable suite passes 25 cases. C12 and C14 are untested races. C08 now exercises duplicate-chain rejection and competing writers on both MemoryStore and actual GitStore. C10 remains memory rollback only; Git failure/claim rollback are untested. C06 does not fully execute measure identity separation; C15 only exercises claim-holder preview consistency; C18 does not separately exercise governed workspace aggregation. These bounded passes are not full coverage of each case description.

Additional cases X01, X12, X13, X14, X15 and X16 pass within the limits in the probe. X01 uses public signed judgments, public goal series and public signals ratchet: judgments do not enter the mechanical ratchet; it does not test a nonexistent integrated judge-series ratchet selector.

## Reproduced baseline defects

**X10 — target-only quantities are never recorded.** Define a workspace goal with `target: 5` and quantity `artifact:count`, with no hold. Submit independent runner-attested candidate content 2, then observe independently attested content 3 on the landed head. Both operations succeed, but `results` is empty and public quantity series is empty. A subsequent submit without evidence still lands, correctly showing target does not gate. The missing quantity violates `goal.unit.acceptance.facets` (target tracked), `records.acceptance.shape` (every measure's result), and `series.statement` (every quantity on records). Archived `src/measure.ts:66` evaluates only `r.obligations`; archived `src/submit.ts:190` and `:319` use that evaluation for observe and submit. It is a baseline defect, not the expected behavior for a reconstruction.

**X11 — target-only stalled state is absent and does not roll up.** Define `main serves middle serves parent`, where only main has workspace and target 5. Land four independently attested values 2 at weekly timestamps. `signals(main)` yields no trajectory/gap, `stalled:false`; `signals(parent).rollup.stalled` is empty. The absence follows from X10's missing records. It violates `signals.acceptance.stalled` and `.rollup`. The reproduction, values and full raw public responses are in `original-extra.mjs` and `original-extra-results.json`.

Do not weaken goals or acceptance to reproduce these omissions. Mechanical baseline tagged-test completion is separate evidence and does not invalidate these independent counterexamples.

X19 follow-up: the direct-serving statement-only goal variant was also executed on the original and passes. It is in original-extra-results.json. Original X18 remains untested independently.
